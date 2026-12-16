// Checks the bring-your-own-repo walkthrough (docs/adapter-walkthrough.md) end
// to end: mounts the rc-switch sample adapter into the Switch row, scores it,
// submits the healed look file through the gate, checks the row goes green,
// and restores the tree. Run it from a fresh clone.
//
//   npm run check:walkthrough
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const children: ChildProcess[] = [];
const stop = (code = 0) => {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
  process.exit(code);
};

function freePort(): number {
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
  throw new Error(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

async function main(): Promise<void> {
  const cleanBefore = (() => { try { return execFileSync("git", ["status", "--porcelain", ...RESTORE], { cwd: root }).toString().trim() === ""; } catch { return false; } })();
  const appPort = freePort();
  const appUrl = `http://127.0.0.1:${appPort}`;
  children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
  await waitFor(appUrl, "the app");
  const enginePort = freePort();
  const engineUrl = `http://127.0.0.1:${enginePort}`;
  children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: "ignore", detached: true }));
  await waitFor(`${engineUrl}/health`, "the engine");

  const tool = async (name: string, input: Record<string, unknown> = {}) => {
    const res = await fetch(`${engineUrl}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
    const j = await res.json();
    if (!j.ok) throw new Error(`${name}: ${j.error}`);
    return j.result;
  };
  const switchScores = (tiles: { id: string; score: number }[]) => Object.fromEntries(tiles.filter((t) => t.id.startsWith("Switch@")).map((t) => [t.id, t.score]));

  console.log("dextractor check:walkthrough · the rc-switch sample adapter, end to end\n");
  await tool("extract_source", { ref: "https://justinperea.com", sourceId: "justinperea" });
  await tool("build_system", { sources: [{ sourceId: "justinperea" }] });
  await tool("generate_library");
  execFileSync("npx", ["tsx", "scripts/adapter.ts", "mount", "rcswitch"], { cwd: root, env: { ...process.env, DEX_ENGINE: engineUrl }, stdio: "ignore" });
  await fetch(`${engineUrl}/reload`, { method: "POST" });
  await new Promise((r) => setTimeout(r, 3000));

  const before = await tool("run_grid");
  const s0 = switchScores(before.tiles);
  const redBefore = Object.values(s0).filter((s) => s > 0).length;
  console.log(`  mounted   Switch row: ${redBefore} of ${Object.keys(s0).length} tiles red · rest ${s0["Switch@rest"]}`);
  if (redBefore !== 8 || s0["Switch@rest"] !== 42) { throw new Error(`expected the unhealed rc-switch row at 42 at rest and red on all eight columns, got ${JSON.stringify(s0)}`); }

  const file = join(root, "app/src/generated/library/Switch/look.module.css");
  const beforeCss = readFileSync(file, "utf8");
  const afterCss = readFileSync(join(root, "spec/fixtures/fixpack-rcswitch/Switch.css"), "utf8");
  const out = await tool("submit_patch", { file, hunks: [{ old: beforeCss, new: afterCss, reason: "walkthrough: replay of the accepted fix for the rc-switch Switch row" }] });
  console.log(`  heal      ${out.accepted ? "accepted" : `refused ${out.why}`} · recheck ${out.recheckMs} ms`);
  if (!out.accepted) throw new Error("the healed look file was refused by the gate");

  const after = await tool("run_grid");
  const s1 = switchScores(after.tiles);
  const redAfter = Object.values(s1).filter((s) => s > 0).length;
  console.log(`  healed    Switch row: ${redAfter} of ${Object.keys(s1).length} tiles red`);

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  if (cleanBefore) {
    try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored  " + RESTORE.join(", ")); } catch {}
  }
  // Seven of the eight tiles go green. The motion tile stays red: rc-switch's inner spans
  // transition `left` for 0.3s and are rc-switch's own elements, with no hook for a look class.
  const ok = redAfter === 1 && (s1["Switch@motion"] ?? 0) > 0 && Object.entries(s1).every(([k, v]) => k === "Switch@motion" || v === 0);
  console.log(ok ? "\n  PASS: the walkthrough mounts rc-switch, scores it, the gate accepts the healed file, and seven of the eight tiles go green (motion stays red: rc-switch's inner spans)." : "\n  FAIL: the row did not go green.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
