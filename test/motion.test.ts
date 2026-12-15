// Motion route: a synthetic recording with a known duration and a linear ramp
// must measure back to the same duration and pick the linear easing.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { writeFileSync } from "node:fs";
import { checkMotionCss, measureMotion } from "../generator/motion.ts";

function writeFrames(steps: number[], dir: string): string[] {
  return steps.map((p, i) => {
    const png = new PNG({ width: 160, height: 120 });
    png.data.fill(0);
    for (let y = 0; y < 120; y++) {
      for (let x = 0; x < 160; x++) {
        const i4 = (160 * y + x) << 2;
        // A 40x40 block that slides left to right with the given progress.
        const bx = 10 + Math.round(p * 100);
        const on = x >= bx && x < bx + 40 && y >= 40 && y < 80;
        const v = on ? 255 : 0;
        png.data[i4] = v;
        png.data[i4 + 1] = v;
        png.data[i4 + 2] = v;
        png.data[i4 + 3] = 255;
      }
    }
    const file = join(dir, `f-${String(i).padStart(4, "0")}.png`);
    writeFileSync(file, PNG.sync.write(png));
    return file;
  });
}

test("a linear 20-frame move at 60 fps measures within two frames of 317 ms and fits linear", () => {
  const dir = mkdtempSync(join(tmpdir(), "dex-motion-test-"));
  try {
    const frames = writeFrames(Array.from({ length: 20 }, (_, i) => i / 19), dir);
    const m = measureMotion(frames, 60);
    const expected = Math.round((19 / 60) * 1000);
    // The start and end are found from the curve, so the count is exact to about
    // two frames at 60 fps.
    assert.ok(Math.abs(m.durationMs - expected) <= 34, `measured ${m.durationMs} ms, expected about ${expected} ms`);
    assert.equal(m.easing.name, "linear");
    assert.ok(m.easing.rms < 0.08, `linear should fit well, rms ${m.easing.rms}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a static recording is refused rather than measured", () => {
  const dir = mkdtempSync(join(tmpdir(), "dex-motion-test-"));
  try {
    const frames = writeFrames([0, 0, 0, 0, 0], dir);
    assert.throws(() => measureMotion(frames, 60), /no measurable change/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a transition that names the motion tokens passes the check", () => {
  const css = ".root { transition: background-color var(--ref-motion-duration-fast) var(--ref-motion-easing-standard); }";
  assert.equal(checkMotionCss(css, "x.css").length, 0);
});

test("a literal duration and easing are reported", () => {
  const css = ".root { transition: color 150ms ease-out; }";
  const problems = checkMotionCss(css, "x.css");
  assert.equal(problems.length, 2);
  assert.match(problems.join("\n"), /duration token/);
  assert.match(problems.join("\n"), /easing token/);
});

test("an infinite spinner may name linear", () => {
  const css = ".root { animation: spin var(--ref-motion-duration-normal) linear infinite; }";
  assert.equal(checkMotionCss(css, "x.css").length, 0);
});
