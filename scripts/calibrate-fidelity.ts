// Fidelity calibration (piece 2). Renders each fidelity fixture's Rest tile
// before and after its patch in headless Chromium at device scale factor 1,
// measures the pixelmatch share and the Rest token invariants, and writes
// spec/fidelity-calibration.json. The limit in spec/scoring.json is chosen
// from these numbers once, before any heal run, and not tuned afterwards.
//
// Run: npx tsx scripts/calibrate-fidelity.ts [--write]

import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { differenceCiede2000, parse, formatHex } from "culori";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fidelityDir = join(repo, "spec/fixtures/fidelity");
const scoring = JSON.parse(readFileSync(join(repo, "spec/scoring.json"), "utf8"));
const px = scoring.fidelity.pixelDiff;
const inv = scoring.fidelity.invariants;
const deltaE = differenceCiede2000();

type Fixture = { rule: string; kind: "red" | "green"; describe: string; page: string; look: string; after: string; tile: string; subject: string; dir: string; case: string };

function loadFixtures(): Fixture[] {
  const out: Fixture[] = [];
  for (const rule of readdirSync(fidelityDir)) {
    const ruleDir = join(fidelityDir, rule);
    if (!existsSync(ruleDir) || !rule.startsWith("FID-")) continue;
    for (const c of readdirSync(ruleDir)) {
      const meta = JSON.parse(readFileSync(join(ruleDir, c, "fixture.json"), "utf8"));
      out.push({ ...meta, dir: join(ruleDir, c), case: c });
    }
  }
  return out.sort((a, b) => (a.rule + a.case).localeCompare(b.rule + b.case));
}

type Probe = { png: PNG; subject: Record<string, string> };

async function render(page: Page, pageFile: string, lookFile: string, tile: string, subject: string): Promise<Probe> {
  await page.goto(pathToFileURL(pageFile).href);
  await page.evaluate(
    (href) =>
      new Promise<void>((done, fail) => {
        const link = document.getElementById("look") as HTMLLinkElement;
        const next = link.cloneNode() as HTMLLinkElement;
        next.onload = () => done();
        next.onerror = () => fail(new Error(`cannot load ${href}`));
        next.href = href;
        link.replaceWith(next);
      }),
    pathToFileURL(lookFile).href,
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => r(null)));
  });
  await page.waitForTimeout(50);
  const buf = await page.locator(tile).screenshot({ animations: "disabled" });
  const subjectStyle = await page.evaluate((sel) => {
    const root = document.querySelector(sel) as HTMLElement;
    const label = root.querySelector(".label") as HTMLElement;
    const cs = getComputedStyle(root);
    const ls = getComputedStyle(label);
    return {
      "background-color": cs.backgroundColor,
      color: ls.color,
      "border-color": cs.borderTopColor,
      "border-radius": cs.borderTopLeftRadius,
      "font-family": ls.fontFamily,
      canvas: getComputedStyle(document.body).backgroundColor,
    };
  }, subject);
  return { png: PNG.sync.read(buf), subject: subjectStyle };
}

function padTo(img: PNG, w: number, h: number, bg: [number, number, number]): PNG {
  if (img.width === w && img.height === h) return img;
  const out = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) out.data.set([...bg, 255], i * 4);
  PNG.bitblt(img, out, 0, 0, img.width, img.height, 0, 0);
  return out;
}

/** Composite a CSS color over the canvas, then hex, so a transparent fill compares as the canvas it shows. */
function flatten(css: string, canvas: string): string {
  const c = parse(css);
  const bg = parse(canvas);
  if (!c || !bg) throw new Error(`cannot parse ${css}`);
  const rc = c as any, rb = bg as any;
  const a = rc.alpha ?? 1;
  return formatHex({ mode: "rgb", r: rc.r * a + rb.r * (1 - a), g: rc.g * a + rb.g * (1 - a), b: rc.b * a + rb.b * (1 - a) });
}

function invariantViolations(before: Record<string, string>, after: Record<string, string>): string[] {
  const out: string[] = [];
  for (const prop of ["background-color", "color", "border-color"]) {
    const d = deltaE(flatten(before[prop], before.canvas), flatten(after[prop], after.canvas));
    if (d > inv.colorDeltaE2000Max) out.push(`${prop} ΔE2000 ${d.toFixed(2)}`);
  }
  const r = Math.abs(parseFloat(before["border-radius"]) - parseFloat(after["border-radius"]));
  if (r > inv.radiusTolerancePx) out.push(`border-radius ${before["border-radius"]} → ${after["border-radius"]}`);
  const fam = (s: string) => s.split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase();
  if (fam(before["font-family"]) !== fam(after["font-family"])) out.push(`font-family ${fam(before["font-family"])} → ${fam(after["font-family"])}`);
  return out;
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: px.deviceScaleFactor, reducedMotion: "reduce" });
const page = await context.newPage();
const results = [];
const baseline = new Map<string, Probe>();

for (const f of loadFixtures()) {
  const pageFile = resolve(f.dir, f.page);
  const lookFile = resolve(f.dir, f.look);
  const key = `${pageFile}|${lookFile}`;
  if (!baseline.has(key)) baseline.set(key, await render(page, pageFile, lookFile, f.tile, f.subject));
  const before = baseline.get(key)!;
  const after = await render(page, pageFile, join(f.dir, f.after), f.tile, f.subject);
  const w = Math.max(before.png.width, after.png.width);
  const h = Math.max(before.png.height, after.png.height);
  const canvasRgb = (parse(before.subject.canvas) as any);
  const bg: [number, number, number] = [Math.round(canvasRgb.r * 255), Math.round(canvasRgb.g * 255), Math.round(canvasRgb.b * 255)];
  const a = padTo(before.png, w, h, bg);
  const b = padTo(after.png, w, h, bg);
  const changed = pixelmatch(a.data, b.data, undefined, w, h, { threshold: px.threshold, includeAA: px.includeAA });
  const share = changed / (w * h);
  results.push({ rule: f.rule, case: f.case, kind: f.kind, tile: `${w}x${h}`, changedPixels: changed, share: Math.round(share * 100000) / 100000, invariantViolations: invariantViolations(before.subject, after.subject) });
}
await browser.close();

const conflicts = new Set(loadFixtures().filter((f) => (f as any).knownConflict).map((f) => `${f.rule}/${f.case}`));
const pixelGreens = results.filter((r) => r.rule === "FID-PIXELS" && r.kind === "green" && !conflicts.has(`${r.rule}/${r.case}`)).map((r) => r.share);
const pixelReds = results.filter((r) => r.rule === "FID-PIXELS" && r.kind === "red").map((r) => r.share);
const summary = {
  greenMaxShare: Math.max(...pixelGreens),
  redMinShare: Math.min(...pixelReds),
  limit: px.maxChangedShare,
  separates: Math.max(...pixelGreens) <= px.maxChangedShare && Math.min(...pixelReds) > px.maxChangedShare,
  knownConflicts: results.filter((r) => conflicts.has(`${r.rule}/${r.case}`)).map((r) => ({ case: `${r.rule}/${r.case}`, share: r.share, refusedAtLimit: r.share > px.maxChangedShare })),
};
const out = {
  $comment: "Written by scripts/calibrate-fidelity.ts. Do not hand-edit: re-run the script.",
  measuredAt: new Date().toISOString(),
  browser: `chromium ${browser.version()}`,
  settings: { threshold: px.threshold, includeAA: px.includeAA, deviceScaleFactor: px.deviceScaleFactor, viewport: "1280x800", invariantDeltaE2000Max: inv.colorDeltaE2000Max, sizeMismatch: "both images padded to the larger size with the page canvas color" },
  summary,
  results,
};
console.log(JSON.stringify(out, null, 2));
if (process.argv.includes("--write")) writeFileSync(join(repo, "spec/fidelity-calibration.json"), JSON.stringify(out, null, 2) + "\n");
