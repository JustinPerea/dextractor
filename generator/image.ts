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
  components: Record<string, unknown>;
  meta: { width: number; height: number; sampled: number; clusters: number; dominant: string | null; abstained: string[] };
};

const toLab = (hex: string) => parse(hex)!;
const deltaE = differenceCiede2000();

/** Read any image as RGBA pixels: PNG directly, anything else via ffmpeg. */
function readImage(path: string): PNG {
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
  const buckets = new Map<string, number>();
  let sampled = 0;
  for (let y = 0; y < png.height; y += step) {
    for (let x = 0; x < png.width; x += step) {
      const i = (png.width * y + x) << 2;
      if (png.data[i + 3] < 128) continue;
      sampled++;
      // 5 bits per channel is enough to merge anti-aliasing and JPEG noise later.
      const key = ((png.data[i] >> 3) << 10) | ((png.data[i + 1] >> 3) << 5) | (png.data[i + 2] >> 3);
      buckets.set(String(key), (buckets.get(String(key)) ?? 0) + 1);
    }
  }
  const coarse = [...buckets.entries()]
    .map(([k, count]) => {
      const n = Number(k);
      const r = ((n >> 10) & 31) << 3;
      const g = ((n >> 5) & 31) << 3;
      const b = (n & 31) << 3;
      const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
      return { hex, count };
    })
    .sort((a, b) => b.count - a.count);

  // Greedy merge: a bucket joins the first cluster within the threshold, else starts one.
  const clusters: { hex: string; count: number; lab: ReturnType<typeof toLab> }[] = [];
  for (const c of coarse) {
    const lab = toLab(c.hex);
    const near = clusters.find((cl) => deltaE(cl.lab, lab) < merge);
    if (near) near.count += c.count;
    else clusters.push({ hex: c.hex, count: c.count, lab });
  }
  return clusters
    .sort((a, b) => b.count - a.count)
    .slice(0, maxColors)
    .map((c) => ({ hex: c.hex, count: c.count }));
}

export function extractImage(path: string): ImageExtraction {
  const png = readImage(path);
  const clusters = clusterColors(png);
  const total = clusters.reduce((a, c) => a + c.count, 0) || 1;
  const palette = clusters.map((c) => ({ normalized: c.hex, count: c.count }));
  const occurrences = clusters.map((c) => ({ hex: c.hex, paints: "fill" as const, area: Math.round((c.count / total) * png.width * png.height) }));
  return {
    colors: { palette, occurrences },
    // Measure or abstain: pixels here cannot say what the type, spacing or radii
    // are, so the result carries none and the normalizer marks its defaults.
    typography: { styles: [] },
    spacing: { commonValues: [] },
    borderRadius: { values: [] },
    components: {},
    meta: {
      width: png.width,
      height: png.height,
      sampled: palette.reduce((a, c) => a + c.count, 0),
      clusters: clusters.length,
      dominant: palette[0]?.normalized ?? null,
      abstained: ["typography", "spacing", "borderRadius", "components"],
    },
  };
}
