// Replay of recorded Nexus replies: the Fireworks model replies from the
// recorded heal:live run (served model, token counts, latency and the hunks it
// returned) are submitted to the same gate, in the order they were received,
// with no model call and no key. A judge watches what Nexus produced being
// accepted or refused, and every reply links to its redacted transcript.
//
//   npm run replay:nexus [-- --transcript docs/runs/2026-12-16/heal-live-transcript.json]
//
// This is a REPLAY of recorded model output, labelled as such in the output and
// in the log it writes (docs/runs/<date>/replay-nexus.json). No API key is read
// or printed; the transcript carries no key or header.

import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const arg = (name: string, def?: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : def; };

type TranscriptAttempt = { n: number; round: number; attempt: number; row: string; served: string; inputTokens: number; outputTokens: number; ms: number; hunks: number; accepted: boolean; why?: string; patch?: { old: string; new: string; reason: string }[]; reply?: string };
type Transcript = { what: string; at: string; transport: string; model: string; note: string; attempts: TranscriptAttempt[] };

function findTranscript(): string {
  const given = arg("--transcript");
  if (given) return given;
  const runs = join(root, "docs/runs");
  const dirs = readdirSync(runs).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse();
  for (const d of dirs) { const p = join(runs, d, "heal-live-transcript.json"); if (existsSync(p)) return p; }
  throw new Error("no heal-live-transcript.json under docs/runs; run heal:live first");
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

async function main(): Promise<void> {
  const transcriptPath = findTranscript();
  const transcript = JSON.parse(readFileSync(transcriptPath, "utf8")) as Transcript;
  const rel = relative(root, transcriptPath).replace(/\\/g, "/");
  const runDate = rel.split("/")[2] ?? new Date().toISOString().slice(0, 10);
  const recorded = (() => {
    // the recorded summary sits beside the transcript (image runs) or in the date folder (the website run)
    for (const p of [join(dirname(transcriptPath), "heal-live.json"), join(root, "docs/runs", runDate, "heal-live.json")]) {
      try { return JSON.parse(readFileSync(p, "utf8")) as { summary?: { accepted?: number; refused?: number; redBefore?: number; redAfter?: number; calls?: number; stopReason?: string; tokensSpent?: number } }; } catch {}
    }
    return null;
  })();
  // An image source: extract the picture and build its library instead of the website.
  const imageArg = arg("--image");
  const imageSlug = arg("--slug", "image-mockup")!;
  const imagePath = imageArg ? (isAbsolute(imageArg) ? imageArg : resolve(root, imageArg)) : null;

  console.log("dextractor replay:nexus · a REPLAY of recorded model output through the gate · no model call, no key\n");
  console.log(`  source     ${rel} (recorded ${transcript.at}; model ${transcript.model}, transport ${transcript.transport})`);
  console.log(`  what       the replies below are the ones the Fireworks model returned through Nexus during the recorded heal:live run.`);
  console.log(`             Each reply's hunks go to the same gate (submit_patch) in the order they were received; nothing is generated now.`);
  if (recorded?.summary) console.log(`  recorded   ${recorded.summary.accepted ?? "?"} accepted, ${recorded.summary.refused ?? "?"} refused · red ${recorded.summary.redBefore ?? "?"} → ${recorded.summary.redAfter ?? "?"} · ${recorded.summary.calls ?? "?"} calls · ${recorded.summary.tokensSpent ?? "?"} tokens`);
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

  if (imagePath) {
    if (!existsSync(imagePath)) throw new Error(`image not found: ${imageArg}`);
    execFileSync("node", ["--import", "tsx", "scripts/extract-image.ts", imagePath, imageSlug, "--label", imageSlug], { cwd: root, stdio: "ignore" });
    await tool("build_system", { sources: [{ sourceId: imageSlug }] });
  } else {
    await tool("extract_source", { ref: "https://justinperea.com", sourceId: "justinperea" });
    await tool("build_system", { sources: [{ sourceId: "justinperea" }] });
  }
  await tool("generate_library");
  const pass1 = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
  const red = (tiles: { score: number }[]) => tiles.filter((t) => t.score > 0).length;
  console.log(`  pass 1     ${pass1.total} tiles · ${pass1.total - red(pass1.tiles)} green · ${red(pass1.tiles)} red\n`);

  type RowLog = { n: number; round: number; attempt: number; row: string; served: string; inputTokens: number; outputTokens: number; ms: number; recordedMs: number; hunks: number; replay: "accepted" | "refused" | "skipped"; why?: string; tilesBefore?: number; tilesAfter?: number; recheckMs?: number; recorded: string; transcript: string };
  const log: RowLog[] = [];
  for (const a of transcript.attempts) {
    const ref = `${rel}#attempt-${a.n}`;
    const rec = a.accepted ? "accepted" : a.hunks ? `refused${a.why ? `: ${String(a.why).slice(0, 80)}` : ""}` : "no parsable hunks";
    const tok = `${a.served} · ${a.inputTokens} in / ${a.outputTokens} out tokens · ${a.ms} ms`;
    const patch = a.patch ?? [];
    if (!patch.length) {
      console.log(`  #${String(a.n).padStart(2)} ${a.row.padEnd(10)} ${tok} · no hunks in the reply (recorded: ${rec}) · skipped · ${ref}`);
      log.push({ n: a.n, round: a.round, attempt: a.attempt, row: a.row, served: a.served, inputTokens: a.inputTokens, outputTokens: a.outputTokens, ms: a.ms, recordedMs: a.ms, hunks: 0, replay: "skipped", recorded: rec, transcript: ref });
      continue;
    }
    const file = join(root, "app/src/generated/library", a.row, "look.module.css");
    const gate = (await tool("submit_patch", { file, hunks: patch })) as { accepted: boolean; why?: string; tilesBefore?: Record<string, number>; tilesAfter?: Record<string, number>; recheckMs?: number };
    const before = gate.tilesBefore ? red(Object.values(gate.tilesBefore).map((score) => ({ score }))) : undefined;
    const after = gate.tilesAfter ? red(Object.values(gate.tilesAfter).map((score) => ({ score }))) : undefined;
    const decision = gate.accepted ? "ACCEPTED" : `REFUSED: ${String(gate.why ?? "").slice(0, 110)}`;
    const redLine = gate.accepted ? ` · red ${before} → ${after} · recheck ${gate.recheckMs} ms` : "";
    console.log(`  #${String(a.n).padStart(2)} ${a.row.padEnd(10)} ${tok} · ${patch.length} hunk${patch.length === 1 ? "" : "s"} · gate ${decision}${redLine} · reply ${ref}`);
    for (const h of patch) console.log(`               · ${String(h.reason).slice(0, 96)}`);
    log.push({ n: a.n, round: a.round, attempt: a.attempt, row: a.row, served: a.served, inputTokens: a.inputTokens, outputTokens: a.outputTokens, ms: a.ms, recordedMs: a.ms, hunks: patch.length, replay: gate.accepted ? "accepted" : "refused", why: gate.why, tilesBefore: before, tilesAfter: after, recheckMs: gate.recheckMs, recorded: rec, transcript: ref });
  }

  const end = (await tool("run_grid")) as { tiles: { id: string; score: number }[]; total: number };
  const accepted = log.filter((l) => l.replay === "accepted").length;
  const refused = log.filter((l) => l.replay === "refused").length;
  const skipped = log.filter((l) => l.replay === "skipped").length;
  const redAfter = red(end.tiles);
  const matches = !!recorded?.summary && recorded.summary.accepted === accepted && recorded.summary.refused === refused && recorded.summary.redAfter === redAfter;
  console.log(`\n  ${accepted} accepted, ${refused} refused, ${skipped} skipped (no hunks) across ${transcript.attempts.length} recorded replies`);
  console.log(`  final      ${end.total} tiles · ${end.total - redAfter} green · ${redAfter} red`);
  if (recorded?.summary) console.log(`  recorded   ${recorded.summary.accepted} accepted, ${recorded.summary.refused} refused · red ${recorded.summary.redAfter} → ${matches ? "the replay matches the recorded run" : "the replay differs from the recorded run"}`);

  const now = new Date();
  const outArg = arg("--out");
  const outFile = outArg ? (isAbsolute(outArg) ? outArg : join(root, outArg)) : join(root, "docs/runs", now.toISOString().slice(0, 10), "replay-nexus.json");
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify({
    what: "replay:nexus — a REPLAY of recorded model output: the replies the Fireworks model returned through Nexus in the recorded heal:live run, submitted to the same gate in order, with no model call and no key",
    at: now.toISOString(),
    transcript: rel,
    ...(imagePath ? { source: { kind: "image", image: relative(root, imagePath), slug: imageSlug } } : {}),
    transcriptNote: "Each reply links to its redacted transcript entry: the model served, token counts, latency, and the hunks it returned. No key or header is recorded.",
    recorded: recorded?.summary ?? null,
    attempts: log,
    summary: { replies: transcript.attempts.length, accepted, refused, skipped, redBefore: red(pass1.tiles), redAfter, matchesRecorded: matches },
  }, null, 2) + "\n");
  console.log(`  log        ${relative(root, outFile)} · transcript ${rel}`);

  // Stop the engine and the app before restoring: the engine rewrites the feed.
  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  const until = Date.now() + 5000;
  while (Date.now() < until) { try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; } await new Promise((r) => setTimeout(r, 150)); }
  await new Promise((r) => setTimeout(r, 300));
  try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored   " + RESTORE.join(", ")); } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  const ok = !!recorded?.summary && matches;
  console.log(ok ? "\n  PASS: the recorded Nexus replies replayed through the gate reproduce the recorded run (same accepted and refused counts, same final red count)." : "\n  FAIL: the replay did not reproduce the recorded run.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
