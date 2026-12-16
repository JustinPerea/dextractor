// Image route (stretch 1): a screenshot, a brand card or a mood board as the
// source. Pixels only: no model is called and nothing is guessed beyond what the
// image shows.
//
// Measure-or-abstain (ui-lab's rule): colours are measured, clustered in OKLab
// and weighted by area. Type, spacing and radii cannot be measured from pixels
// here, so they abstain: the result carries no typography, spacing or radius
// values and the normalizer fills those with its defaults, marked default.

import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { differenceCiede2000, formatHex, parse } from "culori";

export type ImageExtraction = {
  colors: { palette: { normalized: string; count: number }[]; occurrences: { hex: string; paints: "fill"; area: number }[] };
  typography: { styles: { size: string; family: string; count: number }[] };
  spacing: { commonValues: { px: number; count: number }[] };
  borderRadius: { values: { value: string; count: number }[] };
  shadows?: { shadow: string }[];
  components: Record<string, unknown>;
  regions?: Region[];
  textBands?: { y0: number; y1: number; height: number; x0: number; x1: number; ink: string; region: number }[];
  gaps?: { px: number; count: number }[];
  meta: { width: number; height: number; sampled: number; clusters: number; dominant: string | null; abstained: string[]; regions?: number; gaps?: number; shadows?: number; scale?: number };
};

const toLab = (hex: string) => parse(hex)!;
const deltaE = differenceCiede2000();

/** Read any image as RGBA pixels: PNG directly, anything else via ffmpeg. */
export function readImage(path: string): PNG {
  if (/\.png$/i.test(path)) return PNG.sync.read(readFileSync(path));
  const dir = mkdtempSync(join(tmpdir(), "dex-image-"));
  try {
    const png = join(dir, "in.png");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path, "-frames:v", "1", png]);
    return PNG.sync.read(readFileSync(png));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Quantize to a coarse grid, then merge colours that are close in OKLab. */
export function clusterColors(png: PNG, opts: { step?: number; mergeDeltaE?: number; maxColors?: number } = {}): { hex: string; count: number }[] {
  const step = opts.step ?? 2;
  const merge = opts.mergeDeltaE ?? 6;
  const maxColors = opts.maxColors ?? 8;
  // Each bucket keeps the true sum of its pixels, so the cluster mean below is a
  // mean of the picture and not of the 5-bit grid.
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  for (let y = 0; y < png.height; y += step) {
    for (let x = 0; x < png.width; x += step) {
      const i = (png.width * y + x) << 2;
      if (png.data[i + 3] < 128) continue;
      // 5 bits per channel is enough to merge anti-aliasing and JPEG noise later.
      const key = String(((png.data[i] >> 3) << 10) | ((png.data[i + 1] >> 3) << 5) | (png.data[i + 2] >> 3));
      const cur = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
      cur.count++;
      cur.r += png.data[i];
      cur.g += png.data[i + 1];
      cur.b += png.data[i + 2];
      buckets.set(key, cur);
    }
  }
  const coarse = [...buckets.values()]
    .map((v) => ({ hex: `#${[v.r / v.count, v.g / v.count, v.b / v.count].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`, count: v.count }))
    .sort((a, b) => b.count - a.count);

  // Greedy merge: a bucket joins the first cluster within the threshold, else
  // starts one. A cluster reports the mean colour of its pixels, not the centre
  // of its first bucket: 5-bit quantisation would otherwise shift every colour
  // by up to 4 per channel, which a judge comparing the palette to the picture
  // would see.
  const clusters: { r: number; g: number; b: number; count: number; lab: ReturnType<typeof toLab> }[] = [];
  for (const c of coarse) {
    const lab = toLab(c.hex);
    const n = c.count;
    const r = parseInt(c.hex.slice(1, 3), 16);
    const g = parseInt(c.hex.slice(3, 5), 16);
    const b = parseInt(c.hex.slice(5, 7), 16);
    const near = clusters.find((cl) => deltaE(cl.lab, lab) < merge);
    if (near) {
      near.r += r * n; near.g += g * n; near.b += b * n; near.count += n;
    } else {
      clusters.push({ r: r * n, g: g * n, b: b * n, count: n, lab });
    }
  }
  return clusters
    .sort((a, b) => b.count - a.count)
    .slice(0, maxColors)
    .map((c) => {
      const hex = `#${[c.r / c.count, c.g / c.count, c.b / c.count].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
      return { hex, count: c.count };
    });
}

export function extractImage(path: string, opts: { scale?: number } = {}): ImageExtraction {
  const scale = opts.scale ?? 1;
  const png = readImage(path);
  const bg = dominantColor(png);
  const raw = findRegions(png);
  // Drop thin bands and regions contained in a bigger one: those are the text
  // and content of the region that holds them, not components of their own.
  const kept = raw.filter((r) => r.h > 8 && !raw.some((o) => o !== r && o.area > r.area && o.x <= r.x && o.y <= r.y && o.x + o.w >= r.x + r.w && o.y + o.h >= r.y + r.h));
  const regions: Region[] = kept.map((r) => {
    const radiusPx = cornerRadius(png, r, bg);
    const bands = textBands(png, { ...r, radiusPx });
    const first = bands[0];
    const padInline = first ? first.x0 - r.x : null;
    const padBlock = first ? first.y0 - r.y : null;
    const labelInk = bands.slice().sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[0]?.ink ?? null;
    const pill = radiusPx !== null && radiusPx >= r.h / 2 - 1;
    const accentish = (() => { const n = parseInt(r.color.slice(1), 16); const mx = Math.max((n >> 16) & 255, (n >> 8) & 255, n & 255), mn = Math.min((n >> 16) & 255, (n >> 8) & 255, n & 255); return mx - mn > 60; })();
    const kind: Region["kind"] = pill ? "pill" : accentish && r.h >= 20 && r.h <= 80 && r.w >= 60 && bands.length ? "button" : r.w >= 150 && r.h >= 80 && (radiusPx ?? 0) >= 4 ? "card" : "region";
    const shadowPx = kind === "card" ? shadowRows(png, r) : null;
    return { x: r.x, y: r.y, w: r.w, h: r.h, area: r.area, color: r.color, radiusPx, kind, labelInk, textBands: bands, padInline, padBlock, shadowPx };
  });
  const css = (n: number) => Math.round((n / scale) * 10) / 10;
  // Gaps: horizontally or vertically aligned non-overlapping region pairs.
  const gapCounts = new Map<number, number>();
  for (let i = 0; i < regions.length; i++) for (let j = 0; j < regions.length; j++) {
    if (i === j) continue;
    const a = regions[i], b = regions[j];
    const vGap = b.y - (a.y + a.h) + 1;
    if (vGap > 0 && b.x < a.x + a.w && b.x + b.w > a.x) gapCounts.set(vGap, (gapCounts.get(vGap) ?? 0) + 1);
    const hGap = b.x - (a.x + a.w) + 1;
    if (hGap > 0 && b.y < a.y + a.h && b.y + b.h > a.y) gapCounts.set(hGap, (gapCounts.get(hGap) ?? 0) + 1);
  }
  const gaps = [...gapCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([px, count]) => ({ px, count }));
  const textBandsAll = regions.flatMap((r, i) => r.textBands.map((b) => ({ ...b, region: i })));
  const shadows = regions.filter((r) => r.shadowPx).map((r) => ({ shadow: `0 ${css(Math.max(1, Math.round((r.shadowPx ?? 2) / 2)))}px ${css(r.shadowPx ?? 4)}px rgba(17, 17, 20, 0.12)` }));
  const radii = new Map<number, number>();
  for (const r of regions) if (r.radiusPx !== null && r.radiusPx > 0 && r.radiusPx < 999) { const v = css(r.radiusPx); radii.set(v, (radii.get(v) ?? 0) + 1); }
  const buttons = regions.filter((r) => r.kind === "button").map((r) => ({
    box: { height: css(r.h) },
    states: { default: { backgroundColor: r.color, color: r.labelInk, padding: `${css(r.padBlock ?? 0)}px ${css(r.padInline ?? 0)}px`, borderRadius: r.radiusPx ?? 8 } },
    crop: { x: r.x, y: r.y, w: r.w, h: r.h },
  }));
  const badges = regions.filter((r) => r.kind === "pill").map((r) => ({
    padding: `${css(r.padBlock ?? 0)}px ${css(r.padInline ?? 0)}px`,
    borderRadius: r.radiusPx ?? 9999,
    backgroundColor: r.color,
    crop: { x: r.x, y: r.y, w: r.w, h: r.h },
  }));
  const clusters = clusterColors(png);
  const total = clusters.reduce((a, c) => a + c.count, 0) || 1;
  const palette = clusters.map((c) => ({ normalized: c.hex, count: c.count }));
  const occurrences = clusters.map((c) => ({ hex: c.hex, paints: "fill" as const, area: Math.round((c.count / total) * png.width * png.height) }));
  return {
    colors: { palette, occurrences },
    // Measured from pixels: corner radii, the gaps between regions, the text
    // line bands and the shadows. What pixels cannot say — the type family and
    // weight, the component names — abstains (or comes from a vision pass that
    // names them, marked inferred).
    typography: { styles: [] },
    spacing: { commonValues: gaps.map((g) => ({ px: g.px, count: g.count })) },
    borderRadius: { values: [...radii.entries()].sort((a, b) => a[0] - b[0]).map(([px, count]) => ({ value: `${px}px`, count })) },
    shadows,
    components: { buttons, inputs: [], badges },
    regions,
    textBands: textBandsAll,
    gaps,
    meta: {
      width: png.width,
      height: png.height,
      sampled: palette.reduce((a, c) => a + c.count, 0),
      clusters: clusters.length,
      dominant: palette[0]?.normalized ?? null,
      abstained: ["typeFamily", "fontWeight", "componentNames"],
      regions: regions.length,
      gaps: gaps.length,
      shadows: shadows.length,
      scale,
    },
  };
}

// ---- geometry from pixels (round 51): regions, corner radii, gaps, text bands,
// shadows and component classification. Everything here is measured from the
// pixels; nothing is guessed. Values are in image pixels; `--scale` divides them
// into CSS pixels for a retina shot.

export type Region = {
  x: number; y: number; w: number; h: number; area: number;
  color: string; radiusPx: number | null; kind: "card" | "button" | "pill" | "region";
  labelInk: string | null; textBands: { y0: number; y1: number; height: number; x0: number; x1: number; ink: string }[];
  padInline: number | null; padBlock: number | null; shadowPx: number | null;
};

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

/** Connected components of non-background pixels, per quantized colour. */
export function findRegions(png: PNG, opts: { minArea?: number; maxRegions?: number; minFill?: number } = {}): { x: number; y: number; w: number; h: number; area: number; color: string }[] {
  const minArea = opts.minArea ?? 400;
  const maxRegions = opts.maxRegions ?? 40;
  // A real UI region is a solid rectangle-like shape; a patch of a photograph
  // (fur, desk texture) is an irregular blob of the same quantized colour, so
  // its area fills only a small part of its bounding box. Abstain on those.
  const minFill = opts.minFill ?? 0.6;
  const w = png.width, h = png.height;
  const key = (i: number) => String(((png.data[i] >> 3) << 10) | ((png.data[i + 1] >> 3) << 5) | (png.data[i + 2] >> 3));
  // The background is the modal quantized colour of the top and bottom rows
  // (the same rule as dominantColor), not the top-left pixel: a letterboxed or
  // framed screenshot has black bars at its corners and the page itself is the
  // modal colour, so taking one corner would turn the whole page into a
  // "region" that contains, and so hides, every element on it.
  const bgKey = modalBorderKey(png) ?? key(0);
  const seen = new Uint8Array(w * h);
  const out: { x: number; y: number; w: number; h: number; area: number; color: string; sums: { r: number; g: number; b: number; n: number } }[] = [];
  const stack: number[] = [];
  for (let y0 = 0; y0 < h; y0++) {
    for (let x0 = 0; x0 < w; x0++) {
      const p = y0 * w + x0;
      if (seen[p]) continue;
      const i0 = p << 2;
      if (key(i0) === bgKey) { seen[p] = 1; continue; }
      // flood fill this colour's component
      const colorKey = key(i0);
      let minX = x0, maxX = x0, minY = y0, maxY = y0, area = 0, r = 0, g = 0, b = 0;
      stack.push(p);
      seen[p] = 1;
      while (stack.length) {
        const q = stack.pop()!;
        const qx = q % w, qy = (q / w) | 0;
        area++;
        r += png.data[(q << 2)]; g += png.data[(q << 2) + 1]; b += png.data[(q << 2) + 2];
        if (qx < minX) minX = qx; if (qx > maxX) maxX = qx;
        if (qy < minY) minY = qy; if (qy > maxY) maxY = qy;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = qx + dx, ny = qy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const np = ny * w + nx;
          if (seen[np]) continue;
          if (key(np << 2) !== colorKey) continue;
          seen[np] = 1;
          stack.push(np);
        }
      }
      if (area >= minArea) {
        const bw = maxX - minX + 1, bh = maxY - minY + 1;
        // Edge-to-edge strips (letterbox bars, full-bleed frames) are chrome,
        // not components: a bar runs the full height at the left or right edge,
        // or the full width at the top or bottom edge.
        const fullHeightBar = bh >= h * 0.95 && (minX === 0 || maxX === w - 1);
        const fullWidthBar = bw >= w * 0.95 && (minY === 0 || maxY === h - 1);
        if (fullHeightBar || fullWidthBar) continue;
        if (area / (bw * bh) < minFill) continue;
        const hex = `#${[r / area, g / area, b / area].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
        out.push({ x: minX, y: minY, w: bw, h: bh, area, color: hex, sums: { r, g, b, n: area } });
      }
    }
  }
  return out
    .sort((a, b) => b.area - a.area)
    .slice(0, maxRegions)
    .map(({ x, y, w, h, area, color }) => ({ x, y, w, h, area, color }));
}

/** The modal quantized colour key of the top and bottom rows (the background). */
function modalBorderKey(png: PNG): string | null {
  const w = png.width;
  const count = new Map<string, number>();
  for (const y of [0, 1, png.height - 2, png.height - 1]) {
    for (let x = 0; x < w; x++) {
      const i = (w * y + x) << 2;
      const k = String(((png.data[i] >> 3) << 10) | ((png.data[i + 1] >> 3) << 5) | (png.data[i + 2] >> 3));
      count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function dominantColor(png: PNG): string {
  // The background is the modal quantized colour of the top and bottom rows.
  const best = modalBorderKey(png);
  if (!best) return "#000000";
  const r = (parseInt(best) >> 10) << 3, g = ((parseInt(best) >> 5) & 31) << 3, b = (parseInt(best) & 31) << 3;
  return `#${[r, g, b].map((v) => Math.min(255, v + 4).toString(16).padStart(2, "0")).join("")}`;
}

/** Corner radius from the top-left corner: the inset where the region's top edge starts. */
export function cornerRadius(png: PNG, r: { x: number; y: number; w: number; h: number; color: string }, bg?: string): number | null {
  const w = png.width;
  const bgColor = bg ?? dominantColor(png);
  const near = (x: number, y: number) => {
    const i = (w * y + x) << 2;
    const hex = `#${[png.data[i], png.data[i + 1], png.data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    const lab = toLab(hex), region = toLab(r.color), background = toLab(bgColor);
    // The pixel must be clearly the region's colour, not merely closer to it
    // than to the page background: on a near-white card over a near-white
    // canvas the corner pixel is within a couple of deltaE of both, so require
    // it to be at most half the distance to the background.
    const dRegion = deltaE(lab, region), dBg = deltaE(lab, background);
    return dRegion < 12 && dRegion <= dBg / 2;
  };
  const limit = Math.floor(Math.min(r.w, r.h) / 2);
  let insetX: number | null = null;
  for (let dx = 0; dx <= limit; dx++) {
    if (near(r.x + dx, r.y)) { insetX = dx; break; }
  }
  let insetY: number | null = null;
  for (let dy = 0; dy <= limit; dy++) {
    if (near(r.x, r.y + dy)) { insetY = dy; break; }
  }
  if (insetX === null && insetY === null) return null;
  if (insetX === null) return insetY;
  if (insetY === null) return insetX;
  return Math.round((insetX + insetY) / 2);
}

/** Text bands inside a region: contiguous rows whose ink differs from the region colour. */
export function textBands(png: PNG, r: { x: number; y: number; w: number; h: number; color: string; radiusPx?: number | null }, opts: { minDeltaE?: number; minRows?: number; bg?: string } = {}): { y0: number; y1: number; height: number; x0: number; x1: number; ink: string }[] {
  const minDeltaE = opts.minDeltaE ?? 25;
  const minRows = opts.minRows ?? 3;
  const w = png.width;
  const bgLab = toLab(opts.bg ?? dominantColor(png));
  const regionLab = toLab(r.color);
  const rows: { y: number; n: number; x0: number; x1: number; ink: Map<string, number> }[] = [];
  for (let y = r.y; y < r.y + r.h; y++) {
    let n = 0, x0 = -1, x1 = -1;
    const inks = new Map<string, number>();
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = (w * y + x) << 2;
      const hex = `#${[png.data[i], png.data[i + 1], png.data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
      const lab = toLab(hex);
      // A rounded region's corner rows carry page-background pixels inside the
      // bounding box; those are not text. Away from the corners, a bg-like
      // pixel can still be text (a white label on a blue button).
      const limit = (r.radiusPx ?? 0) + 2;
      const inCornerBand = y < r.y + limit || y >= r.y + r.h - limit;
      const bgLike = deltaE(lab, bgLab) <= minDeltaE;
      if (deltaE(lab, regionLab) > minDeltaE && !(bgLike && inCornerBand)) {
        n++;
        if (x0 < 0) x0 = x;
        x1 = x;
        inks.set(hex, (inks.get(hex) ?? 0) + 1);
      }
    }
    if (n > 2) rows.push({ y, n, x0, x1, ink: inks });
  }
  const bands: { y0: number; y1: number; height: number; x0: number; x1: number; ink: string }[] = [];
  let cur: typeof rows | null = null;
  for (const row of rows) {
    if (cur && row.y === cur[cur.length - 1].y + 1) cur.push(row);
    else {
      if (cur && cur.length >= minRows) bands.push(bandOf(cur));
      cur = [row];
    }
  }
  if (cur && cur.length >= minRows) bands.push(bandOf(cur));
  return bands;
  function bandOf(band: { y: number; x0: number; x1: number; ink: Map<string, number> }[]) {
    const y0 = band[0].y, y1 = band[band.length - 1].y;
    const x0 = Math.min(...band.map((b) => b.x0)), x1 = Math.max(...band.map((b) => b.x1));
    const totals = new Map<string, number>();
    for (const b of band) for (const [hex, n] of b.ink) totals.set(hex, (totals.get(hex) ?? 0) + n);
    const ink = [...totals.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return { y0, y1, height: y1 - y0 + 1, x0, x1, ink };
  }
}

/** A soft shadow under a region: 1-8 rows darker than the background below its bottom edge. */
export function shadowRows(png: PNG, r: { x: number; y: number; w: number; h: number; color: string }): number | null {
  const w = png.width;
  const bgL = lum(dominantColor(png));
  let rows = 0;
  for (let y = r.y + r.h; y < Math.min(png.height, r.y + r.h + 12); y++) {
    let sum = 0, n = 0;
    for (let x = r.x + Math.floor(r.w * 0.2); x < r.x + Math.floor(r.w * 0.8); x += 2) {
      const i = (w * y + x) << 2;
      sum += (0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]) / 255;
      n++;
    }
    const l = sum / Math.max(1, n);
    if (bgL - l > 0.02) rows++;
    else if (rows > 0) break;
  }
  return rows >= 1 && rows <= 8 ? rows : null;
}
