// Image route: colours come from the pixels, and everything a picture cannot
// tell you abstains instead of being guessed.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { clusterColors, extractImage, findRegions, cornerRadius, textBands, shadowRows, measureBackground, measureGlow, weightFromStroke } from "../generator/image.ts";
import { PNG as Png } from "pngjs";
import { readImage } from "../generator/image.ts";

const board = fileURLToPath(new URL("../spec/fixtures/mood-board/mood-board.png", import.meta.url));
const mockup = fileURLToPath(new URL("../spec/fixtures/design-mockup/mockup.png", import.meta.url));
const wikidata = fileURLToPath(new URL("../spec/fixtures/real-designs/wikidata-ui-mockup/mockup.png", import.meta.url));
const appDesign = fileURLToPath(new URL("../spec/fixtures/real-designs/app-design/app-design.jpg", import.meta.url));
const businessCard = fileURLToPath(new URL("../spec/fixtures/real-designs/business-card/business-card.jpg", import.meta.url));
const glass = fileURLToPath(new URL("../spec/fixtures/dark-designs/owned-glass/glass.png", import.meta.url));

test("the mood board's navy and orange are both in the measured palette", () => {
  const r = extractImage(board);
  const hexes = r.colors.palette.map((c) => c.normalized);
  const near = (target: string) => hexes.some((h) => {
    const a = parseInt(h.slice(1), 16), b = parseInt(target.slice(1), 16);
    const d = Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));
    return d < 40;
  });
  assert.ok(near("#1d3b6e"), `navy missing from ${hexes.join(", ")}`);
  assert.ok(near("#d94f30"), `orange missing from ${hexes.join(", ")}`);
});

test("the largest area wins, and it is the navy block", () => {
  const r = extractImage(board);
  const dominant = r.meta.dominant!;
  const a = parseInt(dominant.slice(1), 16);
  assert.ok(((a >> 16) & 255) < 90, `dominant should be dark, got ${dominant}`);
});

test("the mood board abstains on what pixels cannot say", () => {
  const r = extractImage(board);
  assert.deepEqual(r.typography.styles, []);
  // Type family and component names abstain; weights are inferred from the
  // measured text bands where stroke thickness separates them.
  assert.deepEqual(r.meta.abstained, ["typeFamily", "componentNames"]);
  assert.ok((r.typography.pixel?.weights.length ?? 0) >= 1);
});

test("the mockup's corner radii are measured from the pixels", () => {
  const r = extractImage(mockup);
  const radii = (r.borderRadius?.values ?? []).map((v) => v.value).sort();
  assert.deepEqual(radii, ["12px", "16px", "8px"]);
  const kinds = (r.regions ?? []).map((g) => g.kind).sort();
  assert.deepEqual(kinds, ["button", "card", "pill"]);
});

test("the mockup's gaps and shadow are measured", () => {
  const r = extractImage(mockup);
  const gapValues = (r.spacing.commonValues ?? []).map((g) => g.px).sort((a, b) => a - b);
  assert.ok(gapValues.includes(28) && gapValues.includes(40), `gaps ${JSON.stringify(gapValues)} miss 28 and 40`);
  assert.equal(r.meta.gaps, 3);
  assert.equal(r.meta.shadows, 1);
  assert.match((r.shadows ?? [])[0]?.shadow ?? "", /^0 \d+px 5px rgba/);
});

test("the mockup's button and badge carry measured geometry", () => {
  const r = extractImage(mockup);
  const buttons = (r.components as { buttons: { box: { height: number }; states: { default: { backgroundColor: string; color: string; padding: string; borderRadius: number } } }[] }).buttons;
  assert.equal(buttons.length, 1);
  assert.equal(buttons[0].box.height, 49);
  assert.equal(buttons[0].states.default.backgroundColor, "#2456d6");
  assert.equal(buttons[0].states.default.color, "#ffffff");
  assert.equal(buttons[0].states.default.borderRadius, 8);
  assert.equal(buttons[0].states.default.padding, "20px 24px");
  const badges = (r.components as { badges: { padding: string; borderRadius: number; backgroundColor: string }[] }).badges;
  assert.equal(badges.length, 1);
  assert.equal(badges[0].borderRadius, 16);
  assert.equal(badges[0].backgroundColor, "#e6efff");
});

test("text bands are measured per region with their ink", () => {
  const r = extractImage(mockup);
  const bands = r.textBands ?? [];
  assert.equal(bands.length, 5);
  const inks = new Set(bands.map((b) => b.ink));
  for (const ink of ["#1c2230", "#5c6270", "#ffffff", "#1f4fc4"]) assert.ok(inks.has(ink), `ink ${ink} missing from ${[...inks].join(",")}`);
});

test("geometry helpers measure a synthetic rounded rect", () => {
  const png = new Png({ width: 120, height: 80 });
  const hex = "#2456d6";
  const setPx = (x: number, y: number) => { const i = (120 * y + x) << 2; const n = parseInt(hex.slice(1), 16); png.data[i] = (n >> 16) & 255; png.data[i + 1] = (n >> 8) & 255; png.data[i + 2] = n & 255; png.data[i + 3] = 255; };
  for (let y = 10; y < 70; y++) for (let x = 10; x < 110; x++) {
    const r = 8;
    const ox = Math.max(10 + r - x, x - (110 - r), 0), oy = Math.max(10 + r - y, y - (70 - r), 0);
    if (ox * ox + oy * oy <= r * r) setPx(x, y);
  }
  const regions = findRegions(png);
  assert.equal(regions.length, 1);
  assert.equal(cornerRadius(png, regions[0]), 8);
  assert.equal(textBands(png, { ...regions[0], radiusPx: 8 }).length, 0);
  assert.equal(shadowRows(png, regions[0]), null);
});

test("a letterboxed UI screenshot finds its regions, not one page-sized region", () => {
  // The real CC0 Wikidata mockup has black bars at its corners and a white page:
  // the background must be the modal colour of the top and bottom rows.
  const r = extractImage(wikidata);
  const regions = r.regions ?? [];
  assert.ok(regions.length >= 8, `expected the table rows and controls, got ${regions.length} regions`);
  assert.ok(regions.every((g) => g.area < 100000), "letterbox bars and the page itself are not regions");
  assert.ok(regions.some((g) => g.w > 800 && g.h >= 40 && g.h <= 60), "the wide grey table rows are measured");
  assert.ok(regions.every((g) => g.kind === "region" || g.kind === "card"), "no photo-like false buttons or pills");
  assert.ok((r.borderRadius?.values ?? []).every((v) => parseInt(v.value, 10) <= 20), "no bogus corner radius");
});

test("a photograph of a design abstains on geometry instead of inventing regions", () => {
  const card = extractImage(businessCard);
  assert.equal((card.regions ?? []).length, 0, "fur texture is not a component");
  assert.deepEqual(card.borderRadius?.values ?? [], []);
  assert.equal((card.components as { buttons: unknown[] }).buttons.length, 0);
  assert.ok(card.colors.palette.length > 0, "the palette is still measured");
  const desk = extractImage(appDesign);
  assert.ok((desk.regions ?? []).length <= 6, `expected at most a few solid patches, got ${(desk.regions ?? []).length}`);
  assert.ok((desk.regions ?? []).every((g) => g.kind === "region"), "no texture patch is named a card, button or pill");
});

test("the mood board's gradient panel no longer yields a bogus corner radius", () => {
  const r = extractImage(board);
  assert.ok((r.borderRadius?.values ?? []).every((v) => parseInt(v.value, 10) <= 20), `radii: ${JSON.stringify(r.borderRadius?.values)}`);
});

test("a cluster reports the mean of its pixels, not a bucket centre", () => {
  // Two neighbouring greys 6 apart merge; the reported colour is their mean.
  const png = new PNG({ width: 40, height: 10 });
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 40; x++) {
      const i = (40 * y + x) << 2;
      const v = x < 20 ? 0xf0 : 0xf6;
      png.data[i] = v; png.data[i + 1] = v; png.data[i + 2] = v; png.data[i + 3] = 255;
    }
  }
  const out = clusterColors(png, { step: 1 });
  assert.equal(out.length, 1);
  const hex = out[0].hex;
  const v = parseInt(hex.slice(1, 3), 16);
  assert.ok(v > 0xf0 && v < 0xf6, `expected a mean between f0 and f6, got ${hex}`);
});

test("a flat background stays flat; a gradient and a blurred background are measured by their stops", () => {
  const flat = measureBackground(readImage(mockup));
  assert.equal(flat.kind, "flat");
  assert.equal(flat.stops.top, flat.stops.bottom);
  const grad = measureBackground(readImage(glass));
  assert.equal(grad.gradient, true);
  assert.equal(grad.blurred, false);
  assert.notEqual(grad.stops.top, grad.stops.bottom);
  const board2 = measureBackground(readImage(board));
  assert.equal(board2.gradient, true);
  const blurred = measureBackground(readImage(appDesign));
  assert.equal(blurred.blurred, true);
  assert.equal(blurred.kind, "blurred");
});

test("a glass card with a blurred gradient fill is found by its edge, with its children and the glow", () => {
  const r = extractImage(glass);
  const card = (r.regions ?? []).find((g) => g.glass && g.kind === "card");
  assert.ok(card, "the glass card is found by its edge, not a flat fill");
  assert.equal(card!.translucent, true);
  assert.ok((card!.radiusPx ?? 0) >= 4, `rounded glass card, got radius ${card!.radiusPx}`);
  assert.ok(card!.w >= 380 && card!.h >= 260, `card box ${card!.w}x${card!.h}`);
  assert.ok((r.regions ?? []).some((g) => g.kind === "button"), "the button inside the card is kept");
  assert.ok((r.regions ?? []).some((g) => g.kind === "pill"), "the pill inside the card is kept");
  const btn = (r.regions ?? []).find((g) => g.kind === "button")!;
  assert.ok(btn.glow && btn.glow.radiusPx >= 8 && btn.glow.deltaLuma > 2, `button glow: ${JSON.stringify(btn.glow)}`);
  assert.equal(r.background?.kind, "gradient");
  // A photograph with no clear glass edge still abstains.
  const card2 = extractImage(businessCard);
  assert.equal((card2.regions ?? []).length, 0);
});

test("a soft glow is measured around a region and a hard edge is not", () => {
  const W = 240, H = 160;
  const png = new Png({ width: W, height: H });
  const set = (x: number, y: number, r: number, g: number, b: number) => { const i = (W * y + x) << 2; png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b; png.data[i + 3] = 255; };
  const rect = { x: 70, y: 50, w: 100, h: 60 };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // dark background with a green halo that fades over 20 px outside the rect
    const dx = Math.max(rect.x - x, x - (rect.x + rect.w - 1), 0);
    const dy = Math.max(rect.y - y, y - (rect.y + rect.h - 1), 0);
    const dist = Math.hypot(dx, dy);
    const inside = x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
    if (inside) set(x, y, 40, 190, 110);
    else {
      const k = dist < 20 ? (1 - dist / 20) ** 2 * 0.5 : 0;
      set(x, y, Math.round(16 + (40 - 16) * k), Math.round(20 + (190 - 20) * k), Math.round(24 + (110 - 24) * k));
    }
  }
  const glow = measureGlow(png, rect);
  assert.ok(glow, "the halo is measured");
  assert.ok(glow!.radiusPx >= 8, `radius ${glow!.radiusPx}`);
  assert.ok(glow!.deltaLuma > 2, `halo delta ${glow!.deltaLuma}`);
  // the same rect on a flat background has no halo
  const plain = new Png({ width: W, height: H });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (W * y + x) << 2;
    const inside = x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
    plain.data[i] = inside ? 40 : 16; plain.data[i + 1] = inside ? 190 : 20; plain.data[i + 2] = inside ? 110 : 24; plain.data[i + 3] = 255;
  }
  assert.equal(measureGlow(plain, rect), null);
});

test("text bands become an inferred type scale: sizes, line height and weights where they separate", () => {
  // The real UI screenshot has glyph-like bands: sizes are inferred from the
  // measured ink heights and weights from stroke thickness.
  const r = extractImage(wikidata);
  const pt = r.typography.pixel!;
  assert.ok(pt.sizes.length >= 2, `expected size groups, got ${JSON.stringify(pt.sizes)}`);
  assert.ok(pt.sizes.every((s) => s.bandHeightPx >= 5 && s.bandHeightPx <= 120));
  assert.ok(pt.sizes.every((s) => s.fontSizePx === Math.round(s.bandHeightPx / 0.72)));
  assert.ok(pt.weights.length >= 1 && pt.weights.every((w) => w === 400 || w === 700));
  // A skeleton mockup's solid bars are not text: type abstains.
  const m = extractImage(mockup);
  assert.equal(m.typography.pixel!.bands.filter((b) => b.textLike).length, 0);
  assert.deepEqual(m.typography.pixel!.sizes, []);
  assert.deepEqual(m.meta.abstained, ["typeFamily", "fontWeight", "componentNames"]);
  // Stroke ratio bands: regular, bold, and abstain between them.
  assert.equal(weightFromStroke(0.1), 400);
  assert.equal(weightFromStroke(0.25), 700);
  assert.equal(weightFromStroke(0.18), null);
});

test("two lines of glyph-like bars give a measured line spacing and an inferred line height", () => {
  const W = 260, H = 140;
  const png = new Png({ width: W, height: H });
  const set = (x: number, y: number, v: number) => { const i = (W * y + x) << 2; png.data[i] = v; png.data[i + 1] = v; png.data[i + 2] = v; png.data[i + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, 0xdd);
  for (let y = 20; y < 120; y++) for (let x = 20; x < 240; x++) set(x, y, 0xff);
  // two text lines: 12 px tall bars, 3 px wide, 3 px gaps, lines 24 px apart
  for (const top of [40, 64]) for (let y = top; y < top + 12; y++) for (let x = 36; x < 220; x++) if ((x - 36) % 6 < 3) set(x, y, 0x11);
  const tmp = fileURLToPathSafe(png);
  try {
    const r = extractImage(tmp);
    const pt = r.typography.pixel!;
    assert.equal(pt.sizes.length, 1, `sizes: ${JSON.stringify(pt.sizes)}`);
    assert.equal(pt.sizes[0].bandHeightPx, 12);
    assert.equal(pt.sizes[0].fontSizePx, 17);
    assert.equal(pt.sizes[0].weight, 700);
    assert.equal(pt.sizes[0].lineHeightPx, 24);
    assert.equal(pt.lineHeight?.spacingPx, 24);
    assert.equal(pt.lineHeight?.normal, Math.round((24 / 17) * 100) / 100);
  } finally {
    rmSync(tmp, { force: true });
  }
});

function fileURLToPathSafe(png: Png): string {
  const p = join(tmpdir(), `dex-type-test-${process.pid}.png`);
  writeFileSync(p, PNG.sync.write(png));
  return p;
}
