// The heal, replayed without a model: a judge can watch the gate accept the
// patches that the fixer subagents submitted during the first filmed heal (Dec 15).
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
// The healed files are in spec/fixtures/fixpack/, copied from the first filmed
// heal (Dec 15) and extended for the motion column. The patches are not hand-written: they are the diff between pass 1 and
// the accepted result.
//
//   npm run demo:mantine     (demo-heal.ts --library mantine)
//   npm run demo:radix       (demo-heal.ts --library radix)
//   npm run demo:chakra      (demo-heal.ts --library chakra)
//   npm run demo:storybook   (demo-heal.ts --library storybook)
//
// The same replay for an outside library: the library is mounted by the
// adapter, pass 1 is scored, and the patches its heal accepted
// (spec/fixtures/fixpack-<library>/) go through the same gate in an order the
// gate allows.
// - Mantine (MIT) mounts in all ten rows; Table before Checkbox, because
//   Checkbox's 24 px box widens the orders screen until Table's padding is
//   narrowed, and G4 refuses a patch that worsens a screen embedding its row.
// - Radix Themes (MIT) mounts in nine rows; Select stays our own Base UI row
//   because Radix positions its open list outside its tile (see the README),
//   and that row's patch is replayed too.
// - Chakra UI (MIT) mounts in all ten rows (its Emotion styles are in cascade
//   layers, so single-class look files override them).

import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { emptyPolicy, parsePolicy, verdictOf, type Policy } from "../shared/policy.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const REF = "https://justinperea.com";
const SLUG = "justinperea";
const LIBRARY = process.argv.includes("--library") ? process.argv[process.argv.indexOf("--library") + 1] : "";
/** Per library: the order its patches go through the gate. */
const ORDER: Record<string, string[]> = {
  // Table before Checkbox: Checkbox's 24 px box widens the orders screen until Table's padding is narrowed.
  mantine: ["Button", "Tabs", "Switch", "Card", "TextField", "Select", "EmptyState", "Badge", "Table", "Checkbox"],
  // Radix Themes mounts nine rows; Select is our own Base UI row and its patch is replayed too.
  radix: ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"],
  // Chakra UI mounts all ten rows.
  chakra: ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"],
  // The Storybook adapter mounts all ten stories of the bundled sample kit.
  storybook: ["Button", "Badge", "TextField", "Checkbox", "Switch", "Select", "Tabs", "Card", "Table", "EmptyState"],
};
if (LIBRARY && !ORDER[LIBRARY]) { console.error(`demo-heal: no replay for library "${LIBRARY}"`); process.exit(2); }
const FIXPACK = LIBRARY ? `spec/fixtures/fixpack-${LIBRARY}` : "spec/fixtures/fixpack";
const LIBRARY_NAME: Record<string, string> = { mantine: "Mantine 9.9.1 (MIT)", radix: "Radix Themes 3.3.0 (MIT)", chakra: "Chakra UI 3.38.0 (MIT)", storybook: "the Storybook sample kit 1.0.0 (MIT, bundled)" };
const ROW_COUNT: Record<string, string> = { mantine: "all ten", radix: "nine", chakra: "all ten", storybook: "all ten" };
const ADAPTER_MARKER = join(root, "app/src/generated/library/.adapter.json");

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

const children: ChildProcess[] = [];
const stop = (code = 0) => {
  for (const c of children) {
    if (!c.pid) continue;
    try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} }
  }
  process.exit(code);
};
process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));

type Hunk = { old: string; new: string; reason: string };

/**
 * The replay patch: the whole look file replaced by its healed text, as one
 * hunk. The gate applies it like any patch (the old text is the file as it
 * stands, which occurs once) and judges every changed declaration against it.
 */
export function diffHunks(before: string, after: string, reason: string): Hunk[] {
  if (before === after) return [];
  return [{ old: before, new: after, reason }];
}

async function main(): Promise<void> {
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

  console.log(LIBRARY
    ? `dextractor demo:${LIBRARY} · an outside library mounted, its accepted patches replayed through the gate, no model\n`
    : "dextractor demo:heal · the accepted patches replayed through the gate, no model\n");
  console.log(`  app      ${appUrl}`);
  console.log(`  engine   ${engineUrl}`);
  const ex = await tool("extract_source", { ref: REF, sourceId: SLUG });
  console.log(`  extract  ${ex.summary?.tokens ?? "?"} tokens · ${ex.summary?.polarity ?? "?"}`);
  await tool("build_system", { sources: [{ sourceId: SLUG }] });
  await tool("generate_library");
  if (LIBRARY) {
    execFileSync("npx", ["tsx", "scripts/adapter.ts", "mount", LIBRARY], { cwd: root, stdio: "ignore" });
    await fetch(`${engineUrl}/reload`, { method: "POST" });
    await new Promise((r) => setTimeout(r, 3000));
    console.log(`  mount    ${LIBRARY_NAME[LIBRARY]} in ${ROW_COUNT[LIBRARY]} rows`);
  }
  const pass1 = await tool("run_grid");
  console.log(`  pass 1   ${pass1.total} tiles · ${pass1.total - red(pass1.tiles)} green · ${red(pass1.tiles)} red\n`);

  // Component rows have a look file; screen rows (orders, settings) do not.
  const failing = ([...new Set(pass1.tiles.filter((t: { score: number }) => t.score > 0).map((t: { id: string }) => t.id.split("@")[0]))] as string[])
    .filter((name) => existsSync(join(root, "app/src/generated/library", name, "look.module.css")));
  const components = LIBRARY ? ORDER[LIBRARY].filter((n) => failing.includes(n)) : failing;
  let accepted = 0;
  let refused = 0;
  for (const name of components) {
    const file = join(root, "app/src/generated/library", name, "look.module.css");
    const before = readFileSync(file, "utf8");
    const after = readFileSync(join(root, FIXPACK, `${name}.css`), "utf8");
    const hunks = diffHunks(before, after, `replay of the accepted fix for ${name}`);
    const out = await tool("submit_patch", { file, hunks });
    if (out.accepted) {
      accepted++;
      console.log(`  accepted ${name.padEnd(11)} ${hunks.length} hunk${hunks.length === 1 ? "" : "s"} · recheck ${out.recheckMs} ms`);
    } else {
      refused++;
      console.log(`  refused  ${name.padEnd(11)} ${String(out.why ?? "").slice(0, 100)}`);
    }
  }
  const end = await tool("run_grid");
  console.log(`\n  ${accepted} accepted, ${refused} refused`);
  console.log(`  final    ${end.total} tiles · ${end.total - red(end.tiles)} green · ${red(end.tiles)} red`);
  // policy.json: findings the team accepts as intentional deviations. The gate
  // still reports them (the score is unchanged); the grid and this replay show
  // them as accepted, with the reason, and never count them green.
  let policy: Policy = emptyPolicy();
  let policyNote = "";
  try { policy = parsePolicy(readFileSync(join(root, "policy.json"), "utf8")); } catch (e) { policyNote = e instanceof Error ? e.message : String(e); }
  const acceptedByPolicy: string[] = [];
  const uncoveredRed: string[] = [];
  for (const t of end.tiles as { id: string; score: number; findings?: { rule: string; component?: string; property?: string }[] }[]) {
    if (t.score === 0) continue;
    const v = verdictOf(policy, t.findings ?? []);
    if (v.accepted) acceptedByPolicy.push(t.id);
    else uncoveredRed.push(t.id);
  }
  const stillRed = [...new Set(uncoveredRed.map((id) => id.split("@")[0]))];
  if (stillRed.length) console.log(`  still red: ${stillRed.join(", ")}`);
  if (policyNote) console.log(`  policy   not read: ${policyNote}`);
  else if (acceptedByPolicy.length) {
    const rows = [...new Set(acceptedByPolicy.map((id) => id.split("@")[0]))];
    console.log(`  policy   ${acceptedByPolicy.length} tile(s) accepted by policy.json: ${rows.join(", ")} — shown as accepted, not counted green`);
    for (const e of policy.accepted) console.log(`           ${e.component} · ${e.rules.join(", ")}${e.properties?.length ? ` (${e.properties.join(", ")})` : ""}: ${e.reason}`);
  }
  // The Mantine replay is the policy's worked example: the 16 Badge and orders
  // tiles (including their motion tiles) are all accepted by policy.json.
  const policyCheckFailed = LIBRARY === "mantine" && acceptedByPolicy.length !== 16;
  if (policyCheckFailed) console.error(`\ndemo:${LIBRARY}: expected policy.json to accept the 16 Badge and orders tiles, got ${acceptedByPolicy.length}`);
  // The Storybook replay is the generic adapter's worked example: all ten
  // mounted rows and both screens must be green at the end (97 of 97).
  const storybookRows = LIBRARY === "storybook" ? new Set([...ORDER.storybook, "orders", "settings", "orders-empty"]) : null;
  const storybookRed = storybookRows ? (end.tiles as { id: string; score: number }[]).filter((t) => t.score > 0 && storybookRows.has(t.id.split("@")[0])).map((t) => `${t.id}=${t.score}`) : [];
  const storybookFailed = storybookRed.length > 0;
  if (storybookFailed) console.error(`\ndemo:${LIBRARY}: expected all ten storybook rows and both screens to be green, still red: ${storybookRed.join(", ")}`);
  if (LIBRARY === "mantine") {
    console.log(`\nMantine's own components, with the patches its heal accepted, replayed through the same`);
    console.log(`gate with no model. Badge's 11 px, 700-weight type is Mantine's design: the gate reports it`);
    console.log(`(the Rest type is frozen), and policy.json accepts it as an intentional deviation, so the`);
    console.log(`grid shows those tiles as accepted, not red. The motion column keeps Button@motion red:`);
    console.log(`Mantine's Button loader span transitions inline in Mantine's own JS, which a look file cannot`);
    console.log(`override without !important (the gate forbids it), so it is reported, not waived.`);
  } else if (LIBRARY === "radix") {
    console.log(`\nRadix Themes' own components in nine rows, with the patches its heal accepted, replayed`);
    console.log(`through the same gate with no model. Select is our own Base UI Select: Radix positions its`);
    console.log(`open list outside its tile, so that row is not mounted from Radix; its one rtl patch is`);
    console.log(`replayed with the rest. The motion column keeps three tiles red (Button@motion: Radix's`);
    console.log(`spinner leaves; Switch@motion and settings@motion: the Radix Switch thumb), all Radix-internal`);
    console.log(`elements with no hook for a look class; they are reported, not waived.`);
  } else if (LIBRARY === "chakra") {
    console.log(`\nChakra UI's own components in all ten rows (its EmptyState included), with the patches its`);
    console.log(`heal accepted, replayed through the same gate with no model. The motion column keeps`);
    console.log(`Button@motion red (Chakra's internal loading spinner animates for 500ms); reported, not waived.`);
  } else if (LIBRARY === "storybook") {
    console.log(`\nAll ten stories of the bundled sample kit, mounted by the generic Storybook adapter (Storybook's`);
    console.log(`portable stories API), with the patches their heal accepted replayed through the same gate`);
    console.log(`with no model.`);
  } else {
    console.log(`\nThese are the patches the fixer subagents submitted during the filmed run, replayed`);
    console.log(`through the same gate with no model. The live heal (fixers writing patches) needs a`);
    console.log(`Claude Code session; the grid page shows it when one is attached.`);
  }
  // Optional evidence capture: --snapshot <dir> waits for the grid feed to carry
  // the policy verdicts, screenshots the grid page and writes the feed's policy
  // summary next to it.
  const snapArg = process.argv.includes("--snapshot") ? process.argv[process.argv.indexOf("--snapshot") + 1] : "";
  if (snapArg) {
    const feedPath = join(root, "app/public/grid-data.json");
    const until = Date.now() + 8000;
    while (Date.now() < until) {
      try { const f = JSON.parse(readFileSync(feedPath, "utf8")); if ((f.summary?.acceptedByPolicy ?? 0) === acceptedByPolicy.length && f.source) break; } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    mkdirSync(join(root, snapArg), { recursive: true });
    const { chromium } = await import("playwright");
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
    await page.goto(`${appUrl}/?page=grid`, { waitUntil: "load" }).catch(() => {});
    // The page polls /grid-data.json every 700 ms; wait for the matrix, and
    // reload once if Vite was mid-restart when the page first loaded.
    const matrix = 'table[aria-label="Tile status"]';
    const ready = await page.waitForSelector(matrix, { timeout: 12000 }).then(() => true).catch(() => false);
    if (!ready) {
      await page.reload({ waitUntil: "load" }).catch(() => {});
      await page.waitForSelector(matrix, { timeout: 12000 }).catch(() => {});
    }
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(root, snapArg, "grid.png"), fullPage: true });
    await browser.close();
    const feed = JSON.parse(readFileSync(feedPath, "utf8"));
    const acceptedTiles = Object.entries(feed.tiles as Record<string, { accepted?: boolean; score?: number; rules?: Record<string, number>; acceptedReason?: string }>)
      .filter(([, t]) => t.accepted)
      .map(([id, t]) => ({ id, score: t.score, rules: t.rules, acceptedReason: t.acceptedReason }));
    const finalScores: Record<string, Record<string, number>> = {};
    for (const t of end.tiles as { id: string; score: number }[]) {
      const [row, col] = t.id.split("@");
      (finalScores[row] ??= {})[col] = t.score;
    }
    writeFileSync(join(root, snapArg, "run.json"), JSON.stringify({
      what: acceptedByPolicy.length
        ? `policy.json in the grid after demo:${LIBRARY || "heal"} (round 41, piece 2)`
        : `the grid after demo:${LIBRARY || "heal"}: final tile scores, accepted patches and policy verdicts`,
      at: new Date().toISOString(),
      library: LIBRARY || "justinperea",
      accepted,
      refused,
      policyFile: feed.policy?.file,
      policyEntries: feed.policy?.entries,
      summary: feed.summary,
      acceptedTiles,
      stillRed: uncoveredRed,
      finalScores,
      note: "The gate score of an accepted tile is unchanged; the grid shows it as accepted with the reason and never counts it green.",
    }, null, 2) + "\n");
    console.log(`  snapshot ${snapArg}/grid.png and ${snapArg}/run.json`);
  }
  // Put the working tree back the way the clone found it.
  // Stop the engine before restoring: it rewrites the feed every 1.5 s and would
  // otherwise write over the checkout.
  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  // Wait until the engine stops answering before restoring: its feed timer
  // keeps writing while it shuts down.
  const engineUntil = Date.now() + 5000;
  while (Date.now() < engineUntil) {
    try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; }
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 300));
  // The run regenerates app/src/generated and the grid feed, so restoring the
  // committed files at the end is always safe: it puts our own rows back even
  // when the clone was already dirty (after a grid Run or an earlier demo).
  try {
    execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root });
    if (LIBRARY) rmSync(ADAPTER_MARKER, { force: true });
    console.log("  restored " + RESTORE.join(", "));
  }
  catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  // A refused replay means the gate or the fixpack changed: fail, so check:judge
  // catches it instead of passing on any outcome. The Mantine replay also fails
  // if policy.json no longer accepts its 14 remaining tiles.
  stop(refused > 0 || policyCheckFailed || storybookFailed ? 1 : 0);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
