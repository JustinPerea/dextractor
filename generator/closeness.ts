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
import { clampChroma, formatHex, oklch } from "culori";
import { colorValue } from "./normalize.ts";
import { fontRatio, spaceRatio, tokenIndex } from "./rebuild.ts";
import { flattenTokens, type TokenDoc } from "./contract/tokens.ts";

const de = differenceCiede2000();

function dE(a: string, b: string): number {
  try { return de(parse(a)!, parse(b)!); } catch { return 0; }
}
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Average colour, luma and edge strength of each cell of a cols x rows grid over the image. */
function gridOf(png: PNG, cols = 32, rows = 32): { r: number; g: number; b: number; l: number; e: number }[] {
  const luma = new Float32Array(png.width * png.height);
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const i = (png.width * y + x) << 2;
    luma[y * png.width + x] = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
  }
  const cells: { r: number; g: number; b: number; l: number; e: number }[] = [];
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
    const x0 = Math.floor((gx * png.width) / cols), x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * png.width) / cols));
    const y0 = Math.floor((gy * png.height) / rows), y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * png.height) / rows));
    let r = 0, g = 0, b = 0, n = 0, edge = 0;
    for (let y = y0; y < Math.min(y1, png.height); y++) for (let x = x0; x < Math.min(x1, png.width); x++) {
      const i = (png.width * y + x) << 2;
      if (png.data[i + 3] < 128) continue;
      r += png.data[i]; g += png.data[i + 1]; b += png.data[i + 2]; n++;
      // gradient magnitude (luma), averaged over the cell
      const l0 = luma[y * png.width + x];
      const dx = x + 1 < png.width ? Math.abs(luma[y * png.width + x + 1] - l0) : 0;
      const dy = y + 1 < png.height ? Math.abs(luma[(y + 1) * png.width + x] - l0) : 0;
      edge += dx + dy;
    }
    if (!n) { cells.push({ r: 0, g: 0, b: 0, l: 0, e: 0 }); continue; }
    r /= n; g /= n; b /= n;
    cells.push({ r, g, b, l: 0.2126 * r + 0.7152 * g + 0.0722 * b, e: edge / n });
  }
  return cells;
}

const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

export type ImageSimilarity = { meanDeltaE: number; colourSimilarity: number; structureSimilarity: number; edgeSimilarity: number; overall: number; grid: string; weightedRegions?: number };

type RegionRect = { x: number; y: number; w: number; h: number };

/**
 * One overall image-similarity number (0-1) between two images, with its parts:
 * colour (1 - mean deltaE/100), luma structure (correlation) and edges (1 -
 * mean edge-strength difference), on a grid. When regions are given, grid
 * cells are weighted towards the component regions (1 + 3 x coverage), so a
 * blank background cannot carry a wrong token set: the components have to be
 * right.
 */
export function imageSimilarity(a: PNG, b: PNG, opts: number | { grid?: number; regions?: RegionRect[] } = 32): ImageSimilarity {
  const grid = typeof opts === "number" ? opts : opts.grid ?? 32;
  const regions = typeof opts === "object" ? opts.regions : undefined;
  const ga = gridOf(a, grid, grid), gb = gridOf(b, grid, grid);
  // per-cell weight: 1 outside the component regions, up to 4 inside them
  const weights = ga.map((_, i) => {
    if (!regions || !regions.length) return 1;
    const gx = i % grid, gy = Math.floor(i / grid);
    const x0 = (gx * a.width) / grid, x1 = ((gx + 1) * a.width) / grid;
    const y0 = (gy * a.height) / grid, y1 = ((gy + 1) * a.height) / grid;
    // sample the cell against the region rectangles (expanded 4 px)
    let inside = 0, n = 0;
    for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
      const px = x0 + ((sx + 0.5) / 4) * (x1 - x0), py = y0 + ((sy + 0.5) / 4) * (y1 - y0);
      n++;
      if (regions.some((r) => px >= r.x - 4 && px <= r.x + r.w + 4 && py >= r.y - 4 && py <= r.y + r.h + 4)) inside++;
    }
    return 1 + 3 * (inside / n);
  });
  const W = weights.reduce((s, w) => s + w, 0);
  const wmean = (f: (i: number) => number) => ga.reduce((s, _, i) => s + weights[i] * f(i), 0) / W;
  let sumDE = 0;
  for (let i = 0; i < ga.length; i++) sumDE += weights[i] * dE(toHex(ga[i].r, ga[i].g, ga[i].b), toHex(gb[i].r, gb[i].g, gb[i].b));
  const meanDeltaE = sumDE / W;
  // steeper than 1 - deltaE/100: a mean deltaE of 50 is already a wrong palette
  const colourSimilarity = Math.max(0, 1 - meanDeltaE / 50);
  // weighted Pearson correlation of the luma grids, mapped to 0..1
  const ma = wmean((i) => ga[i].l), mb = wmean((i) => gb[i].l);
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < ga.length; i++) { const da = ga[i].l - ma, db = gb[i].l - mb; cov += weights[i] * da * db; va += weights[i] * da * da; vb += weights[i] * db * db; }
  // Structure: weighted luma correlation. A blank image (no luma variance)
  // against a detailed one has no structure to match -> 0, not 0.5.
  const vaS = va > 1e-6, vbS = vb > 1e-6;
  const corr = vaS && vbS ? cov / Math.sqrt(va * vb) : 1;
  const structureSimilarity = (!vaS && !vbS) ? 1 : (!vaS || !vbS) ? 0 : (Math.max(-1, Math.min(1, corr)) + 1) / 2;
  // Edges: overlap of the edge-strength maps (1 - weighted L1 / weighted max);
  // cells with no edges in either image do not count, so a blank page against a
  // detailed one has no edge overlap at all.
  let edgeNum = 0, edgeDen = 0;
  for (let i = 0; i < ga.length; i++) {
    const ea = ga[i].e, eb = gb[i].e;
    if (ea === 0 && eb === 0) continue;
    edgeNum += weights[i] * Math.abs(ea - eb);
    edgeDen += weights[i] * Math.max(ea, eb);
  }
  const edgeSimilarity = edgeDen > 0 ? Math.max(0, 1 - edgeNum / edgeDen) : 1;
  const overall = (colourSimilarity + structureSimilarity + edgeSimilarity) / 3;
  return {
    meanDeltaE: r2(meanDeltaE),
    colourSimilarity: r3(colourSimilarity),
    structureSimilarity: r3(structureSimilarity),
    edgeSimilarity: r3(edgeSimilarity),
    overall: r3(overall),
    grid: `${grid}x${grid}`,
    ...(regions && regions.length ? { weightedRegions: regions.length } : {}),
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


// ---- token agreement and sensitivity perturbations (round 59) --------------

export type TokenAgreement = { colour: number; radius: number; typeSize: number; spacing: number; overall: number; detail: { colourDeltaE: number | null; radiusDiffPx: number | null; typeRelative: number | null; spacingRelative: number | null } };

const r3a = (n: number) => Math.round(n * 1000) / 1000;

/**
 * How well tokens.json agrees with what the image measured: colours against
 * the measured palette, radii against the measured radii, the type scale
 * against the measured text bands (inferred sizes, or band heights on a
 * skeleton image), and the spacing scale against the measured gaps. 1 = the
 * tokens are exactly the measured values (or their defaults reproduce the
 * measured geometry); 0 = clearly wrong.
 */
export function tokenAgreement(source: ImageExtraction, tokens: TokenDoc): TokenAgreement {
  const idx = tokenIndex(tokens);
  // colour: top measured palette colours vs the nearest token colour
  const palette = (source.colors.palette ?? []).slice(0, 4).map((c) => c.normalized);
  let colourDeltaE: number | null = null;
  if (palette.length && idx.colors.length) {
    let sum = 0;
    for (const hex of palette) {
      let best = Infinity;
      for (const c of idx.colors) { const d = dE(hex, c.hex); if (d < best) best = d; }
      sum += best;
    }
    colourDeltaE = sum / palette.length;
  }
  const colour = colourDeltaE === null ? 1 : Math.max(0, 1 - colourDeltaE / 12);
  // radius: measured radii vs the nearest radius token
  const radii = (source.borderRadius?.values ?? []).map((v) => parseFloat(v.value)).filter((n) => Number.isFinite(n));
  let radiusDiffPx: number | null = null;
  if (radii.length && idx.radii.length) {
    let sum = 0;
    for (const px of radii) {
      let best = Infinity;
      for (const r of idx.radii) { const d = Math.abs(r.px - px); if (d < best) best = d; }
      sum += best;
    }
    radiusDiffPx = sum / radii.length;
  }
  const radius = radiusDiffPx === null ? 1 : Math.max(0, 1 - radiusDiffPx / 8);
  // type scale: inferred sizes vs the nearest font-size token; on a skeleton
  // image (bands abstain) the token scale's ratio to its defaults must be 1
  const sizes = (source.typography.pixel?.sizes ?? []).map((s) => s.fontSizePx);
  const bands = (source.typography.pixel?.bands ?? []).filter((b) => b.textLike || b.height >= 5).map((b) => b.height);
  let typeRelative: number | null = null;
  let typeSize = 1;
  if (sizes.length && Object.keys(idx.fontSizes).length) {
    let sum = 0;
    for (const px of sizes) {
      let best = Infinity;
      for (const v of Object.values(idx.fontSizes)) { const d = Math.abs(v - px); if (d < best) best = d; }
      sum += best;
    }
    const meanDiff = sum / sizes.length;
    typeSize = Math.max(0, 1 - meanDiff / 8);
  } else if (bands.length) {
    const meanH = bands.reduce((a, b) => a + b, 0) / bands.length || 1;
    const rel = bands.reduce((a, h) => a + Math.abs(h * fontRatio(idx, h) - h), 0) / bands.length / meanH;
    typeRelative = rel;
    typeSize = Math.max(0, 1 - rel / 0.25);
  }
  // spacing: measured gaps scaled by the nearest spacing token's ratio to its default
  const gaps = (source.gaps ?? []).map((g) => g.px).filter((n) => n > 0);
  let spacingRelative: number | null = null;
  let spacing = 1;
  if (gaps.length) {
    const meanG = gaps.reduce((a, b) => a + b, 0) / gaps.length || 1;
    const rel = gaps.reduce((a, g) => a + Math.abs(g * spaceRatio(idx, g) - g), 0) / gaps.length / meanG;
    spacingRelative = rel;
    spacing = Math.max(0, 1 - rel / 0.25);
  }
  return {
    colour: r3a(colour), radius: r3a(radius), typeSize: r3a(typeSize), spacing: r3a(spacing),
    overall: r3a((colour + radius + typeSize + spacing) / 4),
    detail: { colourDeltaE: colourDeltaE === null ? null : r1(colourDeltaE), radiusDiffPx: radiusDiffPx === null ? null : r1(radiusDiffPx), typeRelative: typeRelative === null ? null : r3a(typeRelative), spacingRelative: spacingRelative === null ? null : r3a(spacingRelative) },
  };
}

type AnyToken = { $type: string; $value: any };
function eachDirectToken(doc: TokenDoc, fn: (path: string, t: AnyToken) => void) {
  for (const [path, t] of flattenTokens(doc)) fn(path, t as AnyToken);
}

/** Shift every colour token's palette: hue +120 degrees, a chroma floor (so neutrals tint too) and lightness +0.12. */
export function paletteShifted(doc: TokenDoc): TokenDoc {
  const next = structuredClone(doc) as TokenDoc;
  eachDirectToken(next, (_path, t) => {
    if (t.$type !== "color" || typeof t.$value !== "object" || typeof t.$value?.hex !== "string") return;
    const c = oklch(t.$value.hex) as { l?: number; c?: number; h?: number } | undefined;
    if (!c || c.l === undefined || c.c === undefined) return;
    const h = ((Number(c.h) || 0) + 120) % 360;
    const l = Math.max(0, Math.min(0.95, c.l + 0.12));
    const chroma = Math.max(c.c, 0.08);
    const hex = formatHex(clampChroma({ mode: "oklch", l, c: chroma, h }, "rgb"));
    if (hex) t.$value = colorValue(hex.toLowerCase());
  });
  return next;
}
/** Set every radius token to 0. */
export function radiiZeroed(doc: TokenDoc): TokenDoc {
  const next = structuredClone(doc) as TokenDoc;
  eachDirectToken(next, (path, t) => { if (t.$type === "dimension" && /(^|\.)radius/.test(path) && t.$value?.unit === "px") t.$value = { value: 0, unit: "px" }; });
  return next;
}
/** Shift the type scale up by two steps: xs<-16, sm<-18, md<-20, lg<-24, xl<-30, 2xl<-36. */
export function typeScaleOffByTwo(doc: TokenDoc): TokenDoc {
  const next = structuredClone(doc) as TokenDoc;
  const shifted: Record<string, number> = { xs: 16, sm: 18, md: 20, lg: 24, xl: 30, "2xl": 36 };
  eachDirectToken(next, (path, t) => {
    const m = /^ref\.font\.size\.(.+)$/.exec(path);
    if (m && t.$type === "dimension" && t.$value?.unit === "px" && shifted[m[1]] !== undefined) t.$value = { value: shifted[m[1]], unit: "px" };
  });
  return next;
}
/** Double every spacing token. */
export function spacingDoubled(doc: TokenDoc): TokenDoc {
  const next = structuredClone(doc) as TokenDoc;
  eachDirectToken(next, (path, t) => { if (/^ref\.space\./.test(path) && t.$type === "dimension" && t.$value?.unit === "px") t.$value = { value: t.$value.value * 2, unit: "px" }; });
  return next;
}
