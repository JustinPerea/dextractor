// Rebuild of the source layout styled from tokens.json, and the difference heatmap.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { extractImage } from "../generator/image.ts";
import { buildRebuildHtml, differenceHeatmap, tokenIndex } from "../generator/rebuild.ts";
import { applyTokenChange } from "../generator/closeness-loop.ts";

const example = JSON.parse(readFileSync(fileURLToPath(new URL("../spec/examples/tokens.example.json", import.meta.url)), "utf8"));
const mockup = fileURLToPath(new URL("../spec/fixtures/design-mockup/mockup.png", import.meta.url));

test("the rebuild places the measured regions at their measured positions and sizes, styled from tokens.json", () => {
  const ex = extractImage(mockup);
  const { html, mapping } = buildRebuildHtml(ex, example, { mode: "light" });
  for (const r of ex.regions ?? []) {
    assert.ok(html.includes(`left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`), `region at ${r.x},${r.y} ${r.w}x${r.h} missing`);
  }
  assert.equal(mapping.length, ex.regions!.length);
  assert.ok(html.includes("data-rebuild=\"1\""));
  const idx = tokenIndex(example);
  assert.ok(idx.colors.length > 20 && idx.radii.length >= 3 && idx.shadows.length >= 1);
  // every fill used by the rebuild is a token colour
  for (const m of mapping) assert.ok(idx.colors.some((c) => c.path === m.fill), `fill ${m.fill} is not a token`);
});

test("changing a token changes the rebuild (it is styled from tokens.json, not from raw pixels)", () => {
  const ex = extractImage(mockup);
  const before = buildRebuildHtml(ex, example, { mode: "light" }).html;
  // change the token the button fill maps to (component.button.fill.primary) to another colour
  const path = "component.button.fill.primary";
  const oldHex = (tokenIndex(example).colors.find((c) => c.path === path) ?? { hex: "" }).hex;
  const changed = applyTokenChange(example, { path, value: "#123456" });
  assert.equal(changed.ok, true);
  if (!changed.ok) return;
  const after = buildRebuildHtml(ex, changed.tokens, { mode: "light" }).html;
  assert.notEqual(before, after);
  assert.ok(after.includes("#123456") || !after.includes(oldHex), "the new token colour reaches the rebuild");
});

test("the difference heatmap is empty for identical images and reports the mean deltaE otherwise", () => {
  const W = 64, H = 48;
  const a = new PNG({ width: W, height: H });
  const b = new PNG({ width: W, height: H });
  for (let i = 0; i < W * H; i++) {
    a.data[i * 4] = 40; a.data[i * 4 + 1] = 80; a.data[i * 4 + 2] = 120; a.data[i * 4 + 3] = 255;
    b.data[i * 4] = 40; b.data[i * 4 + 1] = 80; b.data[i * 4 + 2] = 120; b.data[i * 4 + 3] = 255;
  }
  const p1 = join(tmpdir(), `dex-heat-${process.pid}-1.png`);
  const p2 = join(tmpdir(), `dex-heat-${process.pid}-2.png`);
  try {
    const same = differenceHeatmap(a, b, p1);
    assert.equal(same.meanDeltaE, 0);
    const out = PNG.sync.read(readFileSync(p1));
    assert.equal(out.width, W);
    assert.equal(out.height, H);
    // a changed colour shows a positive deltaE in the heatmap
    for (let i = 0; i < W * H; i++) { b.data[i * 4] = 220; b.data[i * 4 + 1] = 40; b.data[i * 4 + 2] = 40; }
    const diff = differenceHeatmap(a, b, p2);
    assert.ok(diff.meanDeltaE > 20, `mean deltaE ${diff.meanDeltaE}`);
  } finally {
    rmSync(p1, { force: true }); rmSync(p2, { force: true });
  }
});
