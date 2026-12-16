// Full grid (piece 7): 85 tiles across 7 columns and 12 rows (10 components +
// 2 screens + orders-empty@rest). Scores every tile, checks determinism, times
// a 20-sample recheck, and writes the grid data, a standalone grid page and a
// screenshot.
//
//   tsx scripts/run-grid.ts [--base http://127.0.0.1:5173]

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import { collectFindingsInPage, collectMotionFindingsInPage, scoreFindings, type Finding, type TileScore } from "../engine/src/probe.ts";
import { motionTokensFromCss } from "../engine/src/full-engine.ts";
import { buildTokenTable, t2Findings, rtlFindings } from "../engine/src/css-rules.ts";
import { flattenTokens, EXT } from "../generator/contract/tokens.ts";
import { emptyPolicy, parsePolicy, verdictOf, type Policy } from "../shared/policy.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const scoring = JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8"));
const columns: { id: string; viewport: { width: number; height: number }; mode: string; dir: string; fixture: string }[] = scoring.grid.columns;
const cols = columns.map((c) => c.id);
const componentRows: string[] = scoring.grid.rows.components;
const screenRows: string[] = scoring.grid.rows.screens;

const baseIdx = process.argv.indexOf("--base");
const base = baseIdx >= 0 ? process.argv[baseIdx + 1] : "http://127.0.0.1:5173";

const FIXTURE: Record<string, string> = { en: "en", "de-max": "demax", ar: "ar", "en-count-max": "max" };
const LIB = join(root, "app/src/generated/library");
const TOKENS_CSS = readFileSync(join(root, "app/src/generated/tokens.css"), "utf8");
const tokenTable = buildTokenTable(TOKENS_CSS);
const motionTokens = motionTokensFromCss(TOKENS_CSS);
const lookCss = (name: string) => readFileSync(join(LIB, name, "look.module.css"), "utf8");

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(base); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`dev server at ${base} did not answer; run npm run dev`);
}

type PageJob = { key: string; kind: "showcase" | "orders" | "settings" | "orders-empty"; column: typeof columns[number] };
const jobs: PageJob[] = [];
for (const column of columns) {
  jobs.push({ key: `showcase:${column.id}`, kind: "showcase", column });
  jobs.push({ key: `orders:${column.id}`, kind: "orders", column });
  jobs.push({ key: `settings:${column.id}`, kind: "settings", column });
}
jobs.push({ key: "orders-empty:rest", kind: "orders-empty", column: columns.find((c) => c.id === "rest")! });

function urlFor(job: PageJob): string {
  const fixture = job.kind === "orders-empty" ? "empty" : FIXTURE[job.column.fixture] ?? "en";
  const page = job.kind === "showcase" ? "showcase" : job.kind === "orders-empty" ? "orders" : job.kind;
  const pageName = job.kind === "showcase" ? "showcase" : page;
  const column = job.kind === "showcase" ? `&column=${job.column.id}` : "";
  return `${base}/?page=${pageName}&fixture=${fixture}&mode=${job.column.mode}&dir=${job.column.dir}${column}`;
}

async function probe(page: Page, kind: PageJob["kind"], column?: string): Promise<Finding[]> {
  const normal = (await page.evaluate(collectFindingsInPage as any, { pageKind: kind === "showcase" ? "showcase" : "screen", t1: tokenTable.t1 })) as Finding[];
  if (column !== "motion") return normal;
  // The motion column: play transitions with reduced motion off (M1), then
  // probe again with prefers-reduced-motion: reduce emulated (M2).
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const m1 = (await page.evaluate(collectMotionFindingsInPage as any, { ...motionTokens, reduced: false })) as Finding[];
  await page.emulateMedia({ reducedMotion: "reduce" });
  const m2 = (await page.evaluate(collectMotionFindingsInPage as any, { ...motionTokens, reduced: true })) as Finding[];
  await page.emulateMedia({ reducedMotion: "no-preference" });
  return [...normal, ...m1, ...m2];
}

await waitForServer();
const browser = await chromium.launch();
const pages = new Map<string, Page>();

for (const job of jobs) {
  const page = await browser.newPage({ viewport: job.column.viewport, deviceScaleFactor: 1 });
  await page.addInitScript("globalThis.__name = function (f) { return f; };");
  const isMotion = job.column.id === "motion";
  await page.emulateMedia({ reducedMotion: isMotion ? "no-preference" : "reduce" });
  await page.goto(urlFor(job), { waitUntil: "networkidle" });
  if (!isMotion) await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
  await page.evaluate(async () => { await document.fonts.ready; });
  pages.set(job.key, page);
}

// Probe every page twice, reloading between, for determinism.
const findings1 = new Map<string, Finding[]>();
const findings2 = new Map<string, Finding[]>();
for (const job of jobs) findings1.set(job.key, await probe(pages.get(job.key)!, job.kind, job.column.id));
for (const job of jobs) {
  const page = pages.get(job.key)!;
  await page.reload({ waitUntil: "networkidle" });
  if (job.column.id !== "motion") await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
  await page.evaluate(async () => { await document.fonts.ready; });
}
for (const job of jobs) findings2.set(job.key, await probe(pages.get(job.key)!, job.kind, job.column.id));
const deterministic = jobs.every((j) => JSON.stringify(findings1.get(j.key)) === JSON.stringify(findings2.get(j.key)));

// Build the 85 tiles.
const tiles: Record<string, TileScore> = {};
const tileOf = (row: string, col: string, findings: Finding[]): TileScore => {
  const s = scoreFindings(findings);
  tiles[`${row}@${col}`] = s;
  return s;
};

for (const col of columns) {
  const showcase = findings1.get(`showcase:${col.id}`)!;
  for (const name of componentRows) {
    let fs = showcase.filter((f) => f.component === name);
    if (col.id === "rest") fs = fs.concat(t2Findings(lookCss(name), tokenTable).map((f) => ({ ...f, component: name })));
    if (col.id === "rtl") fs = fs.concat(rtlFindings(lookCss(name)).map((f) => ({ ...f, component: name })));
    tileOf(name, col.id, fs);
  }
  tileOf("orders", col.id, findings1.get(`orders:${col.id}`)!);
  tileOf("settings", col.id, findings1.get(`settings:${col.id}`)!);
}
tileOf("orders-empty", "rest", findings1.get("orders-empty:rest")!);

// Recheck benchmark: 20 sample patches. Each writes the component's look file,
// waits for Vite HMR, and re-probes that component's 7 tiles (the affected
// set), timing from the patch write to the updated scores.
const recheckTimes: number[] = [];
for (let i = 0; i < 20; i++) {
  const name = componentRows[i % componentRows.length];
  const file = join(LIB, name, "look.module.css");
  const original = readFileSync(file, "utf8");
  const t0 = performance.now();
  writeFileSync(file, original + `\n/* recheck ${i} */\n`);
  await new Promise((r) => setTimeout(r, 120));
  for (const col of columns) {
    const fs = await probe(pages.get(`showcase:${col.id}`)!, "showcase", col.id);
    scoreFindings(fs.filter((f) => f.component === name));
  }
  recheckTimes.push(performance.now() - t0);
  writeFileSync(file, original);
}
await new Promise((r) => setTimeout(r, 150));
recheckTimes.sort((a, b) => a - b);
const medianRecheckMs = Math.round(recheckTimes[Math.floor(recheckTimes.length / 2)]);

const total = Object.keys(tiles).length;
const green = Object.values(tiles).filter((t) => t.score === 0).length;
const failing = total - green;
// policy.json: intentional deviations the team accepts. A tile whose findings
// are all covered is shown as accepted, with the reason, and is never counted
// green; the gate score is unchanged.
let policy: Policy = emptyPolicy();
let policyError = "";
try { policy = parsePolicy(readFileSync(join(root, "policy.json"), "utf8")); } catch (e) { policyError = e instanceof Error ? e.message : String(e); }
const feedTiles: Record<string, unknown> = {};
let acceptedByPolicy = 0;
for (const [id, t] of Object.entries(tiles)) {
  const v = t.score > 0 ? verdictOf(policy, t.findings) : null;
  if (v?.accepted) {
    acceptedByPolicy++;
    feedTiles[id] = { ...t, accepted: true, acceptedReason: v.reason, acceptedBy: v.entries.map((e) => ({ component: e.component, rules: e.rules, ...(e.properties ? { properties: e.properties } : {}) })) };
  } else feedTiles[id] = t;
}
// Derived (not measured) fills, so the grid and the viewer can label them.
let derivedFills: string[] = [];
try {
  const slug = JSON.parse(readFileSync(join(root, "app/src/generated/meta.json"), "utf8")).slug;
  const doc = JSON.parse(readFileSync(join(root, "extractions", slug, "tokens.json"), "utf8"));
  derivedFills = [...flattenTokens(doc).entries()]
    .filter(([p, t]) => (p === "component.button.fill.primary" || p === "component.button.text.primary") && (t.$extensions as any)[EXT]?.reason_kind === "derived")
    .map(([p, t]) => `${p} (${(t.$value as any).hex ?? ""})`);
} catch {}
const summary = { total, green, failing, acceptedByPolicy, deterministic, medianRecheckMs, derivedFills };
const grid = { rows: [...componentRows, ...screenRows, "orders-empty"], columns: cols, tiles: feedTiles, summary, policy: { file: "policy.json", entries: policy.accepted, ...(policyError ? { error: policyError } : {}) } };

mkdirSync(join(root, "app/public"), { recursive: true });
writeFileSync(join(root, "app/public/grid-data.json"), JSON.stringify(grid, null, 2));
mkdirSync(join(root, "docs/assets"), { recursive: true });
writeFileSync(join(root, "docs/assets/grid-data.json"), JSON.stringify(grid, null, 2));

// Standalone grid page for the screenshot.
const cell = (id: string, t?: TileScore) => {
  const accepted = !!(t && t.score > 0 && (feedTiles[id] as { accepted?: boolean })?.accepted);
  const state = !t ? "missing" : accepted ? "accepted" : t.score === 0 ? "green" : "failing";
  const label = t ? (t.score === 0 ? "✓" : String(t.score)) : "–";
  const title = t ? (accepted ? `${t.score} · accepted by policy: ${(feedTiles[id] as { acceptedReason?: string }).acceptedReason ?? ""}` : `${t.score} · ${Object.entries(t.rules).map(([k, v]) => `${k}×${v}`).join(", ") || "clean"}`) : "not scored";
  return `<td class="${state}" title="${title}">${label}</td>`;
};
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Dextractor stress grid</title>
<style>
body{font:14px/1.5 system-ui,-apple-system,sans-serif;margin:0;padding:24px;background:#0d0f12;color:#e8e8ea}
h1{font-size:20px;margin:0 0 4px}p{color:#a4a6ac;margin:0 0 16px;font-size:13px}
table{border-collapse:separate;border-spacing:4px}
th{font-size:11px;color:#a4a6ac;font-weight:500;text-align:left;padding:2px}
td{width:34px;height:30px;text-align:center;border-radius:5px;font-size:12px;font-weight:600}
.green{background:#0d2814;color:#83d494;border:1px solid #346c42}
.failing{background:#3a1412;color:#fb9890;border:1px solid #843c38}
.accepted{background:#2c2410;color:#f0c674;border:1px solid #7a6230}
.missing{background:#1e1f22;color:#a4a6ac;border:1px solid #3b3d41}
</style></head><body>
<h1>Dextractor stress grid</h1>
<p>${green} of ${total} tiles green · ${failing} failing${acceptedByPolicy ? ` (${acceptedByPolicy} accepted by policy.json)` : ""} · deterministic: ${deterministic ? "yes" : "no"} · median recheck ${medianRecheckMs} ms</p>\n${derivedFills.length ? `<p>Derived fills (not measured on the site): ${derivedFills.join(", ")} — see npm run explain</p>` : ""}${policy.accepted.length ? `<p>Accepted by policy: ${policy.accepted.map((e) => `${e.component} ${e.rules.join(",")}${e.properties?.length ? ` (${e.properties.join(", ")})` : ""} — ${e.reason}`).join(" · ")}</p>` : ""}
<table><thead><tr><th>Component</th>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
<tbody>${grid.rows.map((row) => `<tr><th>${row}</th>${cols.map((c) => cell(`${row}@${c}`, tiles[`${row}@${c}`])).join("")}</tr>`).join("")}</tbody></table>
</body></html>`;
writeFileSync(join(root, "docs/assets/grid.html"), html);

const shot = await browser.newPage({ viewport: { width: 900, height: 760 }, deviceScaleFactor: 1 });
await shot.goto("file://" + join(root, "docs/assets/grid.html"));
await shot.screenshot({ path: join(root, "docs/assets/piece-7-grid.png"), fullPage: true });
await browser.close();

console.log(`grid: ${total} tiles, ${green} green, ${failing} failing`);
console.log(`deterministic: ${deterministic}`);
console.log(`median recheck (20 samples): ${medianRecheckMs} ms`);
const byRule: Record<string, number> = {};
for (const t of Object.values(tiles)) for (const [r, n] of Object.entries(t.rules)) byRule[r] = (byRule[r] ?? 0) + n;
console.log("findings by rule:", Object.entries(byRule).sort().map(([r, n]) => `${r}=${n}`).join(" "));
console.log(`wrote app/public/grid-data.json, docs/assets/grid.html, docs/assets/piece-7-grid.png`);
