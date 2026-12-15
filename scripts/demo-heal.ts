// The heal, replayed without a model: a judge can watch the gate accept the
// patches that the fixer subagents submitted during the filmed run.
//
//   npm run demo:heal
//
// It starts the app and the engine on ports of its own, extracts justinperea.com
// (the reference the patches were written for), generates the library and scores
// pass 1. Then, for every component whose healed look file differs from pass 1,
// it diffs the two and submits the difference through the engine's submit_patch:
// the same G1 to G5 gate, anti-cheat rules, Vite build, fidelity diff and tile
// recheck that a fixer's patch goes through. No model is called.
//
// The healed files are in spec/fixtures/fixpack/, copied from the run the video
// shows. The patches are not hand-written: they are the diff between pass 1 and
// the accepted result.

import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const REF = "https://justinperea.com";
const SLUG = "justinperea";

function freePort(): number {
  const srv = createServer();
  srv.listen(0);
  const port = (srv.address() as { port: number }).port;
  srv.close();
  return port;
}

async function waitFor(url: string, what: string, ms = 60000): Promise<void> {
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

type Hunk = { old: string; new: string; reason: string };

/** Line diff (LCS) between two look files, grouped into hunks with one line of context. */
export function diffHunks(before: string, after: string, reason: string): Hunk[] {
  const a = before.split("\n");
  const b = after.split("\n");
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  // Walk the alignment, collecting changed runs as [aStart, aEnd, bStart, bEnd).
  const runs: { a0: number; a1: number; b0: number; b1: number }[] = [];
  let i = 0;
  let j = 0;
  let cur: { a0: number; a1: number; b0: number; b1: number } | null = null;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      if (cur) { runs.push(cur); cur = null; }
      i++; j++;
    } else if (j < m && (i === n || lcs[i][j + 1] >= lcs[i + 1][j])) {
      cur ??= { a0: i, a1: i, b0: j, b1: j };
      j++; cur.b1 = j;
    } else {
      cur ??= { a0: i, a1: i, b0: j, b1: j };
      i++; cur.a1 = i;
    }
  }
  if (cur) runs.push(cur);

  return runs.map((r) => {
    const ctxBefore = Math.max(0, r.a0 - 1);
    const ctxAfter = Math.min(n, r.a1 + 1);
    const oldLines = a.slice(ctxBefore, ctxAfter);
    // The new text is the same context with the changed run swapped in.
    const newLines = [
      ...a.slice(ctxBefore, r.a0),
      ...b.slice(r.b0, r.b1),
      ...a.slice(r.a1, ctxAfter),
    ];
    return { old: oldLines.join("\n"), new: newLines.join("\n"), reason };
  });
}

async function main(): Promise<void> {
  // Read the tree before the engine writes its feed; the engine rewrites
  // grid-data.json on startup, which used to make cleanBefore false.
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
  const red = (tiles: { score: number }[]) => tiles.filter((t) => t.score > 0).length;

  console.log("dextractor demo:heal · the accepted patches replayed through the gate, no model\n");
  console.log(`  app      ${appUrl}`);
  console.log(`  engine   ${engineUrl}`);
  const ex = await tool("extract_source", { ref: REF, sourceId: SLUG });
  console.log(`  extract  ${ex.summary?.tokens ?? "?"} tokens · ${ex.summary?.polarity ?? "?"}`);
  await tool("build_system", { sources: [{ sourceId: SLUG }] });
  await tool("generate_library");
  const pass1 = await tool("run_grid");
  console.log(`  pass 1   ${pass1.total} tiles · ${pass1.total - red(pass1.tiles)} green · ${red(pass1.tiles)} red\n`);

  // Component rows have a look file; screen rows (orders, settings) do not.
  const components = ([...new Set(pass1.tiles.filter((t: { score: number }) => t.score > 0).map((t: { id: string }) => t.id.split("@")[0]))] as string[])
    .filter((name) => existsSync(join(root, "app/src/generated/library", name, "look.module.css")));
  let accepted = 0;
  let refused = 0;
  for (const name of components) {
    const file = join(root, "app/src/generated/library", name, "look.module.css");
    const before = readFileSync(file, "utf8");
    const after = readFileSync(join(root, "spec/fixtures/fixpack", `${name}.css`), "utf8");
    const hunks = diffHunks(before, after, `replay of the accepted fix for ${name}`);
    const out = await tool("submit_patch", { file, hunks });
    if (out.accepted) {
      accepted++;
      const fixed = Object.keys(out.tilesAfter ?? {}).filter((id) => (out.tilesAfter[id] === 0) && (out.tilesBefore?.[id] ?? 1) > 0);
      console.log(`  accepted ${name.padEnd(11)} ${hunks.length} hunk${hunks.length === 1 ? "" : "s"} · fixed ${fixed.length} tile(s) · recheck ${out.recheckMs} ms`);
    } else {
      refused++;
      console.log(`  refused  ${name.padEnd(11)} ${String(out.why ?? "").slice(0, 100)}`);
    }
  }
  const end = await tool("run_grid");
  console.log(`\n  ${accepted} accepted, ${refused} refused`);
  console.log(`  final    ${end.total} tiles · ${end.total - red(end.tiles)} green · ${red(end.tiles)} red`);
  console.log(`\nThese are the patches the fixer subagents submitted during the filmed run, replayed`);
  console.log(`through the same gate with no model. The live heal (fixers writing patches) needs a`);
  console.log(`Claude Code session; the grid page shows it when one is attached.`);
  // Put the working tree back the way the clone found it.
  // Stop the engine before restoring: it rewrites the feed every 1.5 s and would
  // otherwise write over the checkout.
  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  if (cleanBefore) {
    try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); console.log("  restored " + RESTORE.join(", ")); }
    catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  } else {
    console.log("  note: the tree had local changes before the run, so nothing was restored");
  }
  stop();
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(); });
