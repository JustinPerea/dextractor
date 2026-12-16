// Motion route (stretch 3): measure a transition from a screen recording.
//
// The recording is decoded to frames. For each frame the region of interest's
// mean luminance stands in for opacity and the centroid of its ink stands in for
// position; both give a progress curve between the first and last changed frame.
// The curve's length is the duration, and the curve's shape is matched against a
// fixed set of cubic-bezier easings by RMS error. Nothing is self-reported: the
// only input is the pixels.
//
//   tsx scripts/extract-motion.ts <video.mp4> <slug> [--fps 60] [--box x,y,w,h]

import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";

export type MotionMeasurement = {
  fps: number;
  frames: number;
  durationMs: number;
  startFrame: number;
  endFrame: number;
  easing: { name: string; bezier: [number, number, number, number]; rms: number };
  candidates: { name: string; bezier: [number, number, number, number]; rms: number }[];
  progress: number[];
  source: { box: { x: number; y: number; w: number; h: number }; metric: "centroid" | "difference" };
};

type Box = { x: number; y: number; w: number; h: number };

/** Decode a video to PNG frames at a fixed rate and return their paths in order. */
/** The recording
 * s own frame rate, so frames are not duplicated or dropped by resampling. */
export function sourceFps(video: string): number {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate", "-of", "csv=p=0", video]).toString().trim();
  const [num, den] = out.split("/").map(Number);
  return den ? Math.round((num / den) * 1000) / 1000 : 30;
}

export function decodeFrames(video: string): { dir: string; frames: string[] } {
  const dir = mkdtempSync(join(tmpdir(), "dex-motion-"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-fps_mode", "passthrough", join(dir, "f-%04d.png")]);
  const frames = readdirSync(dir).filter((f) => f.endsWith(".png")).sort().map((f) => join(dir, f));
  return { dir, frames };
}

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

/** Centroid of the pixels that differ from the frame's most common colour. */
function inkCentroid(png: PNG, box: Box): { x: number; y: number; mass: number } {
  const counts = new Map<number, number>();
  for (let y = box.y; y < Math.min(box.y + box.h, png.height); y++) {
    for (let x = box.x; x < Math.min(box.x + box.w, png.width); x++) {
      const i = (png.width * y + x) << 2;
      const key = (png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2];
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  let bg = 0;
  let best = -1;
  for (const [k, n] of counts) if (n > best) { best = n; bg = k; }
  const bgR = (bg >> 16) & 255, bgG = (bg >> 8) & 255, bgB = bg & 255;
  let sx = 0, sy = 0, mass = 0;
  for (let y = box.y; y < Math.min(box.y + box.h, png.height); y++) {
    for (let x = box.x; x < Math.min(box.x + box.w, png.width); x++) {
      const i = (png.width * y + x) << 2;
      const d = Math.abs(png.data[i] - bgR) + Math.abs(png.data[i + 1] - bgG) + Math.abs(png.data[i + 2] - bgB);
      if (d > 90) { sx += x; sy += y; mass++; }
    }
  }
  return mass ? { x: sx / mass, y: sy / mass, mass } : { x: 0, y: 0, mass: 0 };
}

/** Mean absolute pixel difference between two frames inside a box, 0-255. */
function frameDiff(a: PNG, b: PNG, box: Box): number {
  let sum = 0;
  let n = 0;
  for (let y = box.y; y < Math.min(box.y + box.h, a.height); y++) {
    for (let x = box.x; x < Math.min(box.x + box.w, a.width); x++) {
      const i = (a.width * y + x) << 2;
      sum += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
      n += 3;
    }
  }
  return n ? sum / n : 0;
}

/** Cubic-bezier easing evaluator (x -> y), by bisection on x. */
function bezier(p: [number, number, number, number]) {
  const [x1, y1, x2, y2] = p;
  const cx = (t: number) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const cy = (t: number) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (cx(mid) < x) lo = mid;
      else hi = mid;
    }
    return cy((lo + hi) / 2);
  };
}

const CANDIDATES: { name: string; bezier: [number, number, number, number] }[] = [
  { name: "linear", bezier: [0, 0, 1, 1] },
  { name: "ease", bezier: [0.25, 0.1, 0.25, 1] },
  { name: "ease-in", bezier: [0.42, 0, 1, 1] },
  { name: "ease-out", bezier: [0, 0, 0.58, 1] },
  { name: "ease-in-out", bezier: [0.42, 0, 0.58, 1] },
  { name: "material-standard", bezier: [0.4, 0, 0.2, 1] },
  { name: "spring-quick", bezier: [0.28, 0.52, 0.06, 1.04] },
];

export function measureMotion(frames: string[], fps: number, box?: Box): MotionMeasurement {
  if (frames.length < 3) throw new Error("need at least three frames");
  const pngs = frames.map(readPng);
  const first = pngs[0];
  const area = box ?? { x: 0, y: 0, w: first.width, h: first.height };
  // The baseline is the first stable frame, not frame zero: a recording often
  // opens while the page is still painting, and a moving baseline inverts the
  // curve. Search the first third of the clip for the frame that barely differs
  // from the two after it.
  const scan = Math.max(1, Math.min(Math.floor(frames.length / 3), frames.length - 3));
  let base = 0;
  let bestStable = Infinity;
  for (let i = 0; i <= scan; i++) {
    const d = frameDiff(pngs[i], pngs[i + 1], area) + frameDiff(pngs[i], pngs[i + 2], area);
    if (d < bestStable) { bestStable = d; base = i; }
  }
  // Two metrics. A moving object is tracked by the centroid of its ink, which is
  // linear in position; an object that only fades is tracked by the distance from
  // the first frame, which is linear in opacity. Whichever moves more wins, and
  // the report says which one was used.
  const centroids = pngs.map((p) => inkCentroid(p, area));
  const travel = Math.max(...centroids.map((c) => Math.hypot(c.x - centroids[0].x, c.y - centroids[0].y)));
  const useCentroid = travel > Math.max(2, area.w * 0.02) && centroids.every((c) => c.mass > 0);
  const curve = useCentroid
    ? centroids.map((c) => Math.hypot(c.x - centroids[base].x, c.y - centroids[base].y))
    : pngs.map((p) => frameDiff(pngs[base], p, area));
  const peak = Math.max(...curve);
  if (peak < 2) throw new Error("no measurable change in the region");
  const progressOf = (v: number) => Math.min(1, Math.max(0, v / peak));

  // Start at the first frame that has left 5% of the way; end at the last frame
  // before the curve settles within 2% of its peak.
  const start = Math.max(0, curve.findIndex((v) => progressOf(v) > 0.05));
  let end = curve.length - 1;
  while (end > start && progressOf(curve[end]) > 0.98) end--;
  end = Math.min(curve.length - 1, end + 1);
  const active = curve.slice(start, end + 1);
  const durationMs = Math.round(((end - start) / fps) * 1000);
  const norm = active.map((_, i) => (active.length === 1 ? 1 : i / (active.length - 1)));
  const progress = active.map(progressOf);

  const scored = CANDIDATES.map((c) => {
    const f = bezier(c.bezier);
    const rms = Math.sqrt(progress.reduce((a, p, i) => a + (p - f(norm[i])) ** 2, 0) / progress.length);
    return { ...c, rms: Math.round(rms * 10000) / 10000 };
  }).sort((a, b) => a.rms - b.rms);

  return {
    fps,
    frames: frames.length,
    durationMs,
    startFrame: start,
    endFrame: end,
    easing: scored[0],
    candidates: scored,
    progress: progress.map((p) => Math.round(p * 1000) / 1000),
    source: { box: area, metric: useCentroid ? "centroid" : "difference" },
  };
}

export function cleanupFrames(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

/**
 * Every transition and animation in a look file must name the motion tokens, not
 * a literal. Returns one message per declaration that does not.
 */
export function checkMotionCss(css: string, file: string): string[] {
  const problems: string[] = [];
  // Under prefers-reduced-motion: reduce the motion must be off: every
  // transition or animation declared inside such a block must be `none`. The
  // motion column's M2 rule requires the block; the token rule does not apply
  // inside it.
  let rest = css;
  for (const m of css.matchAll(/@media\s*\(prefers-reduced-motion\s*:\s*reduce\)\s*\{([^}]*)\}/g)) {
    const inside = m[1];
    for (const decl of inside.match(/(?:transition|animation)(?:-[a-z]+)?\s*:[^;]+;/g) ?? []) {
      const value = decl.slice(decl.indexOf(":") + 1).replace(/\s+/g, " ").trim();
      if (!/^(none|0s|0ms);?$/.test(value)) problems.push(`${file}: ${decl.trim()} under prefers-reduced-motion must be none`);
    }
    rest = rest.replace(m[0], "");
  }
  const decls = rest.match(/(?:transition|animation)(?:-[a-z]+)?\s*:[^;]+;/g) ?? [];
  for (const decl of decls) {
    const value = decl.slice(decl.indexOf(":") + 1);
    const hasDuration = /var\(--ref-motion-duration-(fast|normal)\)/.test(value);
    const hasEasing = /var\(--ref-motion-easing-standard\)/.test(value);
    const literalDuration = /(^|[\s,(])\d*\.?\d+m?s\b/.test(value);
    const literalEasing = /(^|[\s,(])(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|cubic-bezier)\b/.test(value.replace(/var\([^)]*\)/g, ""));
    // A spinner is the one case where linear is right: an infinite rotation
    // should not ease, so it is allowed to name linear outright.
    const spinner = /^animation\b/.test(decl.trim()) && /\binfinite\b/.test(value);
    const easingOk = hasEasing || (spinner && /\blinear\b/.test(value));
    if (!hasDuration || literalDuration) problems.push(`${file}: ${decl.trim()} names no motion duration token`);
    if (!easingOk || (literalEasing && !spinner)) problems.push(`${file}: ${decl.trim()} names no motion easing token`);
  }
  return problems;
}
