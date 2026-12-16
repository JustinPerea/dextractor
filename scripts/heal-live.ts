// The optional live heal: a Fireworks model writes a fresh fixer round from the
// real defect packets, and every patch it writes goes through the engine's gate
// (G1-G5, anti-cheat, Vite build, fidelity, tile recheck). No Claude Code
// session and no key of the project's: it uses YOUR Fireworks API key.
//
//   FIREWORKS_API_KEY=fw_... npm run heal:live [-- --model accounts/fireworks/models/deepseek-v4p1-flash-1214] [--rows Button,TextField] [--max-tokens 2000]
//
// It costs your Fireworks account: one chat-completion request per failing row
// per round (six on the shipped justinperea.com library), about 3 to 4 thousand
// input tokens each (the defect packet and the look file) and up to --max-tokens
// output tokens each. At the DeepSeek V4.1 Flash standard list prices published
// at build time ($1.20 per 1M input, $4.80 per 1M output) a full six-row round
// is roughly 3 to 9 cents; check your account's rates. It also makes one page
// load to justinperea.com (no key) and restores the clone when it finishes.
//
// The no-key judge path is unchanged: every demo:* and check:* command runs
// without a key and without model calls.
//
// Never prints the key. Log: docs/runs/<date>/heal-live.json.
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
const MAX_TOKENS = Number(arg("--max-tokens", "4000"));
const ROWS_ARG = (arg("--rows", "") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const BASE = (process.env.FIREWORKS_BASE_URL ?? "https://api.fireworks.ai/inference").replace(/\/+$/, "");
const KEY = process.env.FIREWORKS_API_KEY ?? "";
const COST_NOTE = "one Fireworks request per failing row per round (6 on the shipped library), about 3 to 4 thousand input tokens each and up to " + MAX_TOKENS + " output tokens each; at the DeepSeek V4.1 Flash standard list prices published at build time ($1.20 per 1M input, $4.80 per 1M output) a six-row round is roughly 3 to 5 cents in practice and at most about 15 cents if every reply runs to the output cap; check your account's rates";

if (!KEY) {
  console.error(`dextractor heal:live · the optional live heal

This command needs YOUR OWN Fireworks API key, set as FIREWORKS_API_KEY:
  FIREWORKS_API_KEY=<your key> npm run heal:live

It asks a Fireworks model to write a fresh fixer round from the real defect packets and submits every patch to the gate.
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
async function callModel(system: string, user: string): Promise<CallResult> {
  const t0 = performance.now();
  if (TRANSPORT === "chat") {
    const res = await fetch(`${BASE}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, temperature: 0, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    });
    const body = await res.text();
    if (!res.ok) throw new Error(`Fireworks HTTP ${res.status}: ${body.slice(0, 200).replace(/fw_[A-Za-z0-9]+/g, "[redacted]")}`);
    const j = JSON.parse(body) as { model?: string; choices?: { message?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    return { served: j.model ?? MODEL, inputTokens: j.usage?.prompt_tokens ?? 0, outputTokens: j.usage?.completion_tokens ?? 0, ms: Math.round(performance.now() - t0), stop: j.choices?.[0]?.finish_reason, text: j.choices?.[0]?.message?.content ?? "" };
  }
  // messages transport: an Anthropic-style /v1/messages endpoint (for a Nexus router alias such as "auto")
  const res = await fetch(`${BASE}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-fireworks-api-key": KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, stream: true, system, messages: [{ role: "user", content: user }] }),
  });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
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

const SYSTEM = "You are a Dextractor fixer subagent. You receive a defect packet for one look file (a CSS module) and the file's current text. Reply with a JSON array of hunks: [{\"old\": \"...\", \"new\": \"...\", \"reason\": \"...\"}]. Each hunk's old text must occur exactly once in the file. Use only reference tokens (var(--ref-*), var(--semantic-*), var(--component-*)); no literal values. No doubled selectors, no :global, no @import, no !important. Reply with the JSON array only.";

async function main(): Promise<void> {
  console.log("dextractor heal:live · a Fireworks model writes a fresh fixer round; the gate decides every patch\n");
  console.log(`  model      ${MODEL} (${TRANSPORT === "chat" ? "Fireworks chat completions" : "Anthropic-style /v1/messages"}) at ${BASE}`);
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

  await tool("extract_source", { ref: REF, sourceId: SLUG });
  await tool("build_system", { sources: [{ sourceId: SLUG }] });
  await tool("generate_library");
  const pass1 = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
  const red = (tiles: { score: number }[]) => tiles.filter((t) => t.score > 0).length;
  console.log(`  pass 1     ${pass1.total} tiles · ${pass1.total - red(pass1.tiles)} green · ${red(pass1.tiles)} red`);

  const failingRows = [...new Set(pass1.tiles.filter((t) => t.score > 0).map((t) => t.id.split("@")[0]))].filter((r) => existsSync(join(root, "app/src/generated/library", r, "look.module.css")));
  const rows = ROWS_ARG.length ? ROWS_ARG : failingRows;
  console.log(`  fixers     ${rows.join(", ")} (one model call each; each reply goes to the gate)\n`);

  type RowLog = { row: string; served: string; inputTokens: number; outputTokens: number; ms: number; hunks: number; accepted: boolean; why?: string; tilesBefore?: number; tilesAfter?: number; recheckMs?: number; reply?: string };
  const log: RowLog[] = [];
  let inTok = 0, outTok = 0;
  for (const row of rows) {
    const file = join(root, "app/src/generated/library", row, "look.module.css");
    if (!existsSync(file)) { console.log(`  ${row.padEnd(10)} no look file; skipped`); continue; }
    const look = readFileSync(file, "utf8");
    const packet = await tool("get_defects", { file });
    const defects = packetDefects(packet);
    const user = `Defect packet:\n${JSON.stringify(packet)}\n\nLook file (${row}/look.module.css):\n${look}\n\nReply with the JSON array of hunks only.`;
    try {
      const r = await callModel(SYSTEM, user);
      inTok += r.inputTokens; outTok += r.outputTokens;
      const hunks = parseHunks(r.text);
      const tok = `${r.inputTokens} in / ${r.outputTokens} out tokens · ${r.ms} ms`;
      if (!hunks) {
        console.log(`  ${row.padEnd(10)} ${r.served} · ${tok} · no parsable hunks in the reply`);
        log.push({ row, served: r.served, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ms: r.ms, hunks: 0, accepted: false, why: "no parsable hunks", reply: r.text.slice(0, 400) });
        continue;
      }
      const gate = (await tool("submit_patch", { file, hunks })) as { accepted: boolean; why?: string; tilesBefore?: Record<string, number>; tilesAfter?: Record<string, number>; recheckMs?: number };
      const before = gate.tilesBefore ? red(Object.values(gate.tilesBefore).map((score) => ({ score }))) : undefined;
      const after = gate.tilesAfter ? red(Object.values(gate.tilesAfter).map((score) => ({ score }))) : undefined;
      const gateLine = gate.accepted
        ? `gate ACCEPTED · red ${before} → ${after} · recheck ${gate.recheckMs} ms`
        : `gate REFUSED: ${String(gate.why ?? "").slice(0, 140)}`;
      console.log(`  ${row.padEnd(10)} ${r.served} · ${tok} · ${hunks.length} hunk${hunks.length === 1 ? "" : "s"} (${defects} defects in the packet) · ${gateLine}`);
      for (const h of hunks) console.log(`               · ${String(h.reason).slice(0, 100)}`);
      log.push({ row, served: r.served, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ms: r.ms, hunks: hunks.length, accepted: gate.accepted, why: gate.why, tilesBefore: before, tilesAfter: after, recheckMs: gate.recheckMs });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`  ${row.padEnd(10)} request failed: ${msg.slice(0, 160)}`);
      log.push({ row, served: "", inputTokens: 0, outputTokens: 0, ms: 0, hunks: 0, accepted: false, why: msg.slice(0, 200) });
    }
  }

  const end = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
  const accepted = log.filter((l) => l.accepted).length;
  const refused = log.filter((l) => !l.accepted && l.hunks > 0).length;
  const est = ((inTok * 1.2 + outTok * 4.8) / 1_000_000);
  console.log(`\n  ${accepted} accepted, ${refused} refused, ${log.filter((l) => l.hunks === 0).length} without hunks`);
  console.log(`  final      ${end.total} tiles · ${end.total - red(end.tiles)} green · ${red(end.tiles)} red`);
  console.log(`  tokens     ${inTok} input, ${outTok} output across ${log.filter((l) => l.served).length} model calls · about $${est.toFixed(3)} at DeepSeek V4.1 Flash standard list prices`);

  const now = new Date();
  const outDir = join(root, "docs/runs", now.toISOString().slice(0, 10));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "heal-live.json"), JSON.stringify({
    what: "heal:live — a Fireworks model wrote a fresh fixer round from the real defect packets, and every patch went through the engine's gate (round 49)",
    at: now.toISOString(),
    transport: TRANSPORT, model: MODEL, base: BASE,
    pass1: { total: pass1.total, red: red(pass1.tiles) },
    rows: log,
    summary: { accepted, refused, withoutHunks: log.filter((l) => l.hunks === 0).length, redBefore: red(pass1.tiles), redAfter: red(end.tiles), inputTokens: inTok, outputTokens: outTok, estimatedCostUsdAtListPrice: Number(est.toFixed(4)) },
    note: "The no-key judge path is unchanged: demo:* and check:* make no model calls. This log carries no key or headers.",
  }, null, 2) + "\n");

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  const until = Date.now() + 5000;
  while (Date.now() < until) { try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; } await new Promise((r) => setTimeout(r, 150)); }
  await new Promise((r) => setTimeout(r, 300));
  try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored   " + RESTORE.join(", ")); } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  stop(accepted > 0 ? 0 : 1);
}

function packetDefects(packet: unknown): number {
  const p = packet as { defects?: unknown[] } | undefined;
  return Array.isArray(p?.defects) ? p.defects.length : 0;
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
