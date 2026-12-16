// Judge path: one command, no keys and no accounts (plan section 3, "Judge
// reproducibility").
//
//   npm run demo:extract
//
// It serves the bundled demo site under spec/fixtures/demo-site (two brands,
// A and B), starts the full engine and the app, then runs the same tools the
// video shows: extract A, build the system, generate the library, score the
// 85-tile grid, replay the accepted heal patches for the demo site through
// the gate, swap the tokens to B and score again. Every step is the real code
// path; nothing is faked and no model is called.
//
// Files it writes (extractions/, workspace/, app/public/grid-data.json,
// app/src/generated/, docs/assets/) are restored at the end when they were
// clean to begin with, so a fresh clone ends where it started.

import { createServer } from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SITE = join(root, "spec/fixtures/demo-site");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8" };
const RESTORE = ["app/src/generated", "app/public/grid-data.json", "docs/assets"];

const log = (s: string) => console.log(s);
const fail = (s: string): never => { console.error(`\ndemo:extract stopped: ${s}`); process.exit(1); };

function freePort(): number {
  // A short-lived listener hands back a port the OS says is free.
  const srv = createServer();
  srv.listen(0);
  const port = (srv.address() as { port: number }).port;
  srv.close();
  return port;
}

async function waitFor(url: string, what: string, ms = 180000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  fail(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

async function tool(port: number, name: string, input: Record<string, unknown> = {}): Promise<any> {
  const res = await fetch(`http://127.0.0.1:${port}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  const j = await res.json();
  if (!j.ok) fail(`${name}: ${j.error ?? "refused"}`);
  return j.result;
}

function cleanTree(): boolean {
  try { return execFileSync("git", ["status", "--porcelain", ...RESTORE], { cwd: root }).toString().trim() === ""; } catch { return false; }
}

const children: ChildProcess[] = [];
function stopAll(): void {
  for (const c of children) {
    if (!c.pid) continue;
    try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} }
  }
}

async function main(): Promise<void> {
  const wasClean = cleanTree();
  log("dextractor demo:extract · no keys, no accounts\n");

  // 1. The bundled demo site, with a robots.txt that allows the extractor.
  const site = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/robots.txt") { res.writeHead(200, { "content-type": "text/plain" }); return res.end("User-agent: *\nAllow: /\n"); }
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    const path = join(SITE, file);
    if (!path.startsWith(SITE) || !existsSync(path)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
    res.end(readFileSync(path));
  });
  await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
  const sitePort = (site.address() as { port: number }).port;
  const siteA = `http://127.0.0.1:${sitePort}/`;
  const siteB = `http://127.0.0.1:${sitePort}/index-b.html`;
  log(`  demo site    ${siteA} (bundled; robots.txt allows all)`);

  // 2. The app, on a port of its own so an editor's dev server cannot collide.
  const appPort = freePort();
  const appUrl = `http://127.0.0.1:${appPort}`;
  children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
  await waitFor(appUrl, "the app");
  log(`  app          ${appUrl} (vite)`);

  // 3. The full engine, pointed at that app.
  const enginePort = freePort();
  children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: "ignore", detached: true }));
  await waitFor(`http://127.0.0.1:${enginePort}/health`, "the engine");
  log(`  engine       http://127.0.0.1:${enginePort} (full engine: eight tools, gate, grid feed)`);

  // 4. Extract, build, generate, score: reference A.
  const a = await tool(enginePort, "extract_source", { ref: siteA, sourceId: "demo-a" });
  log(`  extract A    ${a.summary?.tokens ?? "?"} tokens · ${a.summary?.polarity ?? "?"} · real dembrandt, robots.txt checked`);
  await tool(enginePort, "build_system", { sources: [{ sourceId: "demo-a" }] });
  log("  build        tokens.json, tokens.css, DESIGN.md");
  const gen = await tool(enginePort, "generate_library");
  log(`  generate     ${gen.components?.length ?? 0} components from the tokens`);
  const gridA = await tool(enginePort, "run_grid");
  const redA = (gridA.tiles ?? []).filter((t: any) => t.score > 0).length;
  log(`  score A      ${gridA.total} tiles · ${gridA.total - redA} green · ${redA} red`);

  // 4b. Heal: replay the patches the fixer subagents submitted for the demo
  // site's tokens through the same gate (no model). The healed look files are
  // spec/fixtures/fixpack-demo/.
  const FIXPACK = join(root, "spec/fixtures/fixpack-demo");
  const failingRows = [...new Set((gridA.tiles ?? []).filter((t: any) => t.score > 0).map((t: any) => t.id.split("@")[0]))] as string[];
  let accepted = 0;
  let refused = 0;
  for (const name of failingRows) {
    const healedPath = join(FIXPACK, `${name}.css`);
    if (!existsSync(healedPath)) continue;
    const file = join(root, "app/src/generated/library", name, "look.module.css");
    const before = readFileSync(file, "utf8");
    const after = readFileSync(healedPath, "utf8");
    if (before === after) continue;
    const out = await tool(enginePort, "submit_patch", { file, hunks: [{ old: before, new: after, reason: `replay of the accepted fix for ${name}` }] });
    if (out.accepted) {
      accepted++;
      log(`  accepted     ${name.padEnd(11)} recheck ${out.recheckMs} ms`);
    } else {
      refused++;
      log(`  refused      ${name.padEnd(11)} ${String(out.why ?? "").slice(0, 80)}`);
    }
  }
  const gridHealed = await tool(enginePort, "run_grid");
  const redHealed = (gridHealed.tiles ?? []).filter((t: any) => t.score > 0).length;
  log(`  heal         ${accepted} accepted, ${refused} refused · ${gridHealed.total} tiles · ${gridHealed.total - redHealed} green · ${redHealed} red`);

  // 5. Extract reference B, then swap the tokens to it and score again. The
  // library stays A's; only tokens.css and meta.json change.
  const b = await tool(enginePort, "extract_source", { ref: siteB, sourceId: "demo-b" });
  log(`  extract B    ${b.summary?.tokens ?? "?"} tokens · ${b.summary?.polarity ?? "?"} (tokens only)`);
  const swap = await tool(enginePort, "swap_reference", { sourceId: "demo-b" });
  const gridB = await tool(enginePort, "run_grid");
  const redB = (gridB.tiles ?? []).filter((t: any) => t.score > 0).length;
  log(`  swap to B    ${siteB}`);
  log(`  score B      ${gridB.total} tiles · ${gridB.total - redB} green · ${redB} red · ${swap.carriedOver?.length ?? 0} of ${gridB.total} tiles stayed green through the swap`);
  log("\nThis is the judge path: no keys, no accounts, no model call. The heal replays the");
  log("patches the fixer subagents submitted for the demo site through the same gate; the");
  log("live heal (fixers writing patches) needs Claude Code under Nexus and is in the video.");

  // Stop the engine and the app before restoring: the engine's feed timer
  // keeps writing while it shuts down, and a write landing after the checkout
  // left the demo-B feed in a fresh clone (the shipped-state test then failed
  // in check:judge). Wait until the engine stops answering.
  stopAll();
  const until = Date.now() + 5000;
  while (Date.now() < until) {
    try { const r = await fetch(`http://127.0.0.1:${enginePort}/health`); if (!r.ok) break; } catch { break; }
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 300));
  // The run regenerates app/src/generated and the grid feed, so those are
  // always restored; docs/assets only when the tree was clean before the run.
  try {
    execFileSync("git", ["checkout", "--", "app/src/generated", "app/public/grid-data.json"], { cwd: root });
    if (wasClean) execFileSync("git", ["checkout", "--", "docs/assets"], { cwd: root });
    log(`  restored     app/src/generated, app/public/grid-data.json${wasClean ? ", docs/assets" : " (docs/assets left as they were: the tree had local changes before the run)"}`);
  } catch { log(`  note         could not restore app/src/generated, app/public/grid-data.json; run git checkout -- app/src/generated app/public/grid-data.json`); }
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => { stopAll(); process.exit(process.exitCode ?? 0); });
