// Red that Dextractor's generator did not make: unmodified third-party output
// mounted in the grid rows and scored against justinperea.com's tokens, then
// healed through the gate with the accepted fixpack patches.
//
//   tsx scripts/third-party-red.ts
//
// Three MIT libraries (Mantine 9.9.1, Radix Themes 3.3.0, Chakra UI 3.38.0)
// are mounted as published (their own components, markup and CSS, no edits),
// scored at pass 1, and the per-rule and per-column breakdown is recorded; the
// accepted fixpack for each is then replayed through submit_patch. rc-switch
// 4.1.0 (MIT) is measured the same way in the Switch row. Log:
// docs/runs/<date>/third-party-red.json. Restores the tree.
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const HARD = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "H7", "H8", "H9"]);
const LIBS = [
  { id: "mantine", label: "Mantine 9.9.1 (MIT)", rows: ["Button", "Tabs", "Switch", "Card", "TextField", "Select", "EmptyState", "Badge", "Table", "Checkbox"], fixpack: "fixpack-mantine" },
  { id: "radix", label: "Radix Themes 3.3.0 (MIT)", rows: ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"], fixpack: "fixpack-radix" },
  { id: "chakra", label: "Chakra UI 3.38.0 (MIT)", rows: ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"], fixpack: "fixpack-chakra" },
];

const children: ChildProcess[] = [];
const stop = (code = 0): never => {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
  process.exit(code);
};
function freePort(): number { const srv = createServer(); srv.listen(0); const p = (srv.address() as { port: number }).port; srv.close(); return p; }
async function waitFor(url: string, what: string, ms = 180000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  throw new Error(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

type Finding = { rule: string; component: string; part: string; property: string; message: string; measured?: string };
type Tile = { id: string; row: string; column: string; score: number; findings: Finding[] };

function tally(tiles: Tile[]) {
  const red = tiles.filter((t) => t.score > 0);
  const byRule: Record<string, number> = {};
  const hardByColumn: Record<string, number> = {};
  const hardExamples: string[] = [];
  let hard = 0;
  for (const t of red) {
    for (const f of t.findings ?? []) {
      byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
      if (HARD.has(f.rule)) {
        hard++;
        hardByColumn[t.column] = (hardByColumn[t.column] ?? 0) + 1;
        const ex = `${f.rule} ${f.part}${f.property ? ` ${f.property}` : ""}: ${f.message}`;
        if (hardExamples.length < 12 && !hardExamples.includes(ex)) hardExamples.push(ex);
      }
    }
  }
  return { redTiles: red.length, hardFindings: hard, softFindings: Object.entries(byRule).filter(([r]) => !HARD.has(r)).reduce((a, [, n]) => a + n, 0), byRule, hardByColumn, hardExamples };
}

async function main(): Promise<void> {
  const appPort = freePort(); const appUrl = `http://127.0.0.1:${appPort}`;
  children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
  await waitFor(appUrl, "the app");
  const enginePort = freePort(); const engineUrl = `http://127.0.0.1:${enginePort}`;
  children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: "ignore", detached: true }));
  await waitFor(`${engineUrl}/health`, "the engine");
  const tool = async (name: string, input: Record<string, unknown> = {}) => {
    const res = await fetch(`${engineUrl}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
    const j = await res.json();
    if (!j.ok) throw new Error(`${name}: ${j.error}`);
    return j.result;
  };
  const adapter = (args: string[]) => execFileSync("npx", ["tsx", "scripts/adapter.ts", ...args], { cwd: root, stdio: "ignore" });
  const reload = async () => { await fetch(`${engineUrl}/reload`, { method: "POST" }); await new Promise((r) => setTimeout(r, 3000)); };

  console.log("dextractor third-party-red · red that our generator did not make, healed through the gate\n");
  await tool("extract_source", { ref: "https://justinperea.com", sourceId: "justinperea" });
  await tool("build_system", { sources: [{ sourceId: "justinperea" }] });
  await tool("generate_library");

  const out: Record<string, unknown> = { what: "Unmodified third-party components (Mantine 9.9.1, Radix Themes 3.3.0, Chakra UI 3.38.0, rc-switch 4.1.0; all MIT) mounted in the grid rows and scored against justinperea.com's tokens, then healed through the gate with the accepted fixpacks", at: new Date().toISOString(), reference: "justinperea.com", libraries: [] as unknown[] };

  for (const lib of LIBS) {
    adapter(["unmount"]);
    adapter(["mount", lib.id]);
    await reload();
    const pass1 = (await tool("run_grid")) as { tiles: Tile[] };
    const p1 = tally(pass1.tiles);
    const patches: { row: string; accepted: boolean; why?: string }[] = [];
    for (const row of lib.rows) {
      const file = join(root, "app/src/generated/library", row, "look.module.css");
      const before = readFileSync(file, "utf8");
      const after = readFileSync(join(root, "spec/fixtures", lib.fixpack, `${row}.css`), "utf8");
      if (before === after) continue;
      const res = (await tool("submit_patch", { file, hunks: [{ old: before, new: after, reason: `replay of the accepted fix for ${row}` }] })) as { accepted: boolean; why?: string };
      patches.push({ row, accepted: res.accepted, why: res.why });
    }
    const healed = (await tool("run_grid")) as { tiles: Tile[] };
    const h = tally(healed.tiles);
    console.log(`  ${lib.label}`);
    console.log(`    pass 1   ${p1.redTiles} of ${pass1.tiles.length} red · ${p1.hardFindings} hard-rule findings (H1-H9) · ${p1.softFindings} soft (T1/T2/RTL) · by rule ${JSON.stringify(p1.byRule)}`);
    console.log(`             hard by column ${JSON.stringify(p1.hardByColumn)}`);
    console.log(`    healed   ${patches.filter((x) => x.accepted).length} accepted, ${patches.filter((x) => !x.accepted).length} refused → ${h.redTiles} red of ${healed.tiles.length} · remaining by rule ${JSON.stringify(h.byRule)}`);
    (out.libraries as unknown[]).push({ library: lib.label, rows: lib.rows.length, pass1: p1, heal: { accepted: patches.filter((x) => x.accepted).length, refused: patches.filter((x) => !x.accepted).length, refusedRows: patches.filter((x) => !x.accepted).map((x) => `${x.row}: ${String(x.why ?? "").slice(0, 140)}`), patches }, healed: h });
  }

  // rc-switch 4.1.0 (MIT) in the Switch row.
  adapter(["unmount"]);
  adapter(["mount", "rcswitch"]);
  await reload();
  const rc1 = (await tool("run_grid")) as { tiles: Tile[] };
  const rcTiles = rc1.tiles.filter((t) => t.row === "Switch");
  const rcFindings = [...new Set((rcTiles.find((t) => t.column === "rest")?.findings ?? []).map((f) => `${f.rule} ${f.part}${f.property ? ` ${f.property}` : ""}: ${f.message}`))];
  const rcFile = join(root, "app/src/generated/library", "Switch", "look.module.css");
  const rcBefore = readFileSync(rcFile, "utf8");
  const rcAfter = readFileSync(join(root, "spec/fixtures/fixpack-rcswitch", "Switch.css"), "utf8");
  const rcGate = (await tool("submit_patch", { file: rcFile, hunks: [{ old: rcBefore, new: rcAfter, reason: "replay of the accepted fix for rc-switch Switch" }] })) as { accepted: boolean; why?: string };
  const rc2 = (await tool("run_grid")) as { tiles: Tile[] };
  const rcTiles2 = rc2.tiles.filter((t) => t.row === "Switch");
  console.log(`  rc-switch 4.1.0 (MIT), Switch row`);
  console.log(`    pass 1   Switch row ${JSON.stringify(Object.fromEntries(rcTiles.map((t) => [t.column, t.score])))} · findings: ${rcFindings.join(" | ")}`);
  console.log(`    healed   ${rcGate.accepted ? "accepted" : "refused"} → Switch row ${JSON.stringify(Object.fromEntries(rcTiles2.map((t) => [t.column, t.score])))}`);
  out.rcswitch = { library: "rc-switch 4.1.0 (MIT)", row: "Switch", pass1Scores: Object.fromEntries(rcTiles.map((t) => [t.column, t.score])), restFindings: rcFindings, accepted: rcGate.accepted, why: rcGate.why, healedScores: Object.fromEntries(rcTiles2.map((t) => [t.column, t.score])) };

  const now = new Date();
  const dir = join(root, "docs/runs", now.toISOString().slice(0, 10));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "third-party-red.json"), JSON.stringify(out, null, 2) + "\n");
  console.log(`\n  log: docs/runs/${now.toISOString().slice(0, 10)}/third-party-red.json`);

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  const until = Date.now() + 5000;
  while (Date.now() < until) { try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; } await new Promise((r) => setTimeout(r, 150)); }
  await new Promise((r) => setTimeout(r, 300));
  try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored " + RESTORE.join(", ")); } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  stop(0);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
