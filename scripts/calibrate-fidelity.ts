// Fidelity calibration (piece 2, revised after Neon's review). Renders each
// fidelity fixture's Rest tile before and after its patch in headless
// Chromium at device scale factor 1, measures the per-instance pixelmatch
// share and the per-instance Rest token invariants, and writes
// spec/fidelity-calibration.json. The limits in spec/scoring.json are chosen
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

type Instance = { png: PNG; style: Record<string, string | string[]> };
type Probe = { instances: Instance[]; canvas: string };

async function render(page: Page, pageFile: string, lookFile: string, tile: string): Promise<Probe> {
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

  const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  // One entry per [data-component] instance in the tile, in document order.
  const boxes = await page.$$eval(`${tile} [data-component]`, (els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: Math.round(r.width), height: Math.round(r.height) };
    }),
  );
  const instances: Instance[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.width <= 0 || b.height <= 0) continue;
    const buf = await page.screenshot({ clip: b, animations: "disabled" });
    const style = await page.evaluate((i) => {
      const el = document.querySelectorAll("[data-component]")[i] as HTMLElement;
      const root = (el.querySelector(".root") ?? el) as HTMLElement;
      const label = (el.querySelector(".label") ?? el) as HTMLElement;
      const cs = getComputedStyle(root);
      const ls = getComputedStyle(label);
      return {
        "background-color": cs.backgroundColor,
        color: ls.color,
        "border-color": [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor],
        "border-radius": [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius],
        "font-family": ls.fontFamily,
        "font-size": ls.fontSize,
        "font-weight": ls.fontWeight,
      };
    }, i);
    instances.push({ png: PNG.sync.read(buf), style });
  }
  return { instances, canvas };
}

/** Pad a PNG to w x h with its content centered on the canvas color. */
function padCentered(img: PNG, w: number, h: number, bg: [number, number, number]): PNG {
  if (img.width === w && img.height === h) return img;
  const out = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) out.data.set([...bg, 255], i * 4);
  const dx = Math.floor((w - img.width) / 2);
  const dy = Math.floor((h - img.height) / 2);
  PNG.bitblt(img, out, 0, 0, img.width, img.height, dx, dy);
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

const fam = (s: string) => s.split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase();
const pxNum = (s: string) => parseFloat(s);

function invariantViolations(before: Record<string, string | string[]>, after: Record<string, string | string[]>, canvas: string): string[] {
  const out: string[] = [];
  for (const prop of ["background-color", "color"]) {
    const d = deltaE(flatten(before[prop] as string, canvas), flatten(after[prop] as string, canvas));
    if (d > inv.colorDeltaE2000Max) out.push(`${prop} ΔE2000 ${d.toFixed(2)}`);
  }
  const bc = before["border-color"] as string[], ac = after["border-color"] as string[];
  for (let i = 0; i < 4; i++) {
    const d = deltaE(flatten(bc[i], canvas), flatten(ac[i], canvas));
    if (d > inv.colorDeltaE2000Max) out.push(`border-color[${i}] ΔE2000 ${d.toFixed(2)}`);
  }
  const br = before["border-radius"] as string[], ar = after["border-radius"] as string[];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(pxNum(br[i]) - pxNum(ar[i])) > inv.radiusTolerancePx) out.push(`border-radius[${i}] ${br[i]} → ${ar[i]}`);
  }
  if (fam(before["font-family"] as string) !== fam(after["font-family"] as string)) out.push(`font-family ${fam(before["font-family"] as string)} → ${fam(after["font-family"] as string)}`);
  if (Math.abs(pxNum(before["font-size"] as string) - pxNum(after["font-size"] as string)) > inv.fontSizeTolerancePx) out.push(`font-size ${before["font-size"]} → ${after["font-size"]}`);
  if (before["font-weight"] !== after["font-weight"]) out.push(`font-weight ${before["font-weight"]} → ${after["font-weight"]}`);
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
  const key = `${pageFile}|${lookFile}|${f.tile}`;
  if (!baseline.has(key)) baseline.set(key, await render(page, pageFile, lookFile, f.tile));
  const before = baseline.get(key)!;
  const after = await render(page, pageFile, join(f.dir, f.after), f.tile);
  const canvasRgb = parse(before.canvas) as any;
  const bg: [number, number, number] = [Math.round(canvasRgb.r * 255), Math.round(canvasRgb.g * 255), Math.round(canvasRgb.b * 255)];

  const n = Math.min(before.instances.length, after.instances.length);
  const instanceShares: number[] = [];
  let maxBoxDeltaH = 0, maxBoxDeltaW = 0;
  const violations: string[] = [];
  for (let i = 0; i < n; i++) {
    const b = before.instances[i], a = after.instances[i];
    const w = Math.max(b.png.width, a.png.width);
    const h = Math.max(b.png.height, a.png.height);
    maxBoxDeltaH = Math.max(maxBoxDeltaH, Math.abs(b.png.height - a.png.height));
    maxBoxDeltaW = Math.max(maxBoxDeltaW, Math.abs(b.png.width - a.png.width));
    const bp = padCentered(b.png, w, h, bg);
    const ap = padCentered(a.png, w, h, bg);
    const changed = pixelmatch(bp.data, ap.data, undefined, w, h, { threshold: px.threshold, includeAA: px.includeAA });
    instanceShares.push(Math.round((changed / (w * h)) * 100000) / 100000);
    for (const v of invariantViolations(b.style, a.style, before.canvas)) violations.push(`instance ${i}: ${v}`);
  }
  results.push({
    rule: f.rule,
    case: f.case,
    kind: f.kind,
    instances: n,
    maxShare: Math.max(...instanceShares),
    maxBoxDeltaH,
    maxBoxDeltaW,
    invariantViolations: violations,
  });
}
await browser.close();

const pixelGreens = results.filter((r) => r.rule === "FID-PIXELS" && r.kind === "green").map((r) => r.maxShare);
const pixelReds = results.filter((r) => r.rule === "FID-PIXELS" && r.kind === "red").map((r) => r.maxShare);
const summary = {
  greenMaxShare: Math.max(...pixelGreens),
  redMinShare: Math.min(...pixelReds),
  instanceShareLimit: px.maxChangedShare,
  boxDeltaLimits: { heightPx: px.maxBoxDeltaHeightPx, widthPx: px.maxBoxDeltaWidthPx },
  separates: Math.max(...pixelGreens) <= px.maxChangedShare && Math.min(...pixelReds) > px.maxChangedShare,
};
const out = {
  $comment: "Written by scripts/calibrate-fidelity.ts. Do not hand-edit: re-run the script.",
  measuredAt: new Date().toISOString(),
  browser: `chromium ${browser.version()}`,
  settings: {
    threshold: px.threshold,
    includeAA: px.includeAA,
    deviceScaleFactor: px.deviceScaleFactor,
    viewport: "1280x800",
    measure: px.measure,
    invariantDeltaE2000Max: inv.colorDeltaE2000Max,
    sizeMismatch: "each instance's crops centered-padded to the larger size with the page canvas color",
  },
  summary,
  results,
};
console.log(JSON.stringify(out, null, 2));
if (process.argv.includes("--write")) writeFileSync(join(repo, "spec/fidelity-calibration.json"), JSON.stringify(out, null, 2) + "\n");
