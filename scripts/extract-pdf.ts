// PDF route: read one brand-guide PDF into the same four artifacts the website
// route writes, under extractions/<slug>/.
//
//   tsx scripts/extract-pdf.ts <file.pdf> <slug> [--label "Name"]
//
// Then everything downstream is unchanged: `npm run generate:library -- <slug>`,
// the engine's build_system and run_grid, the grid page and the heal loop.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { extractPdfBranding } from "../generator/pdf.ts";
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
    console.error("usage: tsx scripts/extract-pdf.ts <file.pdf> <slug> [--label Name]");
    process.exit(2);
  }
  const label = arg("--label") ?? slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const started = Date.now();
  const dir = join(OUT, slug);
  mkdirSync(dir, { recursive: true });

  const result = await extractPdfBranding(file);
  const motionPath = arg("--motion");
  const motion = motionPath ? JSON.parse(readFileSync(motionPath, "utf8")) : undefined;
  const signal: Signal = { sourceId: slug, sourceLabel: label, url: `file://${file}`, result: result as unknown as Signal["result"], ...(motion ? { motion } : {}), method: "pdf-text" };
  const { tokens, stats } = normalize(signal);

  writeFileSync(join(dir, "tokens.json"), JSON.stringify(tokens, null, 2) + "\n");
  writeFileSync(join(dir, "tokens.css"), tokensToCss(tokens));
  writeFileSync(join(dir, "DESIGN.md"), mapTokensToDesignMd(tokens, { name: label, sourceLabel: `${label} (${basename(file)})` }));

  const flat = flattenTokens(tokens);
  const byTier = (t: string) => [...flat.keys()].filter((p) => p.startsWith(t + ".")).length;
  const dominant = result.meta.dominant;
  const polarity = dominant && /^#[0-9a-f]{6}$/.test(dominant) && oklchOf(dominant).l < 0.5 ? "dark" : "light";

  writeFileSync(join(dir, "meta.json"), JSON.stringify({
    slug,
    url: `file://${file}`,
    label,
    source: "pdf",
    ok: flat.size > 0,
    extractMs: Date.now() - started,
    pages: result.meta.pages,
    textItems: result.meta.textItems,
    fills: result.meta.fills,
    paths: result.meta.paths,
    dominantFill: dominant,
    polarity,
    tokenCounts: { total: flat.size, ref: byTier("ref"), semantic: byTier("semantic"), component: byTier("component"), colors: [...flat.values()].filter((t) => t.$type === "color").length },
    stats,
  }, null, 2) + "\n");

  console.log(`${slug}: ${flat.size} tokens (${stats.measured} measured, ${stats.derived} derived, ${stats.default} default), ${polarity}, ${result.meta.pages} page(s), ${result.meta.fills} fills, ${((Date.now() - started) / 1000).toFixed(2)}s`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
