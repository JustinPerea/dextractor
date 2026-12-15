// Model mix for a heal run: read the fixer subagent transcripts (read-only) and
// report which model served each assistant turn. The engine never self-reports
// model telemetry; this reads Claude Code's own .jsonl transcripts.
//
//   tsx scripts/model-mix.ts [--since-minutes 60]

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const sinceIdx = process.argv.indexOf("--since-minutes");
const sinceMin = sinceIdx >= 0 ? Number(process.argv[sinceIdx + 1]) : 60;
const cutoff = Date.now() - sinceMin * 60 * 1000;
const roots = [join(homedir(), ".claude-dextractor", "projects"), join(homedir(), ".claude", "projects")];

function walk(dir: string, out: string[]): void {
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return; }
  for (const e of entries) {
    const p = join(dir, e);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out);
    else if (p.endsWith(".jsonl") && p.includes("subagents") && st.mtimeMs >= cutoff) out.push(p);
  }
}

const files: string[] = [];
for (const r of roots) walk(r, files);

type Turn = { file: string; model: string; speed?: string; out?: number };
const turns: Turn[] = [];
for (const f of files) {
  const lines = readFileSync(f, "utf8").split("\n").filter(Boolean);
  for (const line of lines) {
    try {
      const j = JSON.parse(line);
      const model = j?.message?.model;
      if (j?.type === "assistant" && model) {
        turns.push({ file: f.split("/subagents/").pop() ?? f, model, speed: j?.message?.usage?.speed, out: j?.message?.usage?.output_tokens });
      }
    } catch {}
  }
}

const byModel: Record<string, number> = {};
for (const t of turns) byModel[t.model] = (byModel[t.model] ?? 0) + 1;
if (process.argv.includes("--json")) {
  const fixerTurns = turns.filter((t) => !/opus|sonnet/.test(t.model)).length;
  console.log(JSON.stringify({ sinceMinutes: sinceMin, turns: turns.length, byModel, fixerTurns, outputTokens: turns.reduce((a, t) => a + (t.out ?? 0), 0) }));
  process.exit(0);
}
console.log(`subagent transcripts modified in the last ${sinceMin} min: ${files.length}`);
console.log(`assistant turns: ${turns.length}`);
for (const [m, n] of Object.entries(byModel).sort((a, b) => b[1] - a[1])) console.log(`  ${m}: ${n} turn(s)`);
for (const f of files) {
  const ft = turns.filter((t) => t.file === (f.split("/subagents/").pop() ?? f));
  if (ft.length) console.log(`  ${f.split("/").slice(-2).join("/")}: ${ft.map((t) => t.model).join(", ")}`);
}
