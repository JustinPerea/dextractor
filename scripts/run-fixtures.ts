// Rule fixture harness (piece 7): every red fixture must fail its rule and
// every green fixture must pass. CSS-text fixtures (T2, RTL) run without a
// browser; page fixtures run the in-page probe at their column's viewport,
// mode and direction.
//
//   tsx scripts/run-fixtures.ts [--only H4] [--verbose]

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { collectFindingsInPage, collectMotionFindingsInPage, type Finding } from "../engine/src/probe.ts";
import { motionTokensFromCss } from "../engine/src/full-engine.ts";
import { buildTokenTable, t2Findings, rtlFindings } from "../engine/src/css-rules.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const FIX = join(root, "spec/fixtures/rules");
const scoring = JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8"));
const COLUMNS: Record<string, any> = Object.fromEntries(scoring.grid.columns.map((c: any) => [c.id, c]));

const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx >= 0 ? process.argv[onlyIdx + 1] : null;
const verbose = process.argv.includes("--verbose");

function dirs(dir: string): string[] {
  return readdirSync(dir).filter((d) => statSync(join(dir, d)).isDirectory());
}

const fixtures: { rule: string; name: string; dir: string; meta: any }[] = [];
for (const rule of dirs(FIX)) {
  if (only && rule !== only) continue;
  for (const name of dirs(join(FIX, rule))) {
    const d = join(FIX, rule, name);
    if (!existsSync(join(d, "fixture.json"))) continue;
    fixtures.push({ rule, name, dir: d, meta: JSON.parse(readFileSync(join(d, "fixture.json"), "utf8")) });
  }
}

const browser = await chromium.launch();
let pass = 0;
const failures: string[] = [];
const results: { rule: string; name: string; kind: string; ok: boolean; count: number }[] = [];

for (const fx of fixtures) {
  const { rule, kind, expect } = fx.meta;
  let findings: Finding[] = [];
  try {
    if (fx.meta.look) {
      const css = readFileSync(join(fx.dir, fx.meta.look), "utf8");
      const tokensPath = fx.meta.tokensCss ? resolve(fx.dir, fx.meta.tokensCss) : null;
      const table = tokensPath ? buildTokenTable(readFileSync(tokensPath, "utf8")) : buildTokenTable(":root{}");
      findings = rule === "T2" ? t2Findings(css, table) : rule === "RTL" ? rtlFindings(css) : [];
    } else if (fx.meta.page) {
      const col = COLUMNS[fx.meta.column] ?? COLUMNS.rest;
      const page = await browser.newPage({ viewport: col.viewport, deviceScaleFactor: 1 });
      await page.addInitScript("globalThis.__name = function (f) { return f; };");
      const tokensPath = fx.meta.tokensCss ? resolve(fx.dir, fx.meta.tokensCss) : null;
      const table = tokensPath ? buildTokenTable(readFileSync(tokensPath, "utf8")) : null;
      await page.goto(pathToFileURL(join(fx.dir, fx.meta.page)).href, { waitUntil: "load" });
      if (tokensPath) await page.addStyleTag({ path: tokensPath });
      await page.evaluate(({ dir, mode }: any) => {
        document.documentElement.dir = dir;
        if (mode === "dark") document.documentElement.dataset.mode = "dark";
      }, { dir: col.dir, mode: col.mode });
      if (fx.meta.focus) {
        if (fx.meta.focus.method === "keyboard") {
          await page.focus(fx.meta.focus.selector).catch(() => {});
          await page.keyboard.press("Tab");
          // Tab may move focus; return to the target if it left it.
          await page.evaluate((s: string) => {
            const el = document.querySelector(s) as HTMLElement | null;
            if (el && document.activeElement !== el) el.focus({ focusVisible: true } as any);
          }, fx.meta.focus.selector);
        }
      }
      await page.evaluate(async () => { await document.fonts.ready; });
      if (rule === "M1" || rule === "M2") {
        // The motion rules run the motion probe: M1 with reduced motion off,
        // M2 with prefers-reduced-motion: reduce emulated.
        const mt = motionTokensFromCss(tokensPath ? readFileSync(tokensPath, "utf8") : ":root{}");
        await page.emulateMedia({ reducedMotion: rule === "M2" ? "reduce" : "no-preference" });
        findings = await page.evaluate(collectMotionFindingsInPage as any, { ...mt, reduced: rule === "M2" });
      } else {
        findings = await page.evaluate(collectFindingsInPage as any, { pageKind: "fixture", t1: table?.t1 });
      }
      await page.close();
    }
  } catch (err) {
    failures.push(`${rule}/${fx.name}: harness error ${(err as Error).message}`);
    results.push({ rule, name: fx.name, kind, ok: false, count: -1 });
    continue;
  }
  const ofRule = findings.filter((f) => f.rule === rule);
  let ok = expect === "fail" ? ofRule.length >= 1 : ofRule.length === 0;
  // A red fixture with an attribute target (data-part/slot/component) must fire
  // on that element, not just anywhere. Tag targets (p, input, button) are
  // skipped because a rule may legitimately fire on a descendant.
  if (ok && expect === "fail" && fx.meta.target && /\[data-/.test(fx.meta.target)) {
    const key = ((fx.meta.target.match(/\[data-(?:part|slot|component)=["']?([^\]"']+)/)?.[1]) ?? fx.meta.target).replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
    ok = ofRule.some((f) => [f.part, f.component, f.selector].some((v) => (v ?? "").toLowerCase().includes(key)));
  }
  results.push({ rule, name: fx.name, kind, ok, count: ofRule.length });
  if (ok) pass++;
  else {
    failures.push(`${rule}/${fx.name} (${kind}): expected ${expect}, got ${ofRule.length} finding(s)`);
    if (verbose) for (const f of ofRule.slice(0, 4)) failures.push(`    ${f.message} [${f.selector}]`);
  }
}

await browser.close();

const byRule = new Map<string, { ok: number; total: number }>();
for (const r of results) {
  const b = byRule.get(r.rule) ?? { ok: 0, total: 0 };
  b.total++;
  if (r.ok) b.ok++;
  byRule.set(r.rule, b);
}
console.log("rule fixtures:");
for (const [rule, b] of [...byRule.entries()].sort()) console.log(`  ${rule}: ${b.ok}/${b.total}`);
console.log(`\n${pass}/${results.length} fixtures pass`);
if (failures.length) {
  console.log("\nfailures:");
  for (const f of failures) console.log("  " + f);
  process.exit(1);
}
