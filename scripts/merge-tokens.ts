// Merge route: several extractions into one system, each token traced to the
// source it came from.
//
//   tsx scripts/merge-tokens.ts <slug> <sourceA> <sourceB> [<sourceC> ...]
//
// Writes extractions/<slug>/{tokens.json, tokens.css, DESIGN.md, meta.json} and a
// merge.json listing, for every token, which source won and what it beat.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { mergeTokenDocs } from "../generator/merge.ts";
import { tokensToCss } from "../generator/tokens-css.ts";
import { mapTokensToDesignMd } from "../generator/design-md.ts";
import { flattenTokens } from "../generator/contract/tokens.ts";
import { validateTokens } from "../generator/contract/tokens.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const [slug, ...sourceIds] = process.argv.slice(2);
if (!slug || sourceIds.length < 2) {
  console.error("usage: tsx scripts/merge-tokens.ts <slug> <sourceA> <sourceB> [<sourceC> ...]");
  process.exit(2);
}

const sources = sourceIds.map((id) => {
  const path = join(root, "extractions", id, "tokens.json");
  if (!existsSync(path)) {
    console.error(`no tokens.json for ${id} (run an extraction for it first)`);
    process.exit(2);
  }
  return { id, doc: JSON.parse(readFileSync(path, "utf8")) };
});

const merged = mergeTokenDocs(sources);
const out = join(root, "extractions", slug);
mkdirSync(out, { recursive: true });

// The merged document must still pass the contract before it is written.
const check = validateTokens(merged.tokens);
const problems = [...check.schemaErrors, ...check.issues.map((i) => i.message)];
if (problems.length) {
  console.error(`merged tokens fail the contract:\n  ${problems.slice(0, 6).join("\n  ")}`);
  process.exit(1);
}

writeFileSync(join(out, "tokens.json"), JSON.stringify(merged.tokens, null, 2) + "\n");
writeFileSync(join(out, "tokens.css"), tokensToCss(merged.tokens as never));
writeFileSync(join(out, "DESIGN.md"), mapTokensToDesignMd(merged.tokens as never, { name: slug, sourceLabel: `${slug} (merged from ${sourceIds.join(", ")})` }));
writeFileSync(join(out, "merge.json"), JSON.stringify({ sources: sourceIds, chosen: merged.chosen }, null, 2) + "\n");

const bySource: Record<string, number> = {};
for (const c of merged.chosen) bySource[c.source] = (bySource[c.source] ?? 0) + 1;
const flat = flattenTokens(merged.tokens as never);
writeFileSync(join(out, "meta.json"), JSON.stringify({
  slug,
  source: "merge",
  sources: sourceIds,
  ok: flat.size > 0,
  tokens: flat.size,
  chosenBySource: bySource,
}, null, 2) + "\n");

console.log(`${slug}: ${merged.chosen.length} tokens merged from ${sourceIds.join(" + ")}`);
console.log(`  ${Object.entries(bySource).map(([s, n]) => `${s}: ${n}`).join(" · ")}`);
