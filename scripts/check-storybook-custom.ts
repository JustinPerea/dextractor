// Checks the bring-your-own Storybook folder end to end: map a team's stories
// folder onto grid rows with `npm run adapter -- storybook <dir>` (here the
// bundled fixture: a real rc-switch story for the Switch row, and a composed
// Card row built from three local components in one story file), mount it with
// `npm run adapter -- mount storybook`, score the grid (both rows turn red on
// the fixture's literals while the unmounted rows stay as they were), then
// reset to the bundled kit stories and restore the tree.
//
//   npm run check:storybook-custom
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const CUSTOM_DIR = join(root, "app/src/storybook");
const CUSTOM_MANIFEST = join(root, "app/src/adapters/storybook/adapter.custom.json");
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

async function main(): Promise<void> {
  const customBefore = existsSync(CUSTOM_MANIFEST) ? readFileSync(CUSTOM_MANIFEST, "utf8") : null;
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
  type Tile = { id: string; score: number; findings: { rule: string; part?: string; selector?: string; message?: string }[] };

  console.log("dextractor check:storybook-custom · a team's own Storybook folder on the grid\n");
  await tool("extract_source", { ref: "https://justinperea.com", sourceId: "justinperea" });
  await tool("build_system", { sources: [{ sourceId: "justinperea" }] });
  await tool("generate_library");
  const mapOut = execFileSync("npx", ["tsx", "scripts/adapter.ts", "storybook", "spec/fixtures/storybook-custom"], { cwd: root, encoding: "utf8" });
  console.log("  " + mapOut.trim().split("\n").join("\n  "));
  execFileSync("npx", ["tsx", "scripts/adapter.ts", "mount", "storybook"], { cwd: root, encoding: "utf8" });
  await fetch(`${engineUrl}/reload`, { method: "POST" });
  await new Promise((r) => setTimeout(r, 3000));

  const grid = (await tool("run_grid")) as { tiles: Tile[]; total: number };
  const byId = new Map(grid.tiles.map((t) => [t.id, t]));
  const switchTiles = grid.tiles.filter((t) => t.id.startsWith("Switch@"));
  const cardTiles = grid.tiles.filter((t) => t.id.startsWith("Card@"));
  const red = grid.tiles.filter((t) => t.score > 0).length;
  console.log(`  mounted  Switch row from Switch.stories.tsx (rc-switch 4.1.0) and Card row from Card.stories.tsx (composed: Card + Pill + Action)`);
  console.log(`  Switch   ${switchTiles.map((t) => `${t.id.split("@")[1]}=${t.score}`).join(" ")}`);
  console.log(`  Card     ${cardTiles.map((t) => `${t.id.split("@")[1]}=${t.score}`).join(" ")}`);
  console.log(`  grid     ${grid.total} tiles · ${grid.total - red} green · ${red} red\n`);

  const problems: string[] = [];
  if (switchTiles.length !== 7 || switchTiles.some((t) => t.score <= 0)) problems.push("the Switch row is not red on all seven columns");
  const restFindings = byId.get("Switch@rest")?.findings ?? [];
  const mentionsRc = restFindings.some((f) => /rc-switch/.test(f.part ?? "") || /rc-switch/.test(f.selector ?? ""));
  if (!mentionsRc) problems.push(`Switch@rest findings do not name rc-switch: ${[...new Set(restFindings.map((f) => `${f.rule} ${f.part}`))].join(", ")}`);
  if (cardTiles.length !== 7 || cardTiles.some((t) => t.score <= 0)) problems.push("the composed Card row is not red on all seven columns");
  const cardFindings = byId.get("Card@rest")?.findings ?? [];
  const cardRules = new Set(cardFindings.map((f) => f.rule));
  if (!cardRules.has("H7") || !cardRules.has("T1")) problems.push(`Card@rest findings lack H7/T1: ${[...cardRules].join(", ")}`);
  if ((byId.get("Button@rest")?.score ?? -1) !== 0) problems.push("Button@rest (not mounted from the custom folder) is not 0");
  const manifest = JSON.parse(readFileSync(CUSTOM_MANIFEST, "utf8")) as { rows: Record<string, string>; stories: Record<string, { file: string; export: string }> };
  if (Object.keys(manifest.rows).sort().join(",") !== "Card,Switch") problems.push(`custom manifest rows are ${Object.keys(manifest.rows).join(",")}, expected Card,Switch`);
  if (manifest.stories.Switch?.file !== "../../storybook/Switch.stories.tsx") problems.push(`custom manifest Switch story path is ${manifest.stories.Switch?.file}`);
  if (manifest.stories.Card?.file !== "../../storybook/Card.stories.tsx") problems.push(`custom manifest Card story path is ${manifest.stories.Card?.file}`);
  for (const p of problems) console.log(`  FAIL ${p}`);

  const logDir = join(root, "docs/runs/2026-12-16");
  mkdirSync(logDir, { recursive: true });
  writeFileSync(join(logDir, "storybook-custom.json"), JSON.stringify({
    what: "A team's own Storybook folder mapped to the grid rows with npm run adapter -- storybook <dir> and mounted with npm run adapter -- mount storybook (round 45, piece e)",
    at: new Date().toISOString(),
    folder: "spec/fixtures/storybook-custom (Switch.stories.tsx: rc-switch 4.1.0 MIT; Card.stories.tsx: a composed Card + Pill + Action story)",
    manifest,
    pass1: { total: grid.total, red, switchRow: Object.fromEntries(switchTiles.map((t) => [t.id, t.score])), cardRow: Object.fromEntries(cardTiles.map((t) => [t.id, t.score])) },
    switchRestFindings: [...new Set(restFindings.map((f) => `${f.rule} ${f.part}: ${f.message}`))],
    cardRestFindings: [...new Set(cardFindings.map((f) => `${f.rule} ${f.part}: ${f.message}`))],
  }, null, 2) + "\n");

  // Reset to the bundled kit stories and restore the tree.
  execFileSync("npx", ["tsx", "scripts/adapter.ts", "storybook", "--reset"], { cwd: root, stdio: "ignore" });
  rmSync(CUSTOM_DIR, { recursive: true, force: true });
  if (customBefore !== null) writeFileSync(CUSTOM_MANIFEST, customBefore);
  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  const engineUntil = Date.now() + 5000;
  while (Date.now() < engineUntil) {
    try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; }
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 300));
  try {
    execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root });
    rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true });
    console.log("  restored " + RESTORE.join(", ") + " and reset the custom stories");
  } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  const ok = problems.length === 0;
  console.log(ok ? "\n  PASS: a Storybook folder maps to the grid rows with no adapter module; the real package and the composed story show their defects on their rows and the other rows stay as they were." : "\n  FAIL: the custom Storybook folder did not score as expected.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
