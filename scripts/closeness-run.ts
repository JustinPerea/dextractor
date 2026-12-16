// Shared closeness scoring for demo:image and the closeness loop (round 58):
// the primary score compares the source image with a rebuild of the source's
// own layout (measured regions placed at their positions and sizes, styled
// from tokens.json); the old Settings-screen score is kept as a second number.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import { PNG } from "pngjs";
import { differenceCiede2000, parse } from "culori";
import { extractImage, readImage, type ImageExtraction } from "../generator/image.ts";
import { imageSimilarity, tokenAgreement, tokenCloseness } from "../generator/closeness.ts";
import { buildRebuildHtml, differenceHeatmap } from "../generator/rebuild.ts";
import type { TokenDoc } from "../generator/contract/tokens.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dE = differenceCiede2000();
const de = (a: string, b: string) => { try { return dE(parse(a)!, parse(b)!); } catch { return Infinity; } };
const r1 = (n: number) => Math.round(n * 10) / 10;

export type RegionDiff = { region: number; kind: string; source: { color: string; radiusPx: number | null; w: number; h: number }; rendered: { kind: string; color: string; radiusPx: number | null; w: number; h: number } | null; colourDeltaE: number | null; radiusDiffPx: number | null; crop: string | null };
export type Score = { overall: number; similarity: ReturnType<typeof imageSimilarity>; agreement: ReturnType<typeof tokenAgreement>; tokens: ReturnType<typeof tokenCloseness>; regions: RegionDiff[]; screen: string };
export type ClosenessPair = { rebuild: Score & { heatmap: string; heatmapMeanDeltaE: number; mapping: ReturnType<typeof buildRebuildHtml>["mapping"] }; settings: Score; source: string };

export function regionDiffs(source: ImageExtraction, rendered: ImageExtraction, meta: any): RegionDiff[] {
  const crops: { region: number; kind: string; file: string }[] = meta.crops ?? [];
  const ren = rendered.regions ?? [];
  const out: RegionDiff[] = [];
  (source.regions ?? []).forEach((r, i) => {
    if (!(r.kind === "button" || r.kind === "pill" || r.kind === "card" || r.glass)) return;
    const sameKind = ren.filter((x) => x.kind === r.kind);
    const pool = sameKind.length ? sameKind : ren;
    let best: (typeof ren)[number] | null = null, bestD = Infinity;
    for (const x of pool) { const d = de(r.color, x.color); if (d < bestD) { bestD = d; best = x; } }
    out.push({
      region: i, kind: r.kind,
      source: { color: r.color, radiusPx: r.radiusPx, w: r.w, h: r.h },
      rendered: best ? { kind: best.kind, color: best.color, radiusPx: best.radiusPx, w: best.w, h: best.h } : null,
      colourDeltaE: best ? r1(bestD) : null,
      radiusDiffPx: best && r.radiusPx !== null && best.radiusPx !== null ? Math.abs(best.radiusPx - r.radiusPx) : null,
      crop: crops.find((c) => c.region === i)?.file ?? null,
    });
  });
  return out.sort((a, b) => (b.colourDeltaE ?? 0) + (b.radiusDiffPx ?? 0) * 2 - ((a.colourDeltaE ?? 0) + (a.radiusDiffPx ?? 0) * 2));
}

function sourceTypeTokens(tokens: TokenDoc): number[] {
  try { return Object.values((tokens as any)?.ref?.font?.size ?? {}).map((t: any) => Number(t?.$value?.value)).filter((n) => Number.isFinite(n)); } catch { return []; }
}

/** Score a rendered image against the source: overall similarity, per-token differences, region differences. */
export function measureImageCloseness(imagePath: string, sourcePng: PNG, source: ImageExtraction, tokens: TokenDoc, meta: any): Score {
  const renderedPng = readImage(imagePath);
  const rendered = extractImage(imagePath);
  const regions = (source.regions ?? []).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
  const similarity = imageSimilarity(sourcePng, renderedPng, { regions });
  const agreement = tokenAgreement(source, tokens);
  // Overall: 70% what the rendered rebuild looks like against the source
  // (colour, structure, edges, weighted towards the component regions) and
  // 30% how well the tokens agree with the source's measurements.
  const overall = Math.round((0.7 * similarity.overall + 0.3 * agreement.overall) * 1000) / 1000;
  const tk = tokenCloseness(source, rendered, { sourceTypeTokens: sourceTypeTokens(tokens) });
  return { overall, similarity, agreement, tokens: tk, regions: regionDiffs(source, rendered, meta), screen: imagePath };
}

/** Render the rebuild of the source layout (an HTML page styled from tokens.json) and score it, with a difference heatmap. */
export async function scoreRebuild(page: Page, slug: string, extraction: ImageExtraction, tokens: TokenDoc, mode: "light" | "dark", sourcePng: PNG, source: ImageExtraction, meta: any, opts: { rebuildPath?: string; heatmapPath?: string } = {}): Promise<ClosenessPair["rebuild"]> {
  const dir = join(root, "extractions", slug, "closeness");
  mkdirSync(dir, { recursive: true });
  const rebuildPath = opts.rebuildPath ?? join(dir, "rebuild.png");
  const heatmapPath = opts.heatmapPath ?? join(dir, "heatmap.png");
  const htmlPath = join(dir, "rebuild.html");
  const { html, mapping } = buildRebuildHtml(extraction, tokens, { mode });
  writeFileSync(htmlPath, html);
  await page.setViewportSize({ width: extraction.meta.width, height: extraction.meta.height });
  // A Vite reload of the app page can race a navigation to the file:// rebuild:
  // wait for the rebuild document itself before taking the screenshot.
  const rebuildUrl = "file://" + htmlPath;
  let onRebuild = false;
  for (let attempt = 0; attempt < 4 && !onRebuild; attempt++) {
    await page.goto(rebuildUrl, { waitUntil: "load" }).catch(() => {});
    try { await page.waitForSelector("body[data-rebuild]", { timeout: 1500 }); onRebuild = true; } catch { await page.waitForTimeout(150); }
  }
  if (!onRebuild) throw new Error("the rebuild page did not load");
  await page.waitForTimeout(100);
  await page.screenshot({ path: rebuildPath });
  const score = measureImageClosenessLocal(rebuildPath, sourcePng, source, tokens, meta);
  const heat = differenceHeatmap(sourcePng, readImage(rebuildPath), heatmapPath);
  return { ...score, screen: rebuildPath, heatmap: heatmapPath, heatmapMeanDeltaE: heat.meanDeltaE, mapping };
}
function measureImageClosenessLocal(...args: Parameters<typeof measureImageCloseness>): Score { return measureImageCloseness(...args); }

/** Render the generated Settings screen at the source's size (the old score) and score it. */
export async function scoreSettings(page: Page, appUrl: string, width: number, height: number, mode: "light" | "dark", outPath: string, sourcePng: PNG, source: ImageExtraction, tokens: TokenDoc, meta: any): Promise<Score> {
  await page.setViewportSize({ width, height });
  await page.goto(`${appUrl}/?page=settings&fixture=en&mode=${mode}&dir=ltr`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-screen="settings"]', { timeout: 10000 });
  await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
  await page.evaluate(async () => { await (document as any).fonts.ready; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: outPath });
  return { ...measureImageCloseness(outPath, sourcePng, source, tokens, meta), screen: outPath };
}

function thumb(sourcePng: PNG, width = 420): PNG {
  const th = Math.max(1, Math.round((sourcePng.height / sourcePng.width) * width));
  const out = new PNG({ width, height: th });
  for (let y = 0; y < th; y++) for (let x = 0; x < width; x++) {
    const sx = Math.min(sourcePng.width - 1, Math.floor((x / width) * sourcePng.width));
    const sy = Math.min(sourcePng.height - 1, Math.floor((y / th) * sourcePng.height));
    const si = (sourcePng.width * sy + sx) << 2, di = (width * y + x) << 2;
    for (let k = 0; k < 4; k++) out.data[di + k] = sourcePng.data[si + k];
  }
  return out;
}

export function writeSourceThumb(slug: string, sourcePng: PNG): string {
  const dir = join(root, "extractions", slug, "closeness");
  mkdirSync(dir, { recursive: true });
  const rel = "closeness/source.png";
  writeFileSync(join(root, "extractions", slug, rel), PNG.sync.write(thumb(sourcePng)));
  return rel;
}

function tokenTable(score: Score): string {
  const c = score.tokens;
  const fmt = (v: number | null, unit = "") => (v === null ? "—" : `${v}${unit}`);
  const list = (a: number[], unit = "") => (a.length ? a.join(", ") + unit : "—");
  return `<table><thead><tr><th>Token</th><th>Difference</th><th>Source vs rendered</th></tr></thead><tbody>
<tr><td><strong>Colour (ΔE2000)</strong></td><td>mean ${fmt(c.colour.meanDeltaE)}, dominant ${fmt(c.colour.dominantDeltaE)}</td><td>${c.colour.matched.map((m) => `${m.source} → ${m.rendered} (ΔE ${m.deltaE})`).join("; ") || "—"}</td></tr>
<tr><td><strong>Corner radius</strong></td><td>${fmt(c.radius.meanDiffPx, " px")}</td><td>source ${list(c.radius.source, " px")} · rendered ${list(c.radius.rendered, " px")}</td></tr>
<tr><td><strong>Spacing gaps</strong></td><td>${fmt(c.spacing.meanDiffPx, " px")}</td><td>source ${list(c.spacing.source, " px")} · rendered ${list(c.spacing.rendered, " px")}</td></tr>
<tr><td><strong>Type size</strong></td><td>${fmt(c.typeSize.meanDiffPx, " px")}</td><td>source ${list(c.typeSize.source, " px")} (${c.typeSize.basis}) · rendered ${list(c.typeSize.rendered, " px")}</td></tr>
</tbody></table>`;
}

/**
 * The closeness section for the design sheet and report: source, rebuild and
 * difference heatmap side by side, the rebuild score as the primary number,
 * the Settings-screen score kept as a second number, and the per-token tables.
 */
export function closenessHtml(pair: ClosenessPair, opts: { beforeAfter?: { before: ClosenessPair; after: ClosenessPair; summary: string } } = {}): string {
  const { rebuild, settings } = opts.beforeAfter ? opts.beforeAfter.after : pair;
  const b = opts.beforeAfter?.before;
  const fig = `<div class="closeness-fig" style="display:flex;gap:12px;align-items:flex-start;margin:10px 0">
<figure style="flex:1;margin:0"><img src="${escAttr(pair.source)}" style="width:100%;border-radius:6px;border:1px solid rgba(23,24,28,.12)" alt="source image"><figcaption style="font-size:12px;color:rgba(23,24,28,.65)">Source</figcaption></figure>
<figure style="flex:1;margin:0"><img src="closeness/rebuild.png" style="width:100%;border-radius:6px;border:1px solid rgba(23,24,28,.12)" alt="rebuild of the source layout styled from tokens.json"><figcaption style="font-size:12px;color:rgba(23,24,28,.65)">Rebuild from tokens.json</figcaption></figure>
<figure style="flex:1;margin:0"><img src="closeness/heatmap.png" style="width:100%;border-radius:6px;border:1px solid rgba(23,24,28,.12)" alt="difference heatmap between source and rebuild"><figcaption style="font-size:12px;color:rgba(23,24,28,.65)">Difference heatmap (ΔE, dark = close)</figcaption></figure>
</div>`;
  const beforeAfterLine = opts.beforeAfter
    ? `<p><strong>Before → after:</strong> rebuild score ${opts.beforeAfter.before.rebuild.overall} → ${opts.beforeAfter.after.rebuild.overall}; Settings-screen score ${opts.beforeAfter.before.settings.overall} → ${opts.beforeAfter.after.settings.overall}. ${opts.beforeAfter.summary}</p>`
    : "";
  return `${fig}
${beforeAfterLine}
<p><strong>Rebuild closeness (primary): ${rebuild.overall}</strong> (1 = identical; 0.7 × image ${rebuild.similarity.overall} + 0.3 × token agreement ${rebuild.agreement.overall}). ${b ? `Before: ${b.rebuild.overall}. ` : ""}<a href="closeness/rebuild.png">rebuild.png</a> · <a href="closeness/heatmap.png">heatmap.png</a></p>
<p>Image part: on a ${rebuild.similarity.grid} grid weighted towards the component regions (1× background, up to 4× inside regions) — colour similarity ${rebuild.similarity.colourSimilarity} (mean ΔE ${rebuild.similarity.meanDeltaE}), structure similarity ${rebuild.similarity.structureSimilarity}, edge similarity ${rebuild.similarity.edgeSimilarity}; heatmap mean ΔE ${rebuild.heatmapMeanDeltaE}. Token agreement: colours ${rebuild.agreement.colour} (measured palette vs nearest token colour, mean ΔE ${rebuild.agreement.detail.colourDeltaE ?? "—"}), radii ${rebuild.agreement.radius} (measured radii vs nearest radius token, mean diff ${rebuild.agreement.detail.radiusDiffPx ?? "—"} px), type scale ${rebuild.agreement.typeSize}, spacing ${rebuild.agreement.spacing}.</p>
<p class="muted"><strong>What this score measures, and what it can't.</strong> It measures, given the layout measured from the source (each region's position and size, each text band's box), how well tokens.json reproduces the look: colours, corner radii, type scale, spacing and shadows, rendered at the source's size and compared with the source image, plus how closely the tokens agree with the source's own measurements. It cannot tell whether the layout was inferred well — the layout is copied from the source's measurements — and it is not a judgement of content, text legibility or originality; a small detail can still be wrong without moving the number much. The Settings-screen score below compares unlike layouts, so it tracks palette and type far more than layout.</p>
${tokenTable(rebuild)}
<p><strong>Settings-screen closeness (second number, the old score): ${settings.overall}</strong> — the generated Settings screen rendered at the source's size in the extracted style, which compares unlike layouts. ${b ? `Before: ${b.settings.overall}. ` : ""}<a href="closeness/screen.png">screen.png</a></p>
${tokenTable(settings)}`;
}
function escAttr(s: string): string { return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;"); }
