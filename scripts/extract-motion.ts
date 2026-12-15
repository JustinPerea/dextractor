// Motion route: measure a transition from a recording and write the motion
// tokens it implies, beside the other extraction artifacts.
//
//   tsx scripts/extract-motion.ts <video.mp4> <slug> [--fps 60]

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeFrames, measureMotion, cleanupFrames, sourceFps } from "../generator/motion.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const video = process.argv[2];
const slug = process.argv[3];
if (!video || !slug) {
  console.error("usage: tsx scripts/extract-motion.ts <video.mp4> <slug> [--fps 60]");
  process.exit(2);
}
const fpsIdx = process.argv.indexOf("--fps");
const fps = fpsIdx >= 0 ? Number(process.argv[fpsIdx + 1]) : sourceFps(video);

const { dir, frames } = decodeFrames(video);
try {
  const m = measureMotion(frames, fps);
  const out = join(root, "extractions", slug);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "motion.json"), JSON.stringify(m, null, 2) + "\n");
  console.log(`${slug}: ${m.durationMs} ms, easing ${m.easing.name} ${JSON.stringify(m.easing.bezier)} (rms ${m.easing.rms}), ${m.frames} frames at ${fps} fps`);
  console.log(`  next best: ${m.candidates.slice(1, 3).map((c) => `${c.name} rms ${c.rms}`).join(", ")}`);
} finally {
  cleanupFrames(dir);
}
