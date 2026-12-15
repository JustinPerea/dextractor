// Image route: a screenshot, brand card or mood board into the same four
// artifacts the other routes write, under extractions/<slug>/.
//
//   tsx scripts/extract-image.ts <image> <slug> [--label "Name"] [--motion file.json] [--vision file.json]
//
// --vision takes what a Claude Code turn read from the picture: type sizes, radii
// and a spacing rhythm with a confidence. Those become inferred tokens, never
// measured ones.
//
// Colours are measured from the pixels; type, spacing and radii abstain and the
// normalizer marks its defaults. Everything downstream is unchanged.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { extractImage } from "../generator/image.ts";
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
    console.error("usage: tsx scripts/extract-image.ts <image> <slug> [--label Name] [--motion file.json]");
    process.exit(2);
  }
  const label = arg("--label") ?? slug.replace(/[-_]/g, " ").replace(/\bw/g, (c) => c.toUpperCase());
  const started = Date.now();
  const dir = join(OUT, slug);
  mkdirSync(dir, { recursive: true });

  const result = extractImage(file);
  const motionPath = arg("--motion");
  const motion = motionPath ? JSON.parse(readFileSync(motionPath, "utf8")) : undefined;
  const visionPath = arg("--vision");
  const vision = visionPath ? JSON.parse(readFileSync(visionPath, "utf8")) : undefined;
  const signal: Signal = { sourceId: slug, sourceLabel: label, url: `file://${file}`, result: result as unknown as Signal["result"], ...(motion ? { motion } : {}), ...(vision ? { vision } : {}), method: "pixel-cluster" };
  const { tokens, stats } = normalize(signal);

  writeFileSync(join(dir, "tokens.json"), JSON.stringify(tokens, null, 2) + "\n");
  writeFileSync(join(dir, "tokens.css"), tokensToCss(tokens));
  writeFileSync(join(dir, "DESIGN.md"), mapTokensToDesignMd(tokens, { name: label, sourceLabel: `${label} (${basename(file)})` }));

  const flat = flattenTokens(tokens);
  const byTier = (t: string) => [...flat.keys()].filter((p) => p.startsWith(t + ".")).length;
  const dominant = result.meta.dominant;
  const polarity = dominant ? (oklchOf(dominant).l < 0.5 ? "dark" : "light") : "light";

  writeFileSync(join(dir, "meta.json"), JSON.stringify({
    slug,
    url: `file://${file}`,
    label,
    source: "image",
    ok: flat.size > 0,
    extractMs: Date.now() - started,
    width: result.meta.width,
    height: result.meta.height,
    clusters: result.meta.clusters,
    sampled: result.meta.sampled,
    abstained: result.meta.abstained,
    dominantFill: dominant,
    polarity,
    tokenCounts: { total: flat.size, ref: byTier("ref"), semantic: byTier("semantic"), component: byTier("component"), colors: [...flat.values()].filter((t) => t.$type === "color").length },
    stats,
  }, null, 2) + "\n");

  console.log(`${slug}: ${flat.size} tokens (${stats.measured} measured, ${stats.derived} derived, ${stats.default} default) from ${result.meta.clusters} colour clusters, ${polarity}, ${((Date.now() - started) / 1000).toFixed(2)}s`);
  console.log(`  abstained: ${result.meta.abstained.join(", ")}${vision ? " (filled by the vision read, marked inferred)" : " (defaults, marked default)"}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
