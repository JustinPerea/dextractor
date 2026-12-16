// Closeness score: per-token differences and one overall image-similarity number.

import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { imageSimilarity, paletteShifted, radiiZeroed, spacingDoubled, tokenAgreement, tokenCloseness, typeScaleOffByTwo } from "../generator/closeness.ts";
import { extractImage } from "../generator/image.ts";

const example = JSON.parse(readFileSync(fileURLToPath(new URL("../spec/examples/tokens.example.json", import.meta.url)), "utf8"));
const mockup = fileURLToPath(new URL("../spec/fixtures/design-mockup/mockup.png", import.meta.url));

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

test("a blank page scores low: no structure and no edge overlap against a detailed image", () => {
  const W = 64, H = 48;
  const detail = new PNG({ width: W, height: H });
  const blank = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (W * y + x) << 2;
    const on = x >= 16 && x < 48 && y >= 12 && y < 36;
    detail.data[i] = on ? 40 : 230; detail.data[i + 1] = on ? 90 : 232; detail.data[i + 2] = on ? 200 : 235; detail.data[i + 3] = 255;
    blank.data[i] = 255; blank.data[i + 1] = 255; blank.data[i + 2] = 255; blank.data[i + 3] = 255;
  }
  const same = imageSimilarity(detail, detail, { regions: [{ x: 16, y: 12, w: 32, h: 24 }] });
  assert.equal(same.overall, 1);
  assert.equal(same.edgeSimilarity, 1);
  const b = imageSimilarity(detail, blank, { regions: [{ x: 16, y: 12, w: 32, h: 24 }] });
  assert.equal(b.structureSimilarity, 0);
  assert.equal(b.edgeSimilarity, 0);
  assert.ok(b.overall < 0.5, `blank overall ${b.overall}`);
});

test("region weighting makes a wrong patch inside a component count for more", () => {
  const W = 64, H = 64;
  const a = new PNG({ width: W, height: H });
  const inside = new PNG({ width: W, height: H });
  const outside = new PNG({ width: W, height: H });
  for (let i = 0; i < W * H; i++) { a.data[i * 4] = 240; a.data[i * 4 + 1] = 240; a.data[i * 4 + 2] = 240; a.data[i * 4 + 3] = 255; }
  inside.data.set(a.data); outside.data.set(a.data);
  const paint = (png: PNG, x0: number, y0: number) => { for (let y = y0; y < y0 + 8; y++) for (let x = x0; x < x0 + 8; x++) { const i = (W * y + x) << 2; png.data[i] = 20; png.data[i + 1] = 40; png.data[i + 2] = 200; } };
  paint(inside, 10, 10);   // inside the region below
  paint(outside, 50, 50);  // outside it
  const regions = [{ x: 4, y: 4, w: 32, h: 32 }];
  const di = imageSimilarity(a, inside, { regions });
  const do_ = imageSimilarity(a, outside, { regions });
  assert.ok(di.meanDeltaE > do_.meanDeltaE, `inside ΔE ${di.meanDeltaE} should exceed outside ΔE ${do_.meanDeltaE}`);
  assert.ok(di.overall < do_.overall, `inside ${di.overall} should score lower than outside ${do_.overall}`);
});

test("token agreement drops for wrong palette, zeroed radii, shifted type scale and doubled spacing", () => {
  const ex = extractImage(mockup);
  const base = tokenAgreement(ex, example);
  assert.ok(base.overall > 0.7, `baseline agreement ${base.overall}`);
  assert.ok(tokenAgreement(ex, paletteShifted(example)).colour < base.colour - 0.2);
  assert.equal(tokenAgreement(ex, radiiZeroed(example)).radius, 0);
  assert.ok(tokenAgreement(ex, typeScaleOffByTwo(example)).typeSize < base.typeSize - 0.5);
  assert.equal(tokenAgreement(ex, spacingDoubled(example)).spacing, 0);
});
