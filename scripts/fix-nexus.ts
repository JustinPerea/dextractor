// The Nexus router's own hunks through the gate: a Fireworks model heals one
// look file from its real defect packet, and the engine's gate accepts or
// refuses the patch — no Claude Code session, no fixer subagent.
//
//   npm run fix:nexus [-- --row Button] [--model auto]
//
// It reads the key and base URL from the Nexus profile settings
// ($NEXUS_SETTINGS or ~/.claude-dextractor/settings.json) and never prints
// either. The log goes to docs/runs/<date>/fix-nexus.json.
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const arg = (name: string, def?: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : def; };
const ROW = arg("--row", "Button")!;
const MODEL = arg("--model", "auto")!;
const MAX_TOKENS = Number(arg("--max-tokens", "4000"));
const REF = "https://justinperea.com";
const SLUG = "justinperea";

const settingsPath = process.env.NEXUS_SETTINGS ?? join(process.env.HOME ?? "", ".claude-dextractor/settings.json");
const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
const env: Record<string, string> = settings.env ?? {};
const base = (env.ANTHROPIC_BASE_URL ?? "").replace(/\/+$/, "");
const headers: Record<string, string> = {};
for (const line of String(env.ANTHROPIC_CUSTOM_HEADERS ?? "").split(/\r?\n/)) {
  const i = line.indexOf(":");
  if (i > 0) headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}
if (!base || !Object.keys(headers).length) { console.error("fix:nexus: no base URL or key header in the Nexus profile settings"); process.exit(2); }

const children: ChildProcess[] = [];
const stop = (code = 0): never => {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
  process.exit(code);
};
function freePort(): number { const srv = createServer(); srv.listen(0); const p = (srv.address() as { port: number }).port; srv.close(); return p; }
async function waitFor(url: string, what: string, ms = 60000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  throw new Error(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

type Hunk = { old: string; new: string; reason: string };

/** Pull the JSON array of hunks out of a model reply (bare, or in a code fence). */
export function parseHunks(text: string): Hunk[] | null {
  const candidates: string[] = [text.trim()];
  for (const m of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)) candidates.push(m[1].trim());
  const first = text.indexOf("["); const last = text.lastIndexOf("]");
  if (first >= 0 && last > first) candidates.push(text.slice(first, last + 1));
  for (const c of candidates) {
    try {
      const j = JSON.parse(c);
      if (!Array.isArray(j) || !j.length) continue;
      const hunks = j.filter((h) => h && typeof h.old === "string" && typeof h.new === "string").map((h) => ({ old: h.old, new: h.new, reason: typeof h.reason === "string" ? h.reason : "nexus fixer" }));
      if (hunks.length) return hunks;
    } catch {}
  }
  return null;
}

async function main(): Promise<void> {
  const cleanBefore = (() => { try { return execFileSync("git", ["status", "--porcelain", ...RESTORE], { cwd: root }).toString().trim() === ""; } catch { return false; } })();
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

  console.log("dextractor fix:nexus · a Fireworks model heals one look file, and the gate judges the patch\n");
  await tool("extract_source", { ref: REF, sourceId: SLUG });
  await tool("build_system", { sources: [{ sourceId: SLUG }] });
  await tool("generate_library");
  const pass1 = await tool("run_grid");
  const red1 = (pass1.tiles ?? []).filter((t: { score: number }) => t.score > 0).length;
  console.log(`  pass 1     ${pass1.total} tiles · ${pass1.total - red1} green · ${red1} red`);

  const file = join(root, "app/src/generated/library", ROW, "look.module.css");
  if (!existsSync(file)) throw new Error(`no ${ROW} look file`);
  const look = readFileSync(file, "utf8");
  const packet = await tool("get_defects", { file });
  console.log(`  packet     ${ROW}: ${(packet.defects ?? []).length} defects · ${JSON.stringify(packet).length} bytes`);

  const system = "You are a Dextractor fixer subagent. You receive a defect packet for one look file (a CSS module) and the file's current text. Reply with a JSON array of hunks: [{\"old\": \"...\", \"new\": \"...\", \"reason\": \"...\"}]. Each hunk's old text must occur exactly once in the file. Use only reference tokens (var(--ref-*), var(--semantic-*), var(--component-*)); no literal values. No doubled selectors, no :global, no @import, no !important. Reply with the JSON array only.";
  const user = `Defect packet:\n${JSON.stringify(packet)}\n\nLook file (${ROW}/look.module.css):\n${look}\n\nReply with the JSON array of hunks only.`;

  const t0 = performance.now();
  const res = await fetch(`${base}/v1/messages`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, stream: true, system, messages: [{ role: "user", content: user }] }) });
  if (!res.ok || !res.body) throw new Error(`router HTTP ${res.status}`);
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = "", text = "", served = "", outTokens = 0, firstByte = 0, stopReason = "";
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
      let ev: { type?: string; model?: string; delta?: { type?: string; text?: string; stop_reason?: string }; message?: { model?: string }; usage?: { output_tokens?: number } };
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.type === "message_start") served = ev.message?.model ?? "";
      if (ev.type === "content_block_delta" && ev.delta?.text) text += ev.delta.text;
      if (ev.type === "message_delta") { outTokens = ev.usage?.output_tokens ?? outTokens; stopReason = ev.delta?.stop_reason ?? stopReason; }
    }
  }
  const total = performance.now() - t0;
  console.log(`  nexus      model ${MODEL} → served ${served} · ${outTokens} output tokens · first byte ${Math.round(firstByte)} ms · ${Math.round(total)} ms · stop ${stopReason}`);

  const hunks = parseHunks(text);
  if (!hunks) {
    console.log("  reply      no parsable hunks in the model's reply");
    console.log(text.slice(0, 400));
    stop(1);
    return;
  }
  console.log(`  reply      ${hunks.length} hunk(s):`);
  for (const h of hunks) console.log(`               · ${String(h.reason).slice(0, 90)}`);

  const gate = await tool("submit_patch", { file, hunks });
  const before = Object.entries(gate.tilesBefore ?? {}).filter(([, s]) => (s as number) > 0).length;
  const after = Object.entries(gate.tilesAfter ?? {}).filter(([, s]) => (s as number) > 0).length;
  console.log(`  gate       ${gate.accepted ? "accepted" : "refused: " + String(gate.why ?? "").slice(0, 160)} · recheck ${gate.recheckMs} ms · red tiles ${before} → ${after}`);

  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const dir = join(root, "docs/runs", date);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const out = {
    what: "The Nexus router's own hunks through the gate: a Fireworks model heals one look file from its real defect packet (no Claude Code session, no fixer subagent), and the engine's gate accepts or refuses the patch",
    date: now.toISOString(),
    reference: REF,
    row: ROW,
    request: { model: MODEL, max_tokens: MAX_TOKENS, streaming: true, packetBytes: JSON.stringify(packet).length, defects: (packet.defects ?? []).length },
    response: { servedModel: served, outputTokens: outTokens, firstByteMs: Math.round(firstByte), totalMs: Math.round(total), stopReason, hunks: hunks.length },
    gate: { accepted: gate.accepted, why: gate.why ?? null, recheckMs: gate.recheckMs, redTilesBefore: before, redTilesAfter: after },
    hunkReasons: hunks.map((h) => String(h.reason).slice(0, 200)),
    note: "the model's reply is nondeterministic; this is one run. Exit code 0 means the run completed with a gate decision (accepted or refused).",
  };
  writeFileSync(join(dir, "fix-nexus.json"), JSON.stringify(out, null, 2) + "\n");
  console.log(`\n  log: docs/runs/${date}/fix-nexus.json`);

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  if (cleanBefore) { try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored   " + RESTORE.join(", ")); } catch {} }
  stop(0);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
