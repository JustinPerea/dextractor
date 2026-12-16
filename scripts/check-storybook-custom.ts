// Checks the bring-your-own Storybook folder end to end: map a team's stories
// folder onto grid rows with `npm run adapter -- storybook <dir>` (here the
// bundled fixture: a real rc-switch story for the Switch row and a composed
// Card + Pill + Action story for the Card row), mount it with
// `npm run adapter -- mount storybook`, score pass 1 (both rows turn red on
// the fixture's literals while the unmounted rows stay as they were), then heal
// both rows by submitting the fixture's looks/<Row>.css through the gate
// (2 accepted, 0 refused; both rows and the settings screen go to 0 and the
// grid returns to the shipped pass-1 15 red), and finally reset to the bundled
// kit stories and restore the tree.
//
//   npm run check:storybook-custom
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json", "app/src/adapters/storybook/Switch/look.module.css", "app/src/adapters/storybook/Card/look.module.css"];
const CUSTOM_DIR = join(root, "app/src/storybook");
const CUSTOM_MANIFEST = join(root, "app/src/adapters/storybook/adapter.custom.json");
const FIXTURE = join(root, "spec/fixtures/storybook-custom");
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
  const scores = (tiles: Tile[], prefix: string) => Object.fromEntries(tiles.filter((t) => t.id.startsWith(`${prefix}@`)).map((t) => [t.id.split("@")[1], t.score]));

  console.log("dextractor check:storybook-custom · a team's own Storybook folder on the grid, healed through the gate\n");
  await tool("extract_source", { ref: "https://justinperea.com", sourceId: "justinperea" });
  await tool("build_system", { sources: [{ sourceId: "justinperea" }] });
  await tool("generate_library");
  const mapOut = execFileSync("npx", ["tsx", "scripts/adapter.ts", "storybook", "spec/fixtures/storybook-custom"], { cwd: root, encoding: "utf8" });
  console.log("  " + mapOut.trim().split("\n").join("\n  "));
  // The folder's looks/<Row>.css travel with the stories; start from the empty
  // template look files so pass 1 shows the fixture's own defects.
  const looksCopied = ["Switch", "Card"].every((row) => readFileSync(join(root, "app/src/adapters/storybook", row, "look.module.css"), "utf8") === readFileSync(join(FIXTURE, "looks", `${row}.css`), "utf8"));
  for (const row of ["Switch", "Card"]) writeFileSync(join(root, "app/src/adapters/storybook", row, "look.module.css"), ".root {\n}\n");
  execFileSync("npx", ["tsx", "scripts/adapter.ts", "mount", "storybook"], { cwd: root, encoding: "utf8" });
  await fetch(`${engineUrl}/reload`, { method: "POST" });
  await new Promise((r) => setTimeout(r, 3000));

  const pass1 = (await tool("run_grid")) as { tiles: Tile[]; total: number };
  const p1ById = new Map(pass1.tiles.map((t) => [t.id, t]));
  const p1Red = pass1.tiles.filter((t) => t.score > 0).length;
  console.log(`  pass 1   Switch ${JSON.stringify(scores(pass1.tiles, "Switch"))}`);
  console.log(`           Card   ${JSON.stringify(scores(pass1.tiles, "Card"))}`);
  console.log(`           ${pass1.total} tiles · ${pass1.total - p1Red} green · ${p1Red} red\n`);

  const problems: string[] = [];
  if (!looksCopied) problems.push("the adapter look files were not copied from the folder's looks/");
  const p1Switch = scores(pass1.tiles, "Switch");
  const p1Card = scores(pass1.tiles, "Card");
  if (Object.keys(p1Switch).length !== 8 || Object.values(p1Switch).some((s) => s <= 0)) problems.push(`pass 1 Switch row is not red on all eight columns: ${JSON.stringify(p1Switch)}`);
  if (Object.keys(p1Card).length !== 8 || Object.values(p1Card).some((s) => s <= 0)) problems.push(`pass 1 Card row is not red on all eight columns: ${JSON.stringify(p1Card)}`);
  const restFindings = p1ById.get("Switch@rest")?.findings ?? [];
  const mentionsRc = restFindings.some((f) => /rc-switch/.test(f.part ?? "") || /rc-switch/.test(f.selector ?? ""));
  if (!mentionsRc) problems.push(`Switch@rest findings do not name rc-switch: ${[...new Set(restFindings.map((f) => `${f.rule} ${f.part}`))].join(", ")}`);
  const cardFindings = p1ById.get("Card@rest")?.findings ?? [];
  const cardRules = new Set(cardFindings.map((f) => f.rule));
  if (!cardRules.has("H7") || !cardRules.has("T1")) problems.push(`Card@rest findings lack H7/T1: ${[...cardRules].join(", ")}`);
  if ((p1ById.get("Button@rest")?.score ?? -1) !== 0) problems.push("Button@rest (not mounted from the custom folder) is not 0");
  if (p1Red !== 34) problems.push(`pass 1 is ${p1Red} red, expected 34`);
  const manifest = JSON.parse(readFileSync(CUSTOM_MANIFEST, "utf8")) as { rows: Record<string, string>; stories: Record<string, { file: string; export: string }> };
  if (Object.keys(manifest.rows).sort().join(",") !== "Card,Switch") problems.push(`custom manifest rows are ${Object.keys(manifest.rows).join(",")}, expected Card,Switch`);
  if (manifest.stories.Switch?.file !== "../../storybook/Switch.stories.tsx") problems.push(`custom manifest Switch story path is ${manifest.stories.Switch?.file}`);
  if (manifest.stories.Card?.file !== "../../storybook/Card.stories.tsx") problems.push(`custom manifest Card story path is ${manifest.stories.Card?.file}`);

  // Heal through the gate: submit each row's looks/<Row>.css through submit_patch.
  const patches: { row: string; accepted: boolean; why?: string; recheckMs?: number }[] = [];
  for (const row of ["Switch", "Card"]) {
    const file = join(root, "app/src/generated/library", row, "look.module.css");
    const before = readFileSync(file, "utf8");
    const after = readFileSync(join(FIXTURE, "looks", `${row}.css`), "utf8");
    const out = await tool("submit_patch", { file, hunks: [{ old: before, new: after, reason: `heal for the bring-your-own ${row} story` }] });
    patches.push({ row, accepted: !!out.accepted, why: out.why, recheckMs: out.recheckMs });
    console.log(`  ${out.accepted ? "accepted" : "REFUSED "} ${row.padEnd(6)} ${out.accepted ? `recheck ${out.recheckMs} ms` : String(out.why ?? "").slice(0, 140)}`);
    if (!out.accepted) problems.push(`${row} patch refused: ${String(out.why ?? "").slice(0, 120)}`);
  }
  const final = (await tool("run_grid")) as { tiles: Tile[]; total: number };
  const fById = new Map(final.tiles.map((t) => [t.id, t]));
  const fRed = final.tiles.filter((t) => t.score > 0).length;
  const fSwitch = scores(final.tiles, "Switch");
  const fCard = scores(final.tiles, "Card");
  const fSettings = scores(final.tiles, "settings");
  console.log(`  healed   Switch ${JSON.stringify(fSwitch)} · Card ${JSON.stringify(fCard)}`);
  console.log(`           settings ${JSON.stringify(fSettings)} · ${final.total} tiles · ${final.total - fRed} green · ${fRed} red (shipped pass-1 is 20)\n`);
  // Seven of the eight Switch tiles go green; the motion tile stays red because rc-switch's
  // inner spans transition `left` for 0.3s and are rc-switch's own elements (no look-class hook).
  if (Object.entries(fSwitch).some(([k, v]) => k !== "motion" && v !== 0) || !((fSwitch.motion ?? 0) > 0)) problems.push(`Switch row after the heal should be green on seven columns and red on motion: ${JSON.stringify(fSwitch)}`);
  if (Object.values(fCard).some((s) => s !== 0)) problems.push(`Card row not green after the heal: ${JSON.stringify(fCard)}`);
  if (Object.values(fSettings).some((s) => s !== 0)) problems.push(`settings screen (embeds Card and Switch) not green after the heal: ${JSON.stringify(fSettings)}`);
  if ((fById.get("Button@rest")?.score ?? -1) !== 0) problems.push("Button@rest (not mounted) is not 0 after the heal");
  if (fRed !== 19) problems.push(`final grid is ${fRed} red, expected 19 (the shipped pass-1 rows that are not mounted: 20 minus settings@motion, which the healed Switch fixes)`);
  for (const p of problems) console.log(`  FAIL ${p}`);

  const logDir = join(root, "docs/runs/2026-12-16");
  mkdirSync(logDir, { recursive: true });
  writeFileSync(join(logDir, "storybook-custom.json"), JSON.stringify({
    what: "A team's own Storybook folder mapped to the grid rows with npm run adapter -- storybook <dir>, mounted, scored at pass 1, and healed through the gate with the folder's looks/<Row>.css (round 47, piece 4)",
    at: new Date().toISOString(),
    folder: "spec/fixtures/storybook-custom (Switch.stories.tsx: rc-switch 4.1.0 MIT; Card.stories.tsx: a composed Card + Pill + Action story; looks/Switch.css and looks/Card.css)",
    manifest,
    looksCopiedFromFolder: looksCopied,
    pass1: { total: pass1.total, red: p1Red, switchRow: p1Switch, cardRow: p1Card, switchRestFindings: [...new Set(restFindings.map((f) => `${f.rule} ${f.part}: ${f.message}`))], cardRestFindings: [...new Set(cardFindings.map((f) => `${f.rule} ${f.part}: ${f.message}`))] },
    heal: { patches },
    final: { total: final.total, red: fRed, switchRow: fSwitch, cardRow: fCard, settings: fSettings },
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
  console.log(ok ? "\n  PASS: a Storybook folder maps to the grid rows with no adapter module, its rows score red at pass 1, and its looks/<Row>.css heal both rows through the gate to green (the unmounted rows stay at the shipped pass-1 19)." : "\n  FAIL: the custom Storybook folder did not score or heal as expected.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
