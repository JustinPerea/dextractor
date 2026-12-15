// Determinism, measured end to end: extract the same site twice, build and score
// each, and compare. Reports which part varies: the extraction's token values,
// or the grid's tile scores.
//
//   npm run check:determinism [url] [sourceId]
//
// Needs a running engine (npm run engine:full) and a running app (npm run dev).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const url = process.argv[2] ?? "https://justinperea.com";
const id = process.argv[3] ?? "justinperea";
const E = process.env.DEXTRACTOR_ENGINE_URL ?? "http://127.0.0.1:4317";

const tool = async (name: string, input: Record<string, unknown> = {}) => {
  const res = await fetch(`${E}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  const j = await res.json();
  if (!j.ok) throw new Error(`${name}: ${j.error}`);
  return j.result;
};

const flat = (doc: unknown): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const walk = (n: any, p: string[]) => {
    if (n && typeof n === "object" && "$value" in n) { out[p.join(".")] = n.$value; return; }
    if (n && typeof n === "object") for (const [k, v] of Object.entries(n)) if (!k.startsWith("$")) walk(v, [...p, k]);
  };
  walk(doc, []);
  return out;
};

async function runOnce(tag: string) {
  await tool("extract_source", { ref: url, sourceId: id });
  const tokens = JSON.parse(readFileSync(join(root, "extractions", id, "tokens.json"), "utf8"));
  await tool("build_system", { sources: [{ sourceId: id }] });
  await tool("generate_library");
  const grid = await tool("run_grid") as { tiles: { id: string; score: number }[] };
  const scores = Object.fromEntries(grid.tiles.map((t) => [t.id, t.score]));
  const red = grid.tiles.filter((t) => t.score > 0).length;
  console.log(`  run ${tag}: ${red} red of ${grid.tiles.length}`);
  return { tokens: flat(tokens), scores };
}

try {
  await fetch(`${E}/health`);
} catch {
  console.error?.("engine not reachable at " + E + "; start it with npm run engine:full");
  process.exit(2);
}

console.log(`determinism: ${url}`);
const a = await runOnce("A");
const b = await runOnce("B");

const tokenPaths = new Set([...Object.keys(a.tokens), ...Object.keys(b.tokens)]);
const tokenDiffs = [...tokenPaths].filter((p) => JSON.stringify(a.tokens[p]) !== JSON.stringify(b.tokens[p]));
const tileIds = new Set([...Object.keys(a.scores), ...Object.keys(b.scores)]);
const tileDiffs = [...tileIds].filter((t) => a.scores[t] !== b.scores[t]);

console.log("");
console.log(`tokens: ${tokenPaths.size - tokenDiffs.length} of ${tokenPaths.size} identical between two extractions`);
if (tokenDiffs.length) console.log(`  differ: ${tokenDiffs.slice(0, 8).join(", ")}${tokenDiffs.length > 8 ? `, +${tokenDiffs.length - 8}` : ""}`);
console.log(`tiles:  ${tileIds.size - tileDiffs.length} of ${tileIds.size} identical between the two runs`);
if (tileDiffs.length) console.log(`  differ: ${tileDiffs.map((t) => `${t} ${a.scores[t]}->${b.scores[t]}`).slice(0, 8).join(", ")}`);

const ok = tileDiffs.length === 0 && tokenDiffs.length === 0;
console.log(ok ? "\nidentical: the extraction and the grid both reproduced exactly" : "\nnot identical: the differences above are the measured drift");
process.exit(ok ? 0 : 1);
