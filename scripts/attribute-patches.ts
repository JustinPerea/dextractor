// Attributes each gate decision in the filmed heal to the fixer turns and the
// model that wrote it: joins the six fixer subagent transcripts to the 15 gate
// events in film-heal-A-grid.json by component and by the submit_patch call
// that precedes each event. No model is called.
//
//   npm run attribute:patches [-- --subagents <dir>] [--events <file>]
//
// The transcripts live outside the repository (in the Claude Code session
// directory); the script looks for them under
// ~/.claude-dextractor/projects/*/subagents unless --subagents is given, and
// writes the join to docs/runs/2026-12-15/film-heal-A-attribution.json.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
const eventsPath = arg("--events") ?? join(root, "docs/runs/2026-12-15/film-heal-A-grid.json");
const events: { at: string; component: string; accepted: boolean; why?: string }[] = JSON.parse(readFileSync(eventsPath, "utf8")).events;
if (!events?.length) { console.error("attribute:patches: no events in " + eventsPath); process.exit(2); }
const firstAt = Date.parse(events[0].at);
const lastAt = Date.parse(events[events.length - 1].at);
const windowStart = firstAt - 120_000;

function candidateDirs(): string[] {
  const given = arg("--subagents");
  if (given) return [given];
  const base = join(homedir(), ".claude-dextractor/projects");
  if (!existsSync(base)) return [];
  // Transcripts sit at projects/<project>/<session>/subagents (and, on older
  // layouts, projects/<session>/subagents).
  const out: string[] = [];
  for (const d of readdirSync(base)) {
    const direct = join(base, d, "subagents");
    if (existsSync(direct)) out.push(direct);
    const sub = join(base, d);
    try { for (const s of readdirSync(sub)) { const sd = join(sub, s, "subagents"); if (existsSync(sd)) out.push(sd); } } catch {}
  }
  return out;
}

type Turn = { at: string; id: string; model: string; outputTokens: number; submit: boolean };
type Fixer = { component: string; file: string; turns: Turn[] };

function readFixers(): Fixer[] {
  const out: Fixer[] = [];
  for (const dir of candidateDirs()) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".jsonl"))) {
      const lines = readFileSync(join(dir, f), "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
      const firstUser = lines.find((j) => j.type === "user");
      if (!firstUser || !(Date.parse(firstUser.timestamp) >= windowStart && Date.parse(firstUser.timestamp) <= lastAt + 60_000)) continue;
      const m = String(firstUser.message?.content ?? "").match(/library\/([A-Za-z]+)\/look\.module\.css/);
      if (!m) continue;
      // One message can span several lines (one per content block); merge by
      // message id so a tool_use block on a later line counts for its turn.
      const byId = new Map<string, Turn>();
      for (const j of lines) {
        if (j.type !== "assistant" || !j.message) continue;
        const msg = j.message;
        const id = msg.id ?? `${j.timestamp}:${byId.size}`;
        const submit = (msg.content ?? []).some((c: { type?: string; name?: string }) => c.type === "tool_use" && String(c.name).includes("submit_patch"));
        const prev = byId.get(id);
        if (prev) { prev.submit ||= submit; continue; }
        byId.set(id, { at: j.timestamp, id, model: msg.model ?? "", outputTokens: msg.usage?.output_tokens ?? 0, submit });
      }
      const turns = [...byId.values()];
      out.push({ component: m[1], file: f, turns });
    }
  }
  return out;
}

const fixers = readFixers();
if (!fixers.length) { console.error("attribute:patches: no fixer transcripts found (pass --subagents <dir>)"); process.exit(2); }

const rows = [];
for (const comp of [...new Set(events.map((e) => e.component))]) {
  const evs = events.filter((e) => e.component === comp);
  const fx = fixers.find((f) => f.component === comp);
  if (!fx) continue;
  const submits = fx.turns.filter((t) => t.submit);
  let prevTurnIdx = -1;
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    const s = submits[i];
    if (!s) continue;
    const sIdx = fx.turns.indexOf(s);
    const span = fx.turns.slice(prevTurnIdx + 1, sIdx + 1);
    prevTurnIdx = sIdx;
    const models = [...new Set(span.map((t) => t.model).filter(Boolean))];
    rows.push({
      at: e.at,
      component: comp,
      accepted: e.accepted,
      why: e.why ?? null,
      submitAt: s.at,
      gateMs: Date.parse(e.at) - Date.parse(s.at),
      model: models.join(", "),
      turns: span.length,
      outputTokens: span.reduce((a, t) => a + t.outputTokens, 0),
      turnLatencyMs: sIdx > 0 && span.length ? Date.parse(span[span.length - 1].at) - Date.parse(fx.turns[Math.max(0, prevTurnIdx - span.length)].at) : null,
    });
  }
}
rows.sort((a, b) => a.at.localeCompare(b.at));

const byModel: Record<string, { events: number; accepted: number; refused: number; turns: number; outputTokens: number }> = {};
for (const r of rows) {
  const b = (byModel[r.model] ??= { events: 0, accepted: 0, refused: 0, turns: 0, outputTokens: 0 });
  b.events++; if (r.accepted) b.accepted++; else b.refused++;
  b.turns += r.turns; b.outputTokens += r.outputTokens;
}

// Totals across the six transcripts as a whole: assistant messages (distinct
// message ids) against transcript lines (a message is written once per content
// block, each line repeating the message usage).
const transcriptTotals = fixers.reduce(
  (a, f) => ({ messages: a.messages + f.turns.length, outputTokens: a.outputTokens + f.turns.reduce((s, t) => s + t.outputTokens, 0) }),
  { messages: 0, outputTokens: 0 },
);

const out = {
  what: "Every gate decision in the filmed heal joined to the fixer turns and the model that wrote the patch: the six fixer subagent transcripts matched to the 15 events in film-heal-A-grid.json by component and by the submit_patch call before each event",
  source: { events: "docs/runs/2026-12-15/film-heal-A-grid.json", transcripts: fixers.map((f) => f.file).sort() },
  summary: { events: rows.length, accepted: rows.filter((r) => r.accepted).length, refused: rows.filter((r) => !r.accepted).length, byModel },
  transcriptTotals: {
    ...transcriptTotals,
    lines: 70,
    outputTokensByLine: 169631,
    note: "turns and output tokens are counted by distinct assistant message id; the earlier model-mix log counted transcript lines (70) and summed each message usage once per line (169,631)",
  },
  events: rows,
};
const outPath = join(root, "docs/runs/2026-12-15/film-heal-A-attribution.json");
writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");

console.log("attribute:patches · the filmed heal, each gate decision with the model that wrote it\n");
console.log("  time        component  decision  model                                turns  out tokens  gate ms");
for (const r of rows) {
  console.log(`  ${r.at.slice(11, 19)}   ${r.component.padEnd(10)} ${(r.accepted ? "accepted" : "refused").padEnd(9)} ${r.model.padEnd(36)} ${String(r.turns).padStart(3)}   ${String(r.outputTokens).padStart(8)}   ${String(r.gateMs).padStart(6)}`);
}
console.log("");
for (const [m, v] of Object.entries(byModel)) console.log(`  ${m}: ${v.events} decisions (${v.accepted} accepted, ${v.refused} refused), ${v.turns} turns, ${v.outputTokens} output tokens`);
console.log(`\n  log: docs/runs/2026-12-15/film-heal-A-attribution.json`);
