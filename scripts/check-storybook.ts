// Checks the generic Storybook adapter end to end on the bundled sample kit:
// mounts the five stories through `npm run adapter -- mount storybook`, scores
// the 85 tiles at pass 1 (the stories must render: findings name the kit's
// classes), checks the unmounted rows are untouched, writes a log, and restores
// the tree. Run it from a fresh clone.
//
//   npm run check:storybook
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const children: ChildProcess[] = [];
const stop = (code = 0): never => {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
  process.exit(code);
};
process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));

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

const MANIFEST = JSON.parse(readFileSync(join(root, "app/src/adapters/storybook/adapter.json"), "utf8")) as { rows: Record<string, string>; stories: Record<string, { file: string; export: string }> };
const MAPPED = Object.keys(MANIFEST.rows);
const UNMAPPED = ["Select", "Tabs", "Card", "Table", "EmptyState"];
const COLUMNS = ["rest", "w320", "zoom200", "long", "rtl", "dark", "maxdata"];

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
  type Tile = { id: string; score: number; findings: { rule: string; part?: string; message?: string }[] };

  console.log("dextractor check:storybook · the generic Storybook adapter on the bundled sample kit\n");
  await tool("extract_source", { ref: "https://justinperea.com", sourceId: "justinperea" });
  await tool("build_system", { sources: [{ sourceId: "justinperea" }] });
  await tool("generate_library");
  execFileSync("npx", ["tsx", "scripts/adapter.ts", "mount", "storybook"], { cwd: root, env: { ...process.env, DEX_ENGINE: engineUrl }, stdio: "inherit" });
  await fetch(`${engineUrl}/reload`, { method: "POST" });
  await new Promise((r) => setTimeout(r, 3000));

  const grid = (await tool("run_grid")) as { tiles: Tile[]; total: number };
  const byId = new Map(grid.tiles.map((t) => [t.id, t]));
  const rows: Record<string, Record<string, number>> = {};
  for (const row of [...MAPPED, ...UNMAPPED]) rows[row] = Object.fromEntries(COLUMNS.map((c) => [c, byId.get(`${row}@${c}`)?.score ?? -1]));
  const red = grid.tiles.filter((t) => t.score > 0).length;
  console.log(`  mounted   ${MAPPED.length} stories: ${MAPPED.join(", ")}`);
  for (const row of MAPPED) console.log(`  ${row.padEnd(9)} ${COLUMNS.map((c) => `${c}=${rows[row][c]}`).join(" ")}`);
  console.log(`  pass 1    ${grid.total} tiles · ${grid.total - red} green · ${red} red\n`);

  const problems: string[] = [];
  for (const row of MAPPED) {
    const rest = byId.get(`${row}@rest`);
    if (!rest || rest.score <= 0) problems.push(`${row}@rest is not red at pass 1`);
    if (!rest?.findings.some((f) => /^kit-/.test(f.part ?? ""))) problems.push(`${row}@rest has no finding on the kit's own classes: the story did not render`);
    for (const c of COLUMNS) if ((rows[row][c] ?? 0) <= 0) problems.push(`${row}@${c} is not red at pass 1`);
  }
  for (const row of UNMAPPED) if (rows[row].rest !== 0) problems.push(`${row}@rest (our own row, not mounted) is ${rows[row].rest}, expected 0`);
  if (red !== 52) problems.push(`expected 52 red tiles at pass 1, got ${red}`);
  for (const p of problems) console.log(`  FAIL ${p}`);

  const logDir = join(root, "docs/runs/2026-12-16");
  mkdirSync(logDir, { recursive: true });
  writeFileSync(join(logDir, "storybook-pass1.json"), JSON.stringify({
    what: "The generic Storybook adapter mounts five stories of the bundled sample kit through Storybook's portable stories API; pass 1 scored on the 85-tile grid (round 42, piece 1)",
    at: new Date().toISOString(),
    adapter: "app/src/adapters/storybook/adapter.json",
    stories: MANIFEST.stories,
    pass1: { total: grid.total, green: grid.total - red, red, rows },
    restFindings: Object.fromEntries(MAPPED.map((row) => [row, [...new Set((byId.get(`${row}@rest`)?.findings ?? []).map((f) => `${f.rule} ${f.part}: ${f.message}`))]])),
    unmountedRows: UNMAPPED,
  }, null, 2) + "\n");

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  // Wait until the engine stops answering before restoring (its feed timer
  // keeps writing while it shuts down).
  const until = Date.now() + 5000;
  while (Date.now() < until) {
    try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; }
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 300));
  if (cleanBefore) {
    try {
      execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root });
      rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true });
      console.log("  restored  " + RESTORE.join(", "));
    } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  } else console.log("  note: the tree had local changes before the run, so nothing was restored");
  const ok = problems.length === 0;
  console.log(ok ? "\n  PASS: the Storybook adapter mounts the stories, the kit's defects show on the grid, and the unmounted rows are untouched." : "\n  FAIL: the Storybook mount did not score as expected.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
