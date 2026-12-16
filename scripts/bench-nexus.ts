// Benchmarks the Fireworks Nexus router on the shape of a real fixer turn:
// a defect packet in, a long streaming answer out. Same prompt, one request
// per alias per round: `firerouter`, `auto` and `nexus` (the three router
// aliases this account's plan includes). The router picks the model per
// request, so the comparison is paired: each round's three requests are
// adjacent in time, their order rotates every round to balance order effects,
// and the analysis compares samples served by the same model (and, within
// one alias, different models) so model mix and drift do not decide the result.
//
//   npm run bench:nexus [-- --rounds 8] [--out bench-nexus-paired.json]
//
// It reads the key and the base URL from the Nexus profile settings
// ($NEXUS_SETTINGS or ~/.claude-dextractor/settings.json) and never prints
// either. Output: per-request timings and tokens per second, the served model
// ID, and a JSON log in docs/runs/<date>/<out>.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const settingsPath = process.env.NEXUS_SETTINGS ?? join(process.env.HOME ?? "", ".claude-dextractor/settings.json");
const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
const env: Record<string, string> = settings.env ?? {};
const base = (env.ANTHROPIC_BASE_URL ?? "").replace(/\/+$/, "");
const headers: Record<string, string> = {};
for (const line of String(env.ANTHROPIC_CUSTOM_HEADERS ?? "").split(/\r?\n/)) {
  const i = line.indexOf(":");
  if (i > 0) headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}
if (!base || !Object.keys(headers).length) {
  console.error("bench:nexus: no base URL or key header in the Nexus profile settings");
  process.exit(2);
}

const rounds = Number(process.argv[process.argv.indexOf("--rounds") + 1] || 3);
const outName = process.argv[process.argv.indexOf("--out") + 1] && process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : "bench-nexus.json";
const ALIASES = ["firerouter", "auto", "nexus"] as const;

// A real fixer-shaped prompt: the pass-1 look file of Button and its defect
// packet from the justinperea.com run, and the instruction the fixer gets.
const look = readFileSync(join(root, "app/src/generated/library/Button/look.module.css"), "utf8");
const pass1 = JSON.parse(readFileSync(join(root, "docs/runs/2026-12-15/pass1-justinperea.json"), "utf8"));
const buttonFindings = Object.entries(pass1.tiles ?? {}).filter(([id, t]: [string, any]) => id.startsWith("Button@") && t.score > 0).map(([id, t]: [string, any]) => ({ tile: id, findings: t.findings }));
const packet = JSON.stringify(buttonFindings, null, 1).slice(0, 12000);
const system = "You are a Dextractor fixer subagent. You receive a defect packet for one look file (CSS module) and must reply with a JSON array of hunks {old, new, reason}. Use only reference tokens (var(--ref-*), var(--semantic-*), var(--component-*)); never literals. No doubled selectors, no :global, no @import.";
const user = `Defect packet (pass 1, justinperea.com):\n${packet}\n\nLook file as it stands:\n${look}\n\nReply with the hunks JSON only, and after it a short note on each fix.`;

type Sample = { round: number; order: number; alias: string; served: string; firstByteMs: number; totalMs: number; outputTokens: number; inputTokens: number; tokPerSec: number; stop: string };

async function once(alias: string, round: number, order: number): Promise<Sample> {
  const body = { model: alias, max_tokens: 3000, stream: true, system, messages: [{ role: "user", content: user }] };
  const t0 = performance.now();
  const res = await fetch(`${base}/v1/messages`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  if (!res.ok || !res.body) throw new Error(`${alias}: HTTP ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let ttft = 0;
  let served = "";
  let out = 0;
  let inp = 0;
  let stop = "";
  let chars = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!ttft && value && value.length) ttft = performance.now() - t0;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") continue;
      let ev: { type?: string; model?: string; delta?: { type?: string; text?: string; stop_reason?: string }; message?: { model?: string; usage?: { input_tokens?: number; output_tokens?: number } }; usage?: { output_tokens?: number; input_tokens?: number } };
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.type === "message_start") { served = ev.message?.model ?? ""; inp = ev.message?.usage?.input_tokens ?? 0; }
      if (ev.type === "content_block_delta" && ev.delta?.text) { chars += ev.delta.text.length; }
      if (ev.type === "message_delta") { out = ev.usage?.output_tokens ?? out; stop = ev.delta?.stop_reason ?? stop; }
    }
  }
  const total = performance.now() - t0;
  return {
    round, order, alias, served, firstByteMs: Math.round(ttft), totalMs: Math.round(total),
    outputTokens: out, inputTokens: inp,
    // Whole-request rate: the stream arrives in buffered bursts, so the gap
    // between the first chunk and the last is not the generation time.
    tokPerSec: Math.round((out / total) * 1000), stop,
  };
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

const samples: Sample[] = [];
console.log(`bench:nexus · a fixer-shaped streaming request (input ${inpEstimate()} tokens), ${rounds} round(s) × ${ALIASES.length} aliases, order rotated each round\n`);
for (let r = 0; r < rounds; r++) {
  // Rotate the order so no alias always runs first in its round.
  const order = ALIASES.map((_, i) => ALIASES[(i + r) % ALIASES.length]);
  for (let o = 0; o < order.length; o++) {
    const alias = order[o];
    try {
      const s = await once(alias, r + 1, o + 1);
      samples.push(s);
      console.log(`  r${String(s.round).padStart(2)} ${alias.padEnd(10)} served ${s.served.padEnd(32)} first byte ${String(s.firstByteMs).padStart(5)} ms · ${String(s.totalMs).padStart(6)} ms · ${String(s.outputTokens).padStart(4)} out tokens · ${String(s.tokPerSec).padStart(4)} tok/s whole request · ${s.stop}`);
    } catch (e) {
      console.log(`  r${String(r + 1).padStart(2)} ${alias.padEnd(10)} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
function inpEstimate() { return Math.round((system.length + user.length) / 4); }

const summary: Record<string, { samples: Sample[]; servedModels: string[]; medianTokPerSec: number; medianFirstByteMs: number; medianTotalMs: number; medianOutputTokens: number }> = {};
for (const alias of ALIASES) {
  const ss = samples.filter((s) => s.alias === alias);
  summary[alias] = {
    samples: ss,
    servedModels: [...new Set(ss.map((s) => s.served))],
    medianTokPerSec: median(ss.map((s) => s.tokPerSec)),
    medianFirstByteMs: median(ss.map((s) => s.firstByteMs)),
    medianTotalMs: median(ss.map((s) => s.totalMs)),
    medianOutputTokens: median(ss.map((s) => s.outputTokens)),
  };
}
// The router picks the model per request, so the comparison that means
// something is by the model that served the request.
const byServed: Record<string, { n: number; aliases: string[]; medianTokPerSec: number; medianTotalMs: number; medianOutputTokens: number; medianFirstByteMs: number }> = {};
for (const model of [...new Set(samples.map((s) => s.served))]) {
  const ss = samples.filter((s) => s.served === model);
  byServed[model] = { n: ss.length, aliases: [...new Set(ss.map((s) => s.alias))], medianTokPerSec: median(ss.map((s) => s.tokPerSec)), medianTotalMs: median(ss.map((s) => s.totalMs)), medianOutputTokens: median(ss.map((s) => s.outputTokens)), medianFirstByteMs: median(ss.map((s) => s.firstByteMs)) };
}
console.log("\n  by the model that served the request:");
for (const [model, v] of Object.entries(byServed)) console.log(`    ${model.padEnd(34)} n=${v.n} via ${v.aliases.join("/")}: median ${v.medianTokPerSec} tok/s, ${v.medianTotalMs} ms, ${v.medianOutputTokens} out tokens, first byte ${v.medianFirstByteMs} ms`);

// Served model × alias: the same model through different aliases, and the
// different models one alias serves.
type Cell = { n: number; medianTokPerSec: number; medianTotalMs: number; medianOutputTokens: number; medianFirstByteMs: number };
const cellOf = (ss: Sample[]): Cell => ({ n: ss.length, medianTokPerSec: median(ss.map((s) => s.tokPerSec)), medianTotalMs: median(ss.map((s) => s.totalMs)), medianOutputTokens: median(ss.map((s) => s.outputTokens)), medianFirstByteMs: median(ss.map((s) => s.firstByteMs)) });
const byModelAlias: Record<string, Record<string, Cell>> = {};
for (const model of [...new Set(samples.map((s) => s.served))]) {
  byModelAlias[model] = {};
  for (const alias of ALIASES) {
    const ss = samples.filter((s) => s.served === model && s.alias === alias);
    if (ss.length) byModelAlias[model][alias] = cellOf(ss);
  }
}
console.log("\n  by served model and alias:");
for (const [model, byAlias] of Object.entries(byModelAlias)) for (const [alias, c] of Object.entries(byAlias)) console.log(`    ${model.padEnd(34)} via ${alias.padEnd(10)} n=${c.n}: median ${c.medianTokPerSec} tok/s, ${c.medianTotalMs} ms, ${c.medianOutputTokens} out tokens`);

// Paired by served model: within one round the aliases run back to back, so
// pairs served by the same model differ by the alias, not by the model or by
// drift across the session.
type Pair = { round: number; model: string; a: string; b: string; aTokPerSec: number; bTokPerSec: number; ratio: number; aTotalMs: number; bTotalMs: number; aOutputTokens: number; bOutputTokens: number };
const pairs: Pair[] = [];
for (let r = 1; r <= rounds; r++) {
  const inRound = samples.filter((s) => s.round === r);
  for (const model of [...new Set(inRound.map((s) => s.served))]) {
    const ss = ALIASES.map((alias) => inRound.find((s) => s.alias === alias && s.served === model)).filter((s): s is Sample => !!s);
    for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) {
      pairs.push({ round: r, model, a: ss[i].alias, b: ss[j].alias, aTokPerSec: ss[i].tokPerSec, bTokPerSec: ss[j].tokPerSec, ratio: ss[j].tokPerSec / Math.max(1, ss[i].tokPerSec), aTotalMs: ss[i].totalMs, bTotalMs: ss[j].totalMs, aOutputTokens: ss[i].outputTokens, bOutputTokens: ss[j].outputTokens });
    }
  }
}
const pairSummary: Record<string, { n: number; medianRatio: number; medianATokPerSec: number; medianBTokPerSec: number; medianATotalMs: number; medianBTotalMs: number }> = {};
for (const p of pairs) {
  const k = `${p.model} · ${p.a} vs ${p.b}`;
  pairSummary[k] ??= { n: 0, medianRatio: 0, medianATokPerSec: 0, medianBTokPerSec: 0, medianATotalMs: 0, medianBTotalMs: 0 };
  pairSummary[k].n++;
}
for (const [k, v] of Object.entries(pairSummary)) {
  const ps = pairs.filter((p) => `${p.model} · ${p.a} vs ${p.b}` === k);
  v.medianRatio = Math.round(median(ps.map((p) => p.ratio)) * 100) / 100;
  v.medianATokPerSec = median(ps.map((p) => p.aTokPerSec));
  v.medianBTokPerSec = median(ps.map((p) => p.bTokPerSec));
  v.medianATotalMs = median(ps.map((p) => p.aTotalMs));
  v.medianBTotalMs = median(ps.map((p) => p.bTotalMs));
}
console.log("\n  paired within a round, same served model:");
if (!pairs.length) console.log("    (no round had two aliases served by the same model)");
for (const [k, v] of Object.entries(pairSummary)) console.log(`    ${k}: n=${v.n} pairs, median ${v.medianATokPerSec} vs ${v.medianBTokPerSec} tok/s (ratio ${v.medianRatio}×), median ${v.medianATotalMs} vs ${v.medianBTotalMs} ms`);

const now = new Date();
const date = now.toISOString().slice(0, 10);
const outDir = join(root, "docs/runs", date);
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, outName);
writeFileSync(outPath, JSON.stringify({
  what: "The Nexus router on a real fixer-turn shape: a defect packet in, a long streaming answer out, firerouter / auto / nexus in rotating order, paired within each round and grouped by served model",
  date: now.toISOString(),
  rounds,
  request: { shape: "streaming /v1/messages", max_tokens: 3000, input_tokens_estimate: inpEstimate(), prompt: "the Button pass-1 defect packet and look file from the justinperea.com run, and the fixer instruction" },
  aliases: ALIASES,
  note: "the router picks the model per request; compare by served model. The stream arrives in buffered bursts, so tokens per second is output tokens over the whole request time. Each round runs the three aliases back to back in a rotating order; a pair is two samples from the same round served by the same model via different aliases, with ratio = b tok/s over a tok/s.",
  summary,
  byServed,
  byModelAlias,
  pairs,
  pairSummary,
}, null, 2) + "\n");
console.log(`\n  log: docs/runs/${date}/${outName}`);
