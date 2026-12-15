// Video route: one clip into the same four artifacts the other routes write.
//
//   tsx scripts/extract-video.ts <clip.mp4> <slug> [--label "Name"] [--vision file.json]
//
// Keyframes go through the image route for the colours, and the clip goes
// through the motion route for its transition. Type, spacing and radii abstain
// unless a vision read fills them.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { extractVideo } from "../generator/video.ts";
import { normalize, oklchOf, type Signal } from "../generator/normalize.ts";
import { tokensToCss } from "../generator/tokens-css.ts";
import { mapTokensToDesignMd } from "../generator/design-md.ts";
import { flattenTokens } from "../generator/contract/tokens.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(root, "extractions");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const file = process.argv[2];
  const slug = process.argv[3];
  if (!file || !slug) {
    console.error("usage: tsx scripts/extract-video.ts <clip.mp4> <slug> [--label Name] [--vision file.json]");
    process.exit(2);
  }
  const label = arg("--label") ?? slug.replace(/[-_]/g, " ").replace(/\bw/g, (c) => c.toUpperCase());
  const started = Date.now();
  const dir = join(OUT, slug);
  mkdirSync(dir, { recursive: true });

  const { result, motion, meta } = extractVideo(file);
  const visionPath = arg("--vision");
  const vision = visionPath ? JSON.parse(readFileSync(visionPath, "utf8")) : undefined;
  const signal: Signal = { sourceId: slug, sourceLabel: label, url: `file://${file}`, result: result as unknown as Signal["result"], motion, ...(vision ? { vision } : {}), method: "pixel-cluster" };
  const { tokens, stats } = normalize(signal);

  writeFileSync(join(dir, "tokens.json"), JSON.stringify(tokens, null, 2) + "\n");
  writeFileSync(join(dir, "tokens.css"), tokensToCss(tokens));
  writeFileSync(join(dir, "DESIGN.md"), mapTokensToDesignMd(tokens, { name: label, sourceLabel: `${label} (${basename(file)})` }));
  writeFileSync(join(dir, "motion.json"), JSON.stringify(motion, null, 2) + "\n");

  const flat = flattenTokens(tokens);
  const byTier = (t: string) => [...flat.keys()].filter((p) => p.startsWith(t + ".")).length;
  const dominant = meta.dominant;
  const polarity = dominant ? (oklchOf(dominant).l < 0.5 ? "dark" : "light") : "light";

  writeFileSync(join(dir, "meta.json"), JSON.stringify({
    slug,
    url: `file://${file}`,
    label,
    source: "video",
    ok: flat.size > 0,
    extractMs: Date.now() - started,
    frames: meta.frames,
    keyframes: meta.keyframes,
    fps: meta.fps,
    colors: meta.colors,
    motion: { durationMs: motion.durationMs, easing: motion.easing.name, bezier: motion.easing.bezier, rms: motion.easing.rms },
    abstained: meta.abstained,
    dominantFill: dominant,
    polarity,
    tokenCounts: { total: flat.size, ref: byTier("ref"), semantic: byTier("semantic"), component: byTier("component"), colors: [...flat.values()].filter((t) => t.$type === "color").length },
    stats,
  }, null, 2) + "\n");

  console.log(`${slug}: ${flat.size} tokens (${stats.measured} measured, ${stats.derived} derived, ${stats.default} default) from ${meta.keyframes} keyframes and ${motion.durationMs} ms motion, ${polarity}, ${((Date.now() - started) / 1000).toFixed(2)}s`);
  console.log(`  motion: ${motion.durationMs} ms, easing ${motion.easing.name} (rms ${motion.easing.rms})`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
