// Image route: colours come from the pixels, and everything a picture cannot
// tell you abstains instead of being guessed.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { clusterColors, extractImage, findRegions, cornerRadius, textBands, shadowRows } from "../generator/image.ts";
import { PNG as Png } from "pngjs";

const board = fileURLToPath(new URL("../spec/fixtures/mood-board/mood-board.png", import.meta.url));
const mockup = fileURLToPath(new URL("../spec/fixtures/design-mockup/mockup.png", import.meta.url));
const wikidata = fileURLToPath(new URL("../spec/fixtures/real-designs/wikidata-ui-mockup/mockup.png", import.meta.url));
const appDesign = fileURLToPath(new URL("../spec/fixtures/real-designs/app-design/app-design.jpg", import.meta.url));
const businessCard = fileURLToPath(new URL("../spec/fixtures/real-designs/business-card/business-card.jpg", import.meta.url));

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
  assert.deepEqual(r.meta.abstained, ["typeFamily", "fontWeight", "componentNames"]);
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
