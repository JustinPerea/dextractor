// Closeness score (round 56): how close is a demo screen rendered in the
// extracted style to the source image it was generated from?
//
// Two parts, both deterministic and model-free:
//  1. Per-token differences between the source image's measurements and the
//     rendered screen's own measurements: colour (CIEDE2000), corner radius
//     (px), spacing gaps (px) and inferred type size (px).
//  2. One overall image-similarity number from a 32 x 32 colour/luma grid:
//     colour similarity (1 - mean deltaE / 100) averaged with structure
//     similarity ((luma correlation + 1) / 2).

import { differenceCiede2000, parse } from "culori";
import type { ImageExtraction } from "./image.ts";
import { PNG } from "pngjs";

const de = differenceCiede2000();

function dE(a: string, b: string): number {
  try { return de(parse(a)!, parse(b)!); } catch { return 0; }
}
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Average colour and luma of each cell of a cols x rows grid over the image. */
function gridOf(png: PNG, cols = 32, rows = 32): { r: number; g: number; b: number; l: number }[] {
  const cells: { r: number; g: number; b: number; l: number }[] = [];
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
    const x0 = Math.floor((gx * png.width) / cols), x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * png.width) / cols));
    const y0 = Math.floor((gy * png.height) / rows), y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * png.height) / rows));
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = y0; y < Math.min(y1, png.height); y++) for (let x = x0; x < Math.min(x1, png.width); x++) {
      const i = (png.width * y + x) << 2;
      if (png.data[i + 3] < 128) continue;
      r += png.data[i]; g += png.data[i + 1]; b += png.data[i + 2]; n++;
    }
    if (!n) { cells.push({ r: 0, g: 0, b: 0, l: 0 }); continue; }
    r /= n; g /= n; b /= n;
    cells.push({ r, g, b, l: 0.2126 * r + 0.7152 * g + 0.0722 * b });
  }
  return cells;
}

const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

export type ImageSimilarity = { meanDeltaE: number; colourSimilarity: number; structureSimilarity: number; overall: number; grid: string };

/** One overall image-similarity number (0-1) between two images, with its parts. */
export function imageSimilarity(a: PNG, b: PNG, grid = 32): ImageSimilarity {
  const ga = gridOf(a, grid, grid), gb = gridOf(b, grid, grid);
  let sumDE = 0;
  for (let i = 0; i < ga.length; i++) sumDE += dE(toHex(ga[i].r, ga[i].g, ga[i].b), toHex(gb[i].r, gb[i].g, gb[i].b));
  const meanDeltaE = sumDE / ga.length;
  const colourSimilarity = Math.max(0, 1 - meanDeltaE / 100);
  // Pearson correlation of the luma grids, mapped to 0..1
  const ma = ga.reduce((s, c) => s + c.l, 0) / ga.length;
  const mb = gb.reduce((s, c) => s + c.l, 0) / gb.length;
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < ga.length; i++) { const da = ga[i].l - ma, db = gb[i].l - mb; cov += da * db; va += da * da; vb += db * db; }
  const corr = va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : (va === 0 && vb === 0 ? 1 : 0);
  const structureSimilarity = (Math.max(-1, Math.min(1, corr)) + 1) / 2;
  return {
    meanDeltaE: r2(meanDeltaE),
    colourSimilarity: r3(colourSimilarity),
    structureSimilarity: r3(structureSimilarity),
    overall: r3((colourSimilarity + structureSimilarity) / 2),
    grid: `${grid}x${grid}`,
  };
}

export type TokenDifference = { source: number; rendered: number; diff: number };

/** Mean of the nearest-match absolute difference between two value lists. */
function nearestMean(a: number[], b: number[]): { meanDiff: number | null; pairs: TokenDifference[] } {
  if (!a.length || !b.length) return { meanDiff: null, pairs: [] };
  const pairs: TokenDifference[] = [];
  for (const x of a) {
    const nearest = b.reduce((best, y) => (Math.abs(y - x) < Math.abs(best - x) ? y : best), b[0]);
    pairs.push({ source: x, rendered: nearest, diff: r2(Math.abs(nearest - x)) });
  }
  return { meanDiff: r2(pairs.reduce((s, p) => s + p.diff, 0) / pairs.length), pairs };
}

const pxNums = (values: { value: string }[] | undefined) => (values ?? []).map((v) => parseFloat(v.value)).filter((n) => Number.isFinite(n));

export type Closeness = {
  /** Colour difference between the source's and the rendered screen's measured palettes. */
  colour: { meanDeltaE: number | null; dominantDeltaE: number | null; matched: { source: string; rendered: string; deltaE: number }[] };
  radius: { meanDiffPx: number | null; source: number[]; rendered: number[]; pairs: TokenDifference[] };
  spacing: { meanDiffPx: number | null; source: number[]; rendered: number[]; pairs: TokenDifference[] };
  typeSize: { meanDiffPx: number | null; source: number[]; rendered: number[]; pairs: TokenDifference[]; basis: string };
};

/** Per-token differences between the source extraction and the rendered screen's own extraction. */
export function tokenCloseness(source: ImageExtraction, rendered: ImageExtraction, opts: { sourceTypeTokens?: number[] } = {}): Closeness {
  const sp = (source.colors.palette ?? []).map((c) => c.normalized);
  const rp = (rendered.colors.palette ?? []).map((c) => c.normalized);
  const matched = sp.slice(0, 4).map((s) => {
    let best = rp[0] ?? s, bestD = Infinity;
    for (const r of rp) { const d = dE(s, r); if (d < bestD) { bestD = d; best = r; } }
    return { source: s, rendered: best, deltaE: r1(bestD) };
  });
  const colour = {
    meanDeltaE: matched.length ? r1(matched.reduce((a, m) => a + m.deltaE, 0) / matched.length) : null,
    dominantDeltaE: sp.length && rp.length ? r1(dE(sp[0], rp[0])) : null,
    matched,
  };
  const sr = pxNums(source.borderRadius?.values), rr = pxNums(rendered.borderRadius?.values);
  const radius = (() => { const n = nearestMean(sr, rr); return { meanDiffPx: n.meanDiff, source: sr, rendered: rr, pairs: n.pairs }; })();
  const sg = (source.gaps ?? []).map((g) => g.px), rg = (rendered.gaps ?? []).map((g) => g.px);
  const spacing = (() => { const n = nearestMean(sg, rg); return { meanDiffPx: n.meanDiff, source: sg, rendered: rg, pairs: n.pairs }; })();
  // Type sizes: the source image's measured bands when it has glyph-like text;
  // when the image abstains (a skeleton mockup of solid bars), the source's
  // type-scale token values are the comparison, and the basis says so.
  const stBands = (source.typography.pixel?.sizes ?? []).map((s) => s.fontSizePx);
  const rt = (rendered.typography.pixel?.sizes ?? []).map((s) => s.fontSizePx);
  const st = stBands.length ? stBands : (opts.sourceTypeTokens ?? []);
  const basis = stBands.length ? "measured text bands on the source image" : st.length ? "type-scale tokens (the source image's text bands abstain)" : "none";
  const typeSize = (() => { const n = nearestMean(st, rt); return { meanDiffPx: n.meanDiff, source: st, rendered: rt, pairs: n.pairs, basis }; })();
  return { colour, radius, spacing, typeSize };
}
