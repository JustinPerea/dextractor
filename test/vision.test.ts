// The vision pass: model claims survive only when the pixels back them.

import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { checkVisionRead, type VisionReadRaw } from "../generator/vision.ts";

const W = 200, H = 100;
const png = new PNG({ width: W, height: H });
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (W * y + x) << 2;
  const on = x >= 20 && x < 120 && y >= 20 && y < 60; // a solid blue block
  png.data[i] = on ? 0x24 : 0xf4; png.data[i + 1] = on ? 0x56 : 0xf5; png.data[i + 2] = on ? 0xd6 : 0xf8; png.data[i + 3] = 255;
}
const BG = "#f4f5f8";

test("a claim whose bbox is occupied by a real element survives", () => {
  const raw: VisionReadRaw = { components: [{ kind: "button", bbox: [20, 20, 100, 40], label: "Start" }], confidence: 0.7 };
  const { read, dropped } = checkVisionRead(raw, png, BG);
  assert.equal(dropped.length, 0);
  assert.equal(read.components.length, 1);
  assert.equal(read.components[0].kind, "button");
  assert.equal(read.components[0].label, "Start");
  assert.equal(read.confidence, 0.7);
});

test("a claim outside the image is dropped", () => {
  const raw: VisionReadRaw = { components: [{ kind: "button", bbox: [150, 20, 100, 40] }] };
  const { read, dropped } = checkVisionRead(raw, png, BG);
  assert.equal(read.components.length, 0);
  assert.match(dropped[0].why, /outside the image/);
});

test("a claim on empty background is dropped", () => {
  const raw: VisionReadRaw = { components: [{ kind: "card", bbox: [150, 70, 40, 25] }] };
  const { read, dropped } = checkVisionRead(raw, png, BG);
  assert.equal(read.components.length, 0);
  assert.match(dropped[0].why, /background/);
});

test("implausible numeric reads are dropped, plausible ones kept", () => {
  const raw: VisionReadRaw = { typeScalePx: { md: 16, xl: 400 }, radiusPx: { sm: -3, md: 8 }, spacingPx: { "2": 8 } };
  const { read, dropped } = checkVisionRead(raw, png, BG);
  assert.equal(read.typeScalePx.md, 16);
  assert.equal(read.typeScalePx.xl, undefined);
  assert.equal(read.radiusPx.md, 8);
  assert.equal(read.radiusPx.sm, undefined);
  assert.equal(read.spacingPx["2"], 8);
  assert.equal(dropped.length, 2);
});

test("an unknown kind and a bad family are dropped", () => {
  const raw: VisionReadRaw = { fontFamilyGuess: "x".repeat(120), components: [{ kind: "spaceship", bbox: [20, 20, 100, 40] }] };
  const { read, dropped } = checkVisionRead(raw, png, BG);
  assert.equal(read.fontFamilyGuess, null);
  assert.equal(read.components.length, 0);
  assert.equal(dropped.length, 2);
});
