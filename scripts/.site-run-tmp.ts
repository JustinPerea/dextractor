// Run the real pipeline for one site and print the numbers. Read-only on the web.
import { writeFileSync, mkdirSync } from "node:fs";
const [ref, id] = process.argv.slice(2);
const E = "http://127.0.0.1:4317";
const tool = async (name: string, input: any = {}) => {
  const r = await fetch(`${E}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  const j = await r.json();
  if (!j.ok) throw new Error(`${name}: ${j.error}`);
  return j.result;
};
const t0 = Date.now();
const ex = await tool("extract_source", { ref, sourceId: id });
const tEx = Date.now() - t0;
await tool("build_system", { sources: [{ sourceId: id }] });
const tBuild = Date.now() - t0;
await tool("generate_library");
const tGen = Date.now() - t0;
const g = await tool("run_grid");
const tGrid = Date.now() - t0;
const red = g.tiles.filter((t: any) => t.score > 0);
console.log(JSON.stringify({ id, ok: ex.summary?.ok, tokens: ex.summary?.tokens, polarity: ex.summary?.polarity, density: ex.summary?.density, extractMs: tEx, buildMs: tBuild - tEx, generateMs: tGen - tBuild, gridMs: tGrid - tGen, red: red.length, total: g.total, redTiles: red.map((t: any) => t.id) }, null, 1));
