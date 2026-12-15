// Video route (stretch 3): one clip gives a whole system.
//
// Two measurements come out of the same file. Keyframes go through the image
// route, so the clip's colours are measured exactly as a still's would be and
// merged by area across frames. The clip itself goes through the motion route,
// so its transition gives a duration and a fitted easing. Type, spacing and radii
// abstain, as they do for any picture, unless a vision read fills them.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractImage, type ImageExtraction } from "./image.ts";
import { decodeFrames, measureMotion, sourceFps, cleanupFrames, type MotionMeasurement } from "./motion.ts";

export type VideoExtraction = {
  result: ImageExtraction;
  motion: MotionMeasurement;
  meta: { frames: number; keyframes: number; fps: number; colors: number; dominant: string | null; abstained: string[] };
};

/** Evenly spaced keyframes, so a short clip and a long one both give the same count. */
export function keyframes(path: string, count: number): string[] {
  const dir = mkdtempSync(join(tmpdir(), "dex-video-"));
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).toString().trim());
  const files: string[] = [];
  for (let i = 0; i < count; i++) {
    const at = (dur * (i + 0.5)) / count;
    const out = join(dir, `k-${String(i).padStart(2, "0")}.png`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", at.toFixed(3), "-i", path, "-frames:v", "1", out]);
    files.push(out);
  }
  return files;
}

export function extractVideo(path: string, opts: { keyframeCount?: number } = {}): VideoExtraction {
  const count = opts.keyframeCount ?? 6;
  const frames = keyframes(path, count);
  try {
    // Colours: run the image route on every keyframe and add the palettes by hex.
    const totals = new Map<string, number>();
    let width = 0;
    let height = 0;
    for (const f of frames) {
      const img = extractImage(f);
      width ||= img.meta.width;
      height ||= img.meta.height;
      for (const c of img.colors.palette) totals.set(c.normalized, (totals.get(c.normalized) ?? 0) + c.count);
    }
    const palette = [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([normalized, count]) => ({ normalized, count }));
    const total = palette.reduce((a, c) => a + c.count, 0) || 1;

    const decoded = decodeFrames(path);
    let motion: MotionMeasurement;
    try {
      motion = measureMotion(decoded.frames, sourceFps(path));
    } finally {
      cleanupFrames(decoded.dir);
    }

    const result: ImageExtraction = {
      colors: {
        palette,
        occurrences: palette.map((c) => ({ hex: c.normalized, paints: "fill" as const, area: Math.round((c.count / total) * width * height) })),
      },
      typography: { styles: [] },
      spacing: { commonValues: [] },
      borderRadius: { values: [] },
      components: {},
      meta: { width, height, sampled: total, clusters: palette.length, dominant: palette[0]?.normalized ?? null, abstained: ["typography", "spacing", "borderRadius", "components"] },
    };

    return {
      result,
      motion,
      meta: { frames: decoded.frames.length, keyframes: count, fps: sourceFps(path), colors: palette.length, dominant: result.meta.dominant, abstained: result.meta.abstained },
    };
  } finally {
    rmSync(join(frames[0], ".."), { recursive: true, force: true });
  }
}

/** Frames on disk, for the caller that wants to clean up itself. */
export function framesOnDisk(): string[] {
  return readdirSync(tmpdir()).filter((f) => f.startsWith("dex-video-"));
}
