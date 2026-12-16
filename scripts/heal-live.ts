// The optional live heal: a Fireworks model writes fresh fixer rounds from the
// real defect packets, and every patch it writes goes through the engine's gate
// (G1-G5, anti-cheat, Vite build, fidelity, tile recheck). No Claude Code
// session and no key of the project's: it uses YOUR Fireworks API key.
//
//   FIREWORKS_API_KEY=fw_... npm run heal:live [-- --model accounts/fireworks/models/deepseek-v4p1-flash-1214]
//       [--rounds 3] [--budget-tokens 60000] [--max-tokens 3000] [--rows Button,TextField]
//
// It loops the way a real fixer does: when the gate refuses a patch, the next
// attempt for that row carries the gate's refusal reason and the look file as
// it stands; when a reply has no parsable hunks (cut off, or prose with no JSON
// array), the next attempt says so and asks for one or two small hunks only.
// It stops when the grid is green, when every failing row has used its rounds
// (--rounds, default 3 per row), or when the token budget is spent
// (--budget-tokens, default 60000 input + output tokens across all calls).
//
// It costs your Fireworks account: one chat-completion request per failing row
// per round. At the DeepSeek V4.1 Flash standard list prices published at build
// time ($1.20 per 1M input, $4.80 per 1M output) a typical run is a few cents
// and a full 60,000-token budget is at most about 30 cents; check your
// account's rates. It also makes one page load to justinperea.com (no key) and
// restores the clone when it finishes.
//
// The no-key judge path is unchanged: every demo:* and check:* command runs
// without a key and without model calls.
//
// Never prints the key. Log: docs/runs/<date>/heal-live.json.
import { OUT_OF_CREDITS, fireworksHttpError, isOutOfCredits } from "../generator/fireworks.ts";
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const arg = (name: string, def?: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : def; };
const REF = arg("--ref", "https://justinperea.com")!;
const SLUG = arg("--source", "justinperea")!;
const TRANSPORT = arg("--transport", "chat")!; // "chat": Fireworks chat completions with your key; "messages": Anthropic-style /v1/messages (router aliases)
const MODEL = arg("--model", TRANSPORT === "messages" ? "auto" : "accounts/fireworks/models/deepseek-v4p1-flash-1214")!;
const MAX_TOKENS = Number(arg("--max-tokens", "3000"));
// Per-row output caps: --row-max-tokens TextField=8000,Select=6000
const ROW_MAX = new Map((arg("--row-max-tokens", "") ?? "").split(",").map((x) => x.trim()).filter(Boolean).map((x) => x.split("=")).map(([k, v]) => [k.trim(), Number(v)] as [string, number]));
const ROUNDS = Math.max(1, Number(arg("--rounds", "3")));
const BUDGET = Math.max(1000, Number(arg("--budget-tokens", "60000")));
const ROWS_ARG = (arg("--rows", "") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const LIBRARY = arg("--library");
const FIXPACK_DIR = arg("--fixpack-dir");
const BASE_FIXPACK = arg("--base-fixpack"); // replay an existing fixpack through the gate first, then heal what is left
const BASE = (process.env.FIREWORKS_BASE_URL ?? "https://api.fireworks.ai/inference").replace(/\/+$/, "");
const KEY = process.env.FIREWORKS_API_KEY ?? "";
const COST_NOTE = `one Fireworks request per failing row per round, up to ${ROUNDS} rounds per row, stopped early when the grid is green or ${BUDGET.toLocaleString("en-US")} tokens (input + output, --budget-tokens) are spent; at the DeepSeek V4.1 Flash standard list prices published at build time ($1.20 per 1M input, $4.80 per 1M output) a typical run is a few cents and a full budget is at most about 30 cents; check your account's rates`;

if (!KEY) {
  console.error(`dextractor heal:live · the optional live heal

This command needs YOUR OWN Fireworks API key, set as FIREWORKS_API_KEY:
  FIREWORKS_API_KEY=<your key> npm run heal:live

It asks a Fireworks model to write fresh fixer rounds from the real defect packets and submits every patch to the gate.
What it costs you: ${COST_NOTE}.
What it needs: a Fireworks API key from https://fireworks.ai (Account > API keys) with access to ${MODEL} (pass --model to choose another Fireworks chat model).
What runs without a key: every demo:* and check:* command, including npm run demo:extract and npm run check:judge -- --core.`);
  process.exit(2);
}
if (!["chat", "messages"].includes(TRANSPORT)) { console.error("heal:live: --transport must be chat or messages"); process.exit(2); }

type Hunk = { old: string; new: string; reason: string };
function parseHunks(text: string): Hunk[] | null {
  const candidates: string[] = [text.trim()];
  for (const m of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)) candidates.push(m[1].trim());
  const first = text.indexOf("["); const last = text.lastIndexOf("]");
  if (first >= 0 && last > first) candidates.push(text.slice(first, last + 1));
  for (const c of candidates) {
    try {
      const j = JSON.parse(c);
      if (!Array.isArray(j) || !j.length) continue;
      const hunks = j.filter((h) => h && typeof h.old === "string" && typeof h.new === "string").map((h) => ({ old: h.old, new: h.new, reason: typeof h.reason === "string" ? h.reason : "live fixer" }));
      if (hunks.length) return hunks;
    } catch {}
  }
  return null;
}

const children: ChildProcess[] = [];
const stop = (code = 0): never => {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
  process.exit(code);
};
function freePort(): number { const srv = createServer(); srv.listen(0); const p = (srv.address() as { port: number }).port; srv.close(); return p; }
async function waitFor(url: string, what: string, ms = 180000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  throw new Error(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

type CallResult = { served: string; inputTokens: number; outputTokens: number; ms: number; firstByteMs?: number; stop?: string; text: string };
async function callModel(system: string, user: string, maxTokens: number = MAX_TOKENS): Promise<CallResult> {
  const t0 = performance.now();
  if (TRANSPORT === "chat") {
    const res = await fetch(`${BASE}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, temperature: 0, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    });
    const body = await res.text();
    if (!res.ok) throw fireworksHttpError("Fireworks", res.status, body);
    const j = JSON.parse(body) as { model?: string; choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    return { served: j.model ?? MODEL, inputTokens: j.usage?.prompt_tokens ?? 0, outputTokens: j.usage?.completion_tokens ?? 0, ms: Math.round(performance.now() - t0), stop: j.choices?.[0]?.finish_reason, text: j.choices?.[0]?.message?.content ?? "" };
  }
  // messages transport: an Anthropic-style /v1/messages endpoint (for a Nexus router alias such as "auto")
  const res = await fetch(`${BASE}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-fireworks-api-key": KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, stream: true, system, messages: [{ role: "user", content: user }] }),
  });
  if (!res.ok || !res.body) throw fireworksHttpError("Fireworks", res.status, res.ok ? "" : await res.text().catch(() => ""));
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = "", text = "", served = "", out = 0, inp = 0, firstByte = 0, stopReason = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!firstByte && value?.length) firstByte = performance.now() - t0;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim(); if (data === "[DONE]") continue;
      let ev: { type?: string; model?: string; delta?: { type?: string; text?: string; stop_reason?: string }; message?: { model?: string; usage?: { input_tokens?: number } }; usage?: { output_tokens?: number } };
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.type === "message_start") { served = ev.message?.model ?? ""; inp = ev.message?.usage?.input_tokens ?? inp; }
      if (ev.type === "content_block_delta" && ev.delta?.text) text += ev.delta.text;
      if (ev.type === "message_delta") { out = ev.usage?.output_tokens ?? out; stopReason = ev.delta?.stop_reason ?? stopReason; }
    }
  }
  return { served, inputTokens: inp, outputTokens: out, ms: Math.round(performance.now() - t0), firstByteMs: Math.round(firstByte), stop: stopReason, text };
}

const SYSTEM = "You are a Dextractor fixer subagent. You receive a defect packet for one look file (a CSS module) and the file's current text. Reply with a JSON array of hunks: [{\"old\": \"...\", \"new\": \"...\", \"reason\": \"...\"}]. Each hunk's old text must occur exactly once in the file. Keep the reply small: one or two hunks, each replacing only the lines that change (old and new are short excerpts, never the whole file); no prose before or after the JSON array. Use only reference tokens (var(--ref-*), var(--semantic-*), var(--component-*)); no literal values. No doubled selectors, no :global, no @import, no !important. A selector that uses [data-force-state=\"hover\"], [data-force-state=\"pressed\"], [data-force-state=\"focus-visible\"] or [data-force-state=\"disabled\"] must be paired with the real pseudo-class (:hover, :active, :focus-visible, :disabled) in the SAME selector list: the list must contain a selector with that pseudo-class (an attribute like [data-disabled] does not count). For the Checkbox disabled state add `.box:disabled` to the same list as `.box[data-disabled]` and `.root[data-force-state=\"disabled\"] .box`; for a label add `.root:disabled .label`. Motion rules: every transition must be `transition: <property> var(--ref-motion-duration-fast) var(--ref-motion-easing-standard)` or the normal duration token (M1), and under prefers-reduced-motion: reduce every transition and animation must be off: add one block `@media (prefers-reduced-motion: reduce) { .part { transition: none; } }` (and `animation: none;` for an animation) for each part that transitions or animates (M2). FIDELITY_PIXELS: the rendered size of every Rest instance is frozen — a patch that changes the height or width of any Rest instance, even by 1 px, is refused FIDELITY_PIXELS. To fix the 200% zoom tile without growing Rest, let the field shrink instead of widening it: put `min-width: 0` on `.root` so the flex item can shrink below its content's intrinsic width; do not add `width: 100%` or a box-sizing change that alters the control's size at Rest; let long text wrap (`overflow-wrap: anywhere` or `white-space: normal` on the label and help); and use `min-height` instead of a fixed height only where the Rest height stays the same. Do not change the Rest instance's height, colours, radius, font family, size or weight (G5 invariants): use min-height rather than height, and keep the .root element's colours, radius and type as they are. Reply with the JSON array only.";

type Attempt = { row: string; round: number; attempt: number; served: string; inputTokens: number; outputTokens: number; ms: number; hunks: number; accepted: boolean; why?: string; tilesBefore?: number; tilesAfter?: number; recheckMs?: number; feedback?: string; reply?: string; patch?: Hunk[] };

async function main(): Promise<void> {
  console.log("dextractor heal:live · a Fireworks model writes fresh fixer rounds; the gate decides every patch\n");
  console.log(`  model      ${MODEL} (${TRANSPORT === "chat" ? "Fireworks chat completions" : "Anthropic-style /v1/messages"}) at ${BASE}`);
  console.log(`  limits     up to ${ROUNDS} rounds per row · token budget ${BUDGET.toLocaleString("en-US")} (input + output) · max_tokens ${MAX_TOKENS} per call${ROW_MAX.size ? ` (per-row: ${[...ROW_MAX.entries()].map(([k, v]) => `${k} ${v}`).join(", ")})` : ""}`);
  console.log(`  cost       your Fireworks key: ${COST_NOTE}`);
  console.log("");

  const appPort = freePort(); const appUrl = `http://127.0.0.1:${appPort}`;
  children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
  await waitFor(appUrl, "the app");
  const enginePort = freePort(); const engineUrl = `http://127.0.0.1:${enginePort}`;
  children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: "ignore", detached: true }));
  await waitFor(`${engineUrl}/health`, "the engine");
  const tool = async (name: string, input: Record<string, unknown> = {}) => {
    const res = await fetch(`${engineUrl}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
    const j = await res.json();
    if (!j.ok) throw new Error(`${name}: ${j.error}`);
    return j.result;
  };

  if (LIBRARY) {
    await tool("extract_source", { ref: REF, sourceId: SLUG });
    await tool("build_system", { sources: [{ sourceId: SLUG }] });
  }
  await tool("generate_library");
  if (LIBRARY) {
    execFileSync("npx", ["tsx", "scripts/adapter.ts", "mount", LIBRARY], { cwd: root, stdio: "ignore" });
    await fetch(`${engineUrl}/reload`, { method: "POST" });
    await new Promise((r) => setTimeout(r, 3000));
  }
  const pass1 = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
  const red = (tiles: { score: number }[]) => tiles.filter((t) => t.score > 0).length;
  console.log(`  pass 1     ${pass1.total} tiles · ${pass1.total - red(pass1.tiles)} green · ${red(pass1.tiles)} red`);
  if (BASE_FIXPACK) {
    // Start from the state an existing fixpack heals to (each file replayed
    // through the same gate), then heal what is still red.
    let baseAcc = 0, baseRef = 0;
    for (const row of existsSync(BASE_FIXPACK) ? (await import("node:fs")).readdirSync(BASE_FIXPACK).filter((f: string) => f.endsWith(".css")).map((f: string) => f.slice(0, -4)) : []) {
      const file = join(root, "app/src/generated/library", row, "look.module.css");
      if (!existsSync(file)) continue;
      const before = readFileSync(file, "utf8");
      const after = readFileSync(join(BASE_FIXPACK, `${row}.css`), "utf8");
      if (before === after) continue;
      const out = (await tool("submit_patch", { file, hunks: [{ old: before, new: after, reason: `replay of the accepted fix for ${row}` }] })) as { accepted: boolean; why?: string };
      if (out.accepted) baseAcc++; else { baseRef++; console.log(`  base       ${row.padEnd(10)} refused: ${String(out.why ?? "").slice(0, 90)}`); }
    }
    const g = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
    console.log(`  base       ${baseAcc} accepted, ${baseRef} refused · ${g.total} tiles · ${g.total - red(g.tiles)} green · ${red(g.tiles)} red`);
  }

  const failingRows = [...new Set(pass1.tiles.filter((t) => t.score > 0).map((t) => t.id.split("@")[0]))].filter((r) => existsSync(join(root, "app/src/generated/library", r, "look.module.css")));
  const rows = ROWS_ARG.length ? ROWS_ARG : failingRows;
  console.log(`  rows       ${rows.join(", ")}\n`);

  const attempts: Attempt[] = [];
  const lastOutcome = new Map<string, { kind: "refused"; why: string } | { kind: "nohunks" }>();
  const used = new Map<string, number>();
  const roundsLog: { round: number; calls: number; inputTokens: number; outputTokens: number; accepted: number; refused: number; withoutHunks: number; red: number; green: number }[] = [];
  let inTok = 0, outTok = 0, calls = 0;
  const spent = () => inTok + outTok;
  let redNow = red(pass1.tiles);

  let outOfCredits = false;
  for (let round = 1; round <= ROUNDS && redNow > 0 && spent() < BUDGET && !outOfCredits; round++) {
    console.log(`  round ${round}`);
    let rCalls = 0, rIn = 0, rOut = 0, rAcc = 0, rRef = 0, rNo = 0;
    for (const row of rows) {
      if (redNow === 0) break;
      if (spent() >= BUDGET) { console.log(`  budget     spent (${spent().toLocaleString("en-US")} of ${BUDGET.toLocaleString("en-US")} tokens); stopping`); break; }
      if ((used.get(row) ?? 0) >= ROUNDS) continue;
      const file = join(root, "app/src/generated/library", row, "look.module.css");
      if (!existsSync(file)) continue;
      const look = readFileSync(file, "utf8");
      const packet = await tool("get_defects", { file });
      const defects = packetDefects(packet);
      if (!defects) continue; // nothing left to ask about this row
      const prior = lastOutcome.get(row);
      let feedback: string | undefined;
      let ask: string;
      if (!prior) ask = "Reply with the JSON array of hunks only.";
      else if (prior.kind === "refused") { feedback = `refusal: ${prior.why.slice(0, 160)}`; ask = `Your previous patch for this row was REFUSED by the gate: ${prior.why}\nThe look file below is the current file (the refused patch was reverted). Fix the cause of the refusal and reply with a corrected JSON array of one or two small hunks only.`; }
      else { feedback = "no parsable hunks"; ask = "Your previous reply was cut off or contained no JSON array. Reply with ONLY the JSON array of one or two small hunks (short old/new excerpts that occur once in the file, and a reason each), no prose, and stay under about 1,200 tokens."; }
      const user = `Defect packet:\n${JSON.stringify(packet)}\n\nLook file (${row}/look.module.css):\n${look}\n\n${ask}`;
      const attemptNo = (used.get(row) ?? 0) + 1;
      used.set(row, attemptNo);
      try {
        const r = await callModel(SYSTEM, user, ROW_MAX.get(row) ?? MAX_TOKENS);
        calls++; rCalls++; inTok += r.inputTokens; outTok += r.outputTokens; rIn += r.inputTokens; rOut += r.outputTokens;
        const hunks = parseHunks(r.text);
        const tok = `${r.inputTokens} in / ${r.outputTokens} out tokens · ${r.ms} ms`;
        if (!hunks) {
          rNo++;
          lastOutcome.set(row, { kind: "nohunks" });
          const cut = r.stop === "max_tokens" ? ` (cut off at max_tokens ${ROW_MAX.get(row) ?? MAX_TOKENS})` : "";
          console.log(`  ${row.padEnd(10)} ${r.served} · ${tok} · no parsable hunks${cut}${feedback ? ` · after ${feedback}` : ""}`);
          attempts.push({ row, round, attempt: attemptNo, served: r.served, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ms: r.ms, hunks: 0, accepted: false, why: `no parsable hunks${cut}`, feedback, reply: r.text.slice(0, 8000) });
          continue;
        }
        const gate = (await tool("submit_patch", { file, hunks })) as { accepted: boolean; why?: string; tilesBefore?: Record<string, number>; tilesAfter?: Record<string, number>; recheckMs?: number };
        const before = gate.tilesBefore ? red(Object.values(gate.tilesBefore).map((score) => ({ score }))) : undefined;
        const after = gate.tilesAfter ? red(Object.values(gate.tilesAfter).map((score) => ({ score }))) : undefined;
        if (gate.accepted) {
          rAcc++;
          if (after !== undefined) redNow = after;
          lastOutcome.delete(row);
          if (FIXPACK_DIR) { mkdirSync(FIXPACK_DIR, { recursive: true }); writeFileSync(join(FIXPACK_DIR, `${row}.css`), readFileSync(file, "utf8")); }
          console.log(`  ${row.padEnd(10)} ${r.served} · ${tok} · ${hunks.length} hunk${hunks.length === 1 ? "" : "s"} (${defects} defects) · gate ACCEPTED · red ${before} → ${after} · recheck ${gate.recheckMs} ms${feedback ? ` · after ${feedback}` : ""}`);
          attempts.push({ row, round, attempt: attemptNo, served: r.served, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ms: r.ms, hunks: hunks.length, accepted: true, tilesBefore: before, tilesAfter: after, recheckMs: gate.recheckMs, feedback, patch: hunks, reply: r.text.slice(0, 8000) });
        } else {
          rRef++;
          const why = String(gate.why ?? "");
          lastOutcome.set(row, { kind: "refused", why });
          console.log(`  ${row.padEnd(10)} ${r.served} · ${tok} · ${hunks.length} hunk${hunks.length === 1 ? "" : "s"} (${defects} defects) · gate REFUSED: ${why.slice(0, 130)}${feedback ? ` · after ${feedback}` : ""}`);
          attempts.push({ row, round, attempt: attemptNo, served: r.served, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ms: r.ms, hunks: hunks.length, accepted: false, why, feedback, patch: hunks, reply: r.text.slice(0, 8000) });
        }
        for (const h of hunks) console.log(`               · ${String(h.reason).slice(0, 100)}`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (isOutOfCredits(e)) {
          // No credits: stop every model call now; a retry would be refused the same way.
          console.log(`  ${row.padEnd(10)} ${msg}`);
          attempts.push({ row, round, attempt: attemptNo, served: "", inputTokens: 0, outputTokens: 0, ms: 0, hunks: 0, accepted: false, why: "Fireworks refused: out of credits (HTTP 402)", feedback });
          outOfCredits = true;
          break;
        }
        console.log(`  ${row.padEnd(10)} request failed: ${msg.slice(0, 160)}`);
        lastOutcome.set(row, { kind: "nohunks" });
        attempts.push({ row, round, attempt: attemptNo, served: "", inputTokens: 0, outputTokens: 0, ms: 0, hunks: 0, accepted: false, why: msg.slice(0, 200), feedback });
      }
    }
    // Rescore after each round so the summary and the green stop use the grid.
    const g = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
    redNow = red(g.tiles);
    roundsLog.push({ round, calls: rCalls, inputTokens: rIn, outputTokens: rOut, accepted: rAcc, refused: rRef, withoutHunks: rNo, red: redNow, green: g.total - redNow });
    console.log(`  round ${round} summary: ${rCalls} call${rCalls === 1 ? "" : "s"} · ${rIn} in / ${rOut} out tokens · ${rAcc} accepted · ${rRef} refused · ${rNo} without hunks · grid ${g.total - redNow} green, ${redNow} red\n`);
  }

  const end = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
  redNow = red(end.tiles);
  const accepted = attempts.filter((a) => a.accepted).length;
  const refused = attempts.filter((a) => !a.accepted && a.hunks > 0).length;
  const withoutHunks = attempts.filter((a) => a.hunks === 0).length;
  const est = (inTok * 1.2 + outTok * 4.8) / 1_000_000;
  const stopReason = outOfCredits ? "Fireworks refused: out of credits (HTTP 402)" : redNow === 0 ? "grid green" : spent() >= BUDGET ? "token budget spent" : "rounds per row used";
  console.log(`  ${accepted} accepted, ${refused} refused, ${withoutHunks} without hunks across ${calls} model call${calls === 1 ? "" : "s"} in ${roundsLog.length} round${roundsLog.length === 1 ? "" : "s"} (stopped: ${stopReason})`);
  console.log(`  final      ${end.total} tiles · ${end.total - redNow} green · ${redNow} red`);
  console.log(`  tokens     ${inTok} input, ${outTok} output (${spent().toLocaleString("en-US")} of ${BUDGET.toLocaleString("en-US")} budget) · about $${est.toFixed(3)} at DeepSeek V4.1 Flash standard list prices`);

  // A run that got no reply at all (out of credits before the first answer)
  // writes no log, so it cannot overwrite a recorded run with an empty one.
  if (calls === 0) console.log("  log        not written: no model replied, nothing to record");
  else {
    const now = new Date();
    const outDir = join(root, "docs/runs", now.toISOString().slice(0, 10));
    mkdirSync(outDir, { recursive: true });
    // The redacted transcript: every reply the model returned, with the model
    // served, tokens, latency and the hunks it contained. No key or header is
    // recorded. npm run replay:nexus submits these hunks to the same gate with
    // no model call.
    writeFileSync(join(outDir, "heal-live-transcript.json"), JSON.stringify({
      what: "Redacted transcript of the recorded heal:live run: every reply the Fireworks model returned through Nexus, with the model served, token counts, latency and the hunks it contained",
      at: now.toISOString(), transport: TRANSPORT, model: MODEL,
      note: "No API key or request header is recorded. Each entry is one model reply. npm run replay:nexus replays the parsed hunks of each reply through the same gate, in this order, with no model call.",
      attempts: attempts.map((a, i) => ({ n: i + 1, round: a.round, attempt: a.attempt, row: a.row, served: a.served, inputTokens: a.inputTokens, outputTokens: a.outputTokens, ms: a.ms, hunks: a.hunks, accepted: a.accepted, why: a.why, patch: a.patch ?? [], reply: a.reply ?? "" })),
    }, null, 2) + "\n");
    writeFileSync(join(outDir, "heal-live.json"), JSON.stringify({
      what: "heal:live — a Fireworks model wrote fresh fixer rounds from the real defect packets, feeding each gate refusal and empty answer back to the model, and every patch went through the engine's gate",
      at: now.toISOString(),
      transport: TRANSPORT, model: MODEL, base: BASE,
      limits: { roundsPerRow: ROUNDS, budgetTokens: BUDGET, maxTokensPerCall: MAX_TOKENS, rowMaxTokens: Object.fromEntries(ROW_MAX) },
      pass1: { total: pass1.total, red: red(pass1.tiles) },
      rounds: roundsLog,
      attempts,
      summary: { accepted, refused, withoutHunks, calls, rounds: roundsLog.length, stopReason, redBefore: red(pass1.tiles), redAfter: redNow, inputTokens: inTok, outputTokens: outTok, tokensSpent: spent(), estimatedCostUsdAtListPrice: Number(est.toFixed(4)) },
      note: "The no-key judge path is unchanged: demo:* and check:* make no model calls. This log carries no key or headers. Input token counts are as the endpoint reports them; a cached prefix can show as 1 input token.",
    }, null, 2) + "\n");

  }
  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  const until = Date.now() + 5000;
  while (Date.now() < until) { try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; } await new Promise((r) => setTimeout(r, 150)); }
  await new Promise((r) => setTimeout(r, 300));
  try { if (LIBRARY) execFileSync("npx", ["tsx", "scripts/adapter.ts", "unmount"], { cwd: root, stdio: "ignore" }); execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored   " + RESTORE.join(", ")); } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  if (outOfCredits) console.log(`\n  ${OUT_OF_CREDITS}`);
  stop(outOfCredits ? 3 : accepted > 0 ? 0 : 1);
}

function packetDefects(packet: unknown): number {
  const p = packet as { defects?: unknown[] } | undefined;
  return Array.isArray(p?.defects) ? p.defects.length : 0;
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
