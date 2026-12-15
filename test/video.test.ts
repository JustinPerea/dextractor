// Video route: one clip gives colours from its keyframes and a motion reading
// from the clip itself.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { extractVideo } from "../generator/video.ts";

const clip = fileURLToPath(new URL("../spec/fixtures/mood-board/mood-board.mp4", import.meta.url));

test("keyframes give the clip's palette", () => {
  const { result, meta } = extractVideo(clip, { keyframeCount: 4 });
  assert.equal(meta.keyframes, 4);
  const hexes = result.colors.palette.map((c) => c.normalized);
  assert.ok(hexes.length >= 3, `expected several colours, got ${hexes.join(", ")}`);
  const dark = hexes.some((h) => { const a = parseInt(h.slice(1), 16); return ((a >> 16) & 255) < 120 && ((a >> 8) & 255) < 120; });
  assert.ok(dark, `expected a dark colour in the palette, got ${hexes.join(", ")}`);
});

test("the clip's own motion is measured and typed", () => {
  const { motion } = extractVideo(clip, { keyframeCount: 3 });
  assert.ok(motion.durationMs > 0, "a duration should be measured");
  assert.ok(motion.easing.bezier.length === 4, "an easing should be fitted");
  assert.ok(motion.fps > 0);
});

test("type, spacing and radii abstain on a clip", () => {
  const { result } = extractVideo(clip, { keyframeCount: 3 });
  assert.deepEqual(result.typography.styles, []);
  assert.deepEqual(result.meta.abstained, ["typography", "spacing", "borderRadius", "components"]);
});
