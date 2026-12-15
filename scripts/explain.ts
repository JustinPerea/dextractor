// Token inspector: print one token's value, provenance and reason_kind from the
// active extraction. This is the `npm run explain` view plan 3.2 names.
//
//   tsx scripts/explain.ts component.button.fill.primary [--slug justinperea]

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { flattenTokens, resolveToken, EXT, type TokenDoc } from "../generator/contract/tokens.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const path = process.argv[2];
if (!path) {
  console.error("usage: tsx scripts/explain.ts <token.path> [--slug justinperea]");
  process.exit(2);
}
const slugIdx = process.argv.indexOf("--slug");
const slug = slugIdx >= 0 ? process.argv[slugIdx + 1] : "justinperea";

// A fresh clone has no extractions/ yet (it is gitignored), so fall back to the
// shipped example document instead of crashing on a path that does not exist.
let sourcePath = join(root, "extractions", slug, "tokens.json");
let sourceLabel = slug;
if (!existsSync(sourcePath)) {
  const example = join(root, "spec/examples/tokens.example.json");
  if (!existsSync(example)) {
    console.error(`no extraction ${slug} and no spec/examples/tokens.example.json; run an extraction first (npm run demo:extract or npm run extract:site -- <url> <slug>)`);
    process.exit(1);
  }
  sourcePath = example;
  sourceLabel = "spec/examples/tokens.example.json";
  console.log(`(no extractions/${slug}/tokens.json yet; showing the shipped example document)`);
}
const doc = JSON.parse(readFileSync(sourcePath, "utf8")) as TokenDoc;
const flat = flattenTokens(doc);
if (!flat.has(path)) {
  console.error(`no token ${path} in ${sourceLabel}`);
  process.exit(1);
}
const { token } = resolveToken(flat, path);
const ext = token.$extensions[EXT] as { reason_kind: string; provenance: { source: string; method: string; evidence: string; confidence: number; instances?: number }[]; adjusted?: unknown; use?: string; on?: string[] };
const value = token.$value as Record<string, unknown>;
const shown = typeof value === "object" && value && "hex" in value ? String(value.hex) : JSON.stringify(value);

console.log(`${path}  (${slug})`);
console.log(`  type        ${token.$type}`);
console.log(`  value       ${shown}`);
console.log(`  reason_kind ${ext.reason_kind.toUpperCase()}`);
if (ext.use) console.log(`  use         ${ext.use}${ext.on?.length ? ` on ${ext.on.join(", ")}` : ""}`);
if (ext.adjusted) console.log(`  adjusted    ${JSON.stringify(ext.adjusted)}`);
console.log(`  description ${token.$description}`);
for (const p of ext.provenance) console.log(`  provenance  ${p.method} · ${p.evidence} · confidence ${p.confidence}${p.instances !== undefined ? ` · ${p.instances} instances` : ""} · ${p.source}`);
