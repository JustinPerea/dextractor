// Image route: colours come from the pixels, and everything a picture cannot
// tell you abstains instead of being guessed.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { extractImage } from "../generator/image.ts";

const board = fileURLToPath(new URL("../spec/fixtures/mood-board/mood-board.png", import.meta.url));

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

test("type, spacing, radii and components abstain rather than guess", () => {
  const r = extractImage(board);
  assert.deepEqual(r.typography.styles, []);
  assert.deepEqual(r.spacing.commonValues, []);
  assert.deepEqual(r.borderRadius.values, []);
  assert.deepEqual(r.meta.abstained, ["typography", "spacing", "borderRadius", "components"]);
});
