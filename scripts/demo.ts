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

const appPort = freePort();
const appUrl = `http://127.0.0.1:${appPort}`;
children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
await waitFor(appUrl, "the app");

const enginePort = freePort();
children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: "ignore", detached: true }));
await waitFor(`http://127.0.0.1:${enginePort}/health`, "the engine");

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
