// One command for a judge: starts the app and the full engine on ports of their
// own and prints the grid page URL. Ctrl-C stops both.
//
//   npm run demo
//
// The grid page's Source field then runs a whole pipeline (extract, build,
// generate, score) against any http(s) URL whose robots.txt allows it, and the
// fixer subagents heal what it finds when a Claude Code session is attached.

import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function freePort(): number {
  const srv = createServer();
  srv.listen(0);
  const port = (srv.address() as { port: number }).port;
  srv.close();
  return port;
}

async function waitFor(url: string, what: string, ms = 90000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

const children: ChildProcess[] = [];
const stop = () => {
  for (const c of children) {
    if (!c.pid) continue;
    try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} }
  }
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

// A port picked and then released can be taken before Vite binds it, and Vite's
// own error used to be swallowed. Try a few ports, keep the child's stderr, and
// fail with it in view.
async function startWithRetry<T>(label: string, attempts: number, start: () => { child: ChildProcess; url: string; ready: string }, onFail: (child: ChildProcess) => void): Promise<T> {
  let lastErr = "";
  for (let i = 0; i < attempts; i++) {
    const { child, url, ready } = start();
    let err = "";
    child.stderr?.on("data", (d: Buffer) => { err += d.toString(); });
    children.push(child);
    try {
      await waitFor(ready, label, 45000);
      return { child, url } as T;
    } catch (e) {
      lastErr = `${e instanceof Error ? e.message : String(e)}${err ? `\n${err.trim().split("\n").slice(-4).join("\n")}` : ""}`;
      onFail(child);
      children.pop();
    }
  }
  throw new Error(`${label} did not start after ${attempts} attempts: ${lastErr}`);
}

const app = await startWithRetry<{ child: ChildProcess; url: string }>("the app", 3, () => {
  const port = freePort();
  const url = `http://127.0.0.1:${port}`;
  const child = spawn("npm", ["run", "dev", "--", "--port", String(port), "--strictPort", "--bypass-lock"], { cwd: root, stdio: ["ignore", "ignore", "pipe"], detached: true });
  return { child, url, ready: url };
}, (c) => { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} });
const appUrl = app.url;

const engine = await startWithRetry<{ child: ChildProcess; url: string }>("the engine", 3, () => {
  const port = freePort();
  const url = `http://127.0.0.1:${port}`;
  const child = spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(port), DEXTRACTOR_APP_URL: appUrl }, stdio: ["ignore", "ignore", "pipe"], detached: true });
  return { child, url, ready: `${url}/health` };
}, (c) => { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} });
const enginePort = new URL(engine.url).port;

console.log("");
console.log(`  app      ${appUrl}`);
console.log(`  engine   http://127.0.0.1:${enginePort}`);
console.log(`  grid     ${appUrl}/?page=grid`);
console.log(`  showcase ${appUrl}/?page=showcase`);
console.log("");
console.log("  Type a URL in the Source field and press Run: extract, build, generate, score.");
if (process.argv.includes("--open")) {
  const open = process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
  try { spawn(open, [`${appUrl}/?page=grid`], { stdio: "ignore", detached: true }).unref(); } catch {}
}
console.log("  Ctrl-C stops both servers.");
console.log("");
