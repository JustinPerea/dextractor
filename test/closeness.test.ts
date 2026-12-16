// Closeness score: per-token differences and one overall image-similarity number.

import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { imageSimilarity, tokenCloseness } from "../generator/closeness.ts";

function solid(w: number, h: number, r: number, g: number, b: number): PNG {
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) { png.data[i * 4] = r; png.data[i * 4 + 1] = g; png.data[i * 4 + 2] = b; png.data[i * 4 + 3] = 255; }
  return png;
}

test("an image is identical to itself: similarity 1 and deltaE 0", () => {
  const a = solid(64, 48, 32, 64, 128);
  const s = imageSimilarity(a, a);
  assert.equal(s.meanDeltaE, 0);
  assert.equal(s.colourSimilarity, 1);
  assert.equal(s.structureSimilarity, 1);
  assert.equal(s.overall, 1);
});

test("black against white scores low colour similarity with a real deltaE", () => {
  const s = imageSimilarity(solid(32, 32, 0, 0, 0), solid(32, 32, 255, 255, 255));
  assert.ok(s.meanDeltaE > 50, `mean deltaE ${s.meanDeltaE}`);
  assert.ok(s.colourSimilarity < 0.5, `colour similarity ${s.colourSimilarity}`);
  assert.ok(s.overall < 0.8, `overall ${s.overall}`);
});

test("per-token differences use nearest matches for radius, spacing, type size and colour", () => {
  const mk = (palette: string[], radii: number[], gaps: number[], sizes: number[]) => ({
    colors: { palette: palette.map((normalized, i) => ({ normalized, count: 100 - i })), occurrences: [] },
    typography: { styles: [], pixel: { bands: [], sizes: sizes.map((fontSizePx) => ({ bandHeightPx: Math.round(fontSizePx * 0.72), fontSizePx, weight: null, lineHeightPx: null, lineHeightRatio: null, count: 1 })), lineHeight: null, weights: [], method: "test" } },
    spacing: { commonValues: [] },
    borderRadius: { values: radii.map((value) => ({ value: `${value}px`, count: 1 })) },
    components: {},
    gaps: gaps.map((px) => ({ px, count: 1 })),
    meta: { width: 10, height: 10, sampled: 1, clusters: 1, dominant: palette[0], abstained: [] },
  }) as any;
  const source = mk(["#ffffff", "#2456d6"], [8, 12, 16], [28, 40], [16, 24]);
  const rendered = mk(["#ffffff", "#3050d0"], [4], [15], [14, 24]);
  const c = tokenCloseness(source, rendered);
  assert.equal(c.colour.dominantDeltaE, 0);
  assert.ok((c.colour.meanDeltaE ?? 0) > 0);
  assert.equal(c.radius.meanDiffPx, 8); // nearest rendered radius (4) is 4 from 8 and 8 from 12 and 12 from 16 -> mean (4+8+12)/3 = 8
  assert.equal(c.spacing.meanDiffPx, 19); // (13 + 25) / 2
  assert.equal(c.typeSize.meanDiffPx, 1); // 16 -> 14 is 2, 24 -> 24 is 0
  assert.match(c.typeSize.basis, /measured text bands/);
});

test("when the source image's text bands abstain, the type-scale tokens are the comparison", () => {
  const mk = (palette: string[], sizes: number[]) => ({
    colors: { palette: palette.map((normalized) => ({ normalized, count: 1 })), occurrences: [] },
    typography: { styles: [], pixel: { bands: [], sizes: sizes.map((fontSizePx) => ({ bandHeightPx: 10, fontSizePx, weight: null, lineHeightPx: null, lineHeightRatio: null, count: 1 })), lineHeight: null, weights: [], method: "test" } },
    spacing: { commonValues: [] },
    borderRadius: { values: [] },
    components: {},
    gaps: [],
    meta: { width: 10, height: 10, sampled: 1, clusters: 1, dominant: palette[0], abstained: [] },
  }) as any;
  const c = tokenCloseness(mk(["#ffffff"], []), mk(["#ffffff"], [16, 24]), { sourceTypeTokens: [12, 16, 20] });
  assert.deepEqual(c.typeSize.source, [12, 16, 20]);
  assert.equal(c.typeSize.meanDiffPx, 2.67); // 12 -> 16 is 4, 16 -> 16 is 0, 20 -> 24 is 4
  assert.match(c.typeSize.basis, /type-scale tokens/);
});
