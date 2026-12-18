// Full-scale engine daemon (piece 8): the eight MCP tools over the whole
// library, the gate at full scale, heal rounds and waves, and the grid feed.
//
//   DEXTRACTOR_FULL=1 npm run engine:full
//
// It owns app/src/generated/library/*/look.module.css as the workspace and
// drives the Vite app (127.0.0.1:5173) with Playwright.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ENGINE_HOST, enginePort, engineUrl, ENGINE_VERSION, TOOL_NAMES, type ToolName } from "../../shared/protocol.ts";
import { emptyPolicy, parsePolicy, verdictOf, type Policy } from "../../shared/policy.ts";
import { FullEngine } from "./full-engine.ts";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../..", import.meta.url));
const engine = new FullEngine();
const startedAt = Date.now();

async function tsx(script: string, args: string[]): Promise<string> {
  const { stdout } = await exec("node", ["--import", "tsx", script, ...args], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
  return stdout;
}

function slug(): string {
  try { return JSON.parse(readFileSync(join(root, "app/src/generated/meta.json"), "utf8")).slug; } catch { return "justinperea"; }
}

function lintDesignMd(path: string): { errors: number; warnings: number } {
  try {
    const out = execFileSync("npx", ["--no-install", "design.md", "lint", path], { cwd: root, encoding: "utf8" });
    const j = JSON.parse(out);
    return { errors: j.summary?.errors ?? 0, warnings: j.summary?.warnings ?? 0 };
  } catch (err: any) {
    try { const j = JSON.parse(err.stdout); return { errors: j.summary?.errors ?? -1, warnings: j.summary?.warnings ?? -1 }; } catch { return { errors: -1, warnings: -1 }; }
  }
}

// The Nexus meter: `nexus claude usage --json` for the active session, which
// includes every fixer subagent. Polled in the background, never blocking.
let nexusUsage: { byModel: Record<string, { requests: number; output: number; fireworks: boolean }>; currentTurnModel: string | null; requests: number; fixerRequests: number } | null = null;
function refreshNexus(): void {
  // Claude Code names a project's transcript folder after its cwd, with every
  // run of non-alphanumerics replaced by a dash. Derive it, never hardcode it.
  // root ends with a slash (fileURLToPath of a directory URL); Claude Code's
  // folder name has no trailing dash, so drop the slash before deriving it.
  const projectKey = root.replace(/\/+$/, "").replace(/[^a-zA-Z0-9]+/g, "-");
  const dir = join(process.env.HOME ?? "", ".claude-dextractor/projects", projectKey);
  let session = "";
  try { session = readdirSync(dir).filter((f) => f.endsWith(".jsonl")).map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t)[0]?.f ?? ""; } catch { return; }
  if (!session) return;
  const args = ["claude", "usage", "--session", join(dir, session), "--json", "--settings-path", join(process.env.HOME ?? "", ".claude-dextractor/settings.json"), "--data-dir", join(process.env.HOME ?? "", ".claude-dextractor/nexus-data")];
  execFile("nexus", args, { maxBuffer: 64 * 1024 * 1024 }, (err, stdout) => {
    if (err) return;
    try {
      const j = JSON.parse(stdout);
      const byModel: Record<string, { requests: number; output: number; fireworks: boolean }> = {};
      let fixerRequests = 0;
      // The usage report marks a model it has no price row for as fireworks:false
      // and lists it under unpriced, even when it is a Fireworks model served from
      // api.fireworks.ai (deepseek-v4p1-flash-1214-ultrafast was the first one).
      // Every turn that is not a Claude model goes through the Fireworks gateway.
      const servedByFireworks = (r: any) => !!r.fireworks || !/opus|sonnet|haiku|fable/i.test(String(r.displayModel ?? r.model ?? ""));
      const add = (r: any, fixer: boolean) => {
        const k = r.displayModel ?? r.model;
        byModel[k] ??= { requests: 0, output: 0, fireworks: servedByFireworks(r) };
        byModel[k].requests++;
        byModel[k].fireworks = byModel[k].fireworks || servedByFireworks(r);
        byModel[k].output += r.output ?? 0;
        if (fixer) fixerRequests++;
      };
      for (const r of j.rows ?? []) add(r, false);
      for (const sa of j.subagents ?? []) for (const r of sa.rows ?? []) add(r, true);
      nexusUsage = { byModel, currentTurnModel: j.currentTurnModel ?? null, requests: j.grandRequests ?? 0, fixerRequests };
    } catch {}
  });
}
refreshNexus();
setInterval(refreshNexus, 5000);

// The demo run lives on the engine, not in the page: a browser reload (Vite
// does one when generated files change) must not lose it. `/run` starts the
// pipeline and the grid feed carries its progress.
type RunStep = { label: string; ms: number };
let engineRun: { ref: string; sourceId: string; phase: string; startedAt: number; steps: RunStep[]; done: boolean; error?: string; failing?: number } | null = null;

async function runSource(ref: string, sourceId: string) {
  const startedAt = Date.now();
  engineRun = { ref, sourceId, phase: "Starting", startedAt, steps: [], done: false };
  const host = (() => { try { return new URL(ref).hostname; } catch { return ref; } })();
  const step = async (label: string, fn: () => Promise<string>) => {
    engineRun!.phase = label;
    const at = Date.now();
    const line = await fn();
    engineRun!.steps.push({ label: line, ms: Date.now() - at });
  };
  try {
    await step(`Extracting ${host} · robots.txt first, no model call`, async () => {
      const r = (await handlers.extract_source!({ ref, sourceId })) as any;
      if (r.refused) throw new Error(`robots.txt refuses this crawl: ${r.reason}`);
      return `Extracted ${host} · ${r.summary?.tokens ?? "?"} tokens · ${r.summary?.polarity ?? ""}`;
    });
    await step("Building the system · tokens.json, DESIGN.md", async () => {
      await handlers.build_system!({ sources: [{ sourceId }] });
      return "Built the system · every value carries its reason";
    });
    await step("Generating ten components from the tokens", async () => {
      const r = (await handlers.generate_library!({})) as any;
      return `Generated ${r.components?.length ?? 10} components`;
    });
    await step("Scoring 97 tiles", async () => {
      const r = (await handlers.run_grid!({})) as any;
      const red = (r.tiles ?? []).filter((t: any) => t.score > 0).length;
      engineRun!.failing = red;
      return `Scored ${(r.tiles ?? []).length} tiles · ${red} red`;
    });
    engineRun!.done = true;
    engineRun!.phase = `Done in ${((Date.now() - startedAt) / 1000).toFixed(0)} s · fixers take it from here`;
  } catch (e) {
    engineRun!.error = e instanceof Error ? e.message : String(e);
    engineRun!.done = true;
    engineRun!.phase = `Stopped: ${engineRun!.error.slice(0, 120)}`;
  }
  await writeGridFeed();
}

// policy.json: intentional deviations the team accepts. Re-read on every feed
// write so an edit shows up in the grid without a restart; a malformed file
// waives nothing and its error is carried to the page.
function readPolicy(): { policy: Policy; file: string; error?: string } {
  const file = process.env.DEXTRACTOR_POLICY ?? "policy.json";
  const path = process.env.DEXTRACTOR_POLICY ?? join(root, "policy.json");
  if (!existsSync(path)) return { policy: emptyPolicy(), file };
  try { return { policy: parsePolicy(readFileSync(path, "utf8")), file }; } catch (e) { return { policy: emptyPolicy(), file, error: e instanceof Error ? e.message : String(e) }; }
}

// The Replay heal: put our own rows back, mount the chosen library when it is
// an adapter (Mantine, Radix Themes, Chakra UI, Storybook), and submit the
// accepted heal patches for it (spec/fixtures/fixpack*/ , one whole-file hunk
// per row) through the engine's own gate, so the grid page can show the tiles
// turning green with no CLI and no Claude session. The gate's submit_patch is
// the only path a patch takes.
type ReplayState = { startedAt: number; done: boolean; total: number; accepted: number; refused: number; library: string; error?: string };
let engineReplay: ReplayState | null = null;
const REPLAY_LIBRARIES: Record<string, { rows: string[]; fixpack: string }> = {
  justinperea: { rows: ["Checkbox", "Button", "TextField", "Tabs", "Select", "Badge", "Switch"], fixpack: "fixpack" },
  mantine: { rows: ["Button", "Tabs", "Switch", "Card", "TextField", "Select", "EmptyState", "Badge", "Table", "Checkbox"], fixpack: "fixpack-mantine" },
  radix: { rows: ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"], fixpack: "fixpack-radix" },
  chakra: { rows: ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"], fixpack: "fixpack-chakra" },
  storybook: { rows: ["Button", "Badge", "TextField", "Checkbox", "Switch", "Select", "Tabs", "Card", "Table", "EmptyState"], fixpack: "fixpack-storybook" },
};
function adapterMounted(): { library: string; version: string } | null {
  try {
    const m = JSON.parse(readFileSync(join(root, "app/src/generated/library/.adapter.json"), "utf8"));
    return { library: String(m.library ?? ""), version: String(m.version ?? "") };
  } catch { return null; }
}
const adapterScript = (args: string[]) => execFileSync("npx", ["tsx", "scripts/adapter.ts", ...args], { cwd: root, stdio: "ignore" });
async function replayHeal(library: string): Promise<ReplayState> {
  const name = REPLAY_LIBRARIES[library] ? library : "justinperea";
  const plan = REPLAY_LIBRARIES[name];
  engineReplay = { startedAt: Date.now(), done: false, total: plan.rows.length, accepted: 0, refused: 0, library: name };
  const state = engineReplay;
  // Each replay is a self-contained demonstration: the gate log shows exactly
  // this replay's decisions.
  engine.events.length = 0;
  engine.accepted = 0;
  engine.reverted = 0;
  try {
    // Start from our own pass-1 rows: unmount regenerates them from the
    // extraction (or restores the committed library), then mount the adapter
    // when the chosen library is one. When our own library is already at pass 1
    // and nothing is mounted, the pages are ready and the replay starts at once.
    const mounted = adapterMounted();
    const atPass1 = engine.events.length === 0 && Object.values(engine.lastScores).some((t) => t.score > 0);
    if (mounted || name !== "justinperea" || !atPass1) {
      adapterScript(["unmount"]);
      if (name !== "justinperea") adapterScript(["mount", name]);
      await engine.start();
      await writeGridFeed();
    }
    for (const row of plan.rows) {
      const file = join(root, "app/src/generated/library", row, "look.module.css");
      const after = readFileSync(join(root, "spec/fixtures", plan.fixpack, `${row}.css`), "utf8");
      const before = readFileSync(file, "utf8");
      if (before === after) continue; // this row is already healed
      const out = await engine.submitPatch({ file, hunks: [{ old: before, new: after, reason: `replay of the accepted fix for ${row}` }] });
      if (out.accepted) state.accepted++;
      else state.refused++;
      await writeGridFeed();
    }
    state.done = true;
  } catch (e) {
    state.error = e instanceof Error ? e.message : String(e);
    state.done = true;
  }
  await writeGridFeed();
  return state;
}
// Swap reference: extract another source (default goodmachines.ai) and swap its
// tokens onto the current library, which keeps its healed look files; the feed
// reports how many tiles stayed green through the swap.
type SwapState = { startedAt: number; done: boolean; phase: string; ref: string; sourceId: string; carried?: number; newlyFailing?: number; failing?: number; error?: string };
let engineSwap: SwapState | null = null;
async function swapReference(ref: string, sourceId: string): Promise<void> {
  engineSwap = { startedAt: Date.now(), done: false, phase: "Extracting", ref, sourceId };
  const state = engineSwap;
  try {
    const ex = (await handlers.extract_source!({ ref, sourceId })) as { refused?: boolean; reason?: string };
    if (ex.refused) throw new Error(`robots.txt refuses this crawl: ${ex.reason}`);
    state.phase = "Swapping tokens";
    await writeGridFeed();
    const out = (await handlers.swap_reference!({ sourceId })) as { carriedOver?: string[]; newlyFailing?: string[]; failingTiles?: string[] };
    state.carried = out.carriedOver?.length ?? 0;
    state.newlyFailing = out.newlyFailing?.length ?? 0;
    state.failing = out.failingTiles?.length ?? 0;
    state.phase = "Done";
    state.done = true;
  } catch (e) {
    state.error = e instanceof Error ? e.message : String(e);
    state.done = true;
  }
  await writeGridFeed();
}
async function unmountLibrary(): Promise<void> {
  adapterScript(["unmount"]);
  await engine.start();
  await writeGridFeed();
}

async function writeGridFeed() {
  const scores = engine.lastScores;
  const rows = [...JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8")).grid.rows.components, ...JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8")).grid.rows.screens, "orders-empty"];
  const cols = JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8")).grid.columns.map((c: any) => c.id);
  const { policy, file: policyFile, error: policyError } = readPolicy();
  const tiles: Record<string, unknown> = {};
  let acceptedByPolicy = 0;
  for (const [id, t] of Object.entries(scores)) {
    const verdict = t.score > 0 ? verdictOf(policy, t.findings) : null;
    if (verdict?.accepted) {
      acceptedByPolicy++;
      tiles[id] = { score: t.score, hard: t.hard, soft: t.soft, rules: t.rules, accepted: true, acceptedReason: verdict.reason, acceptedBy: verdict.entries.map((e) => ({ component: e.component, rules: e.rules, ...(e.properties ? { properties: e.properties } : {}) })) };
    } else tiles[id] = { score: t.score, hard: t.hard, soft: t.soft, rules: t.rules };
  }
  const total = Object.keys(tiles).length;
  const green = Object.values(scores).filter((t) => t.score === 0).length;
  const times = engine.recheckTimes.slice().sort((a, b) => a - b);
  const nexus = nexusUsage;
  const policyFeed = { file: policyFile, entries: policy.accepted, ...(policyError ? { error: policyError } : {}) };
  const grid = { rows, columns: cols, tiles, source: slug(), summary: { total, green, failing: total - green, acceptedByPolicy, deterministic: true, medianRecheckMs: times.length ? times[Math.floor(times.length / 2)] : 0, accepted: engine.accepted, reverted: engine.reverted }, policy: policyFeed, events: engine.events.slice(-40), nexus, run: engineRun, replay: engineReplay, swap: engineSwap, adapter: adapterMounted(), engine: { url: engineUrl() } };
  writeFileSync(join(root, "app/public/grid-data.json"), JSON.stringify(grid, null, 2));
}

type Handler = (input: Record<string, unknown>) => Promise<unknown> | unknown;
const handlers: Partial<Record<ToolName, Handler>> = {
  hello: () => ({ reply: "hello from the dextractor full engine", engineVersion: ENGINE_VERSION, pid: process.pid, uptimeMs: Date.now() - startedAt }),
  extract_source: async (input) => {
    const ref = String(input.ref ?? "");
    const id = String(input.sourceId ?? new URL(ref).hostname.replace(/[^a-z0-9]+/gi, "-").toLowerCase());
    let out: string;
    try {
      out = await tsx("scripts/extract-site.ts", [ref, id, "--label", id]);
    } catch (err) {
      // A robots.txt refusal is an answer, not a crash: hand it back so the page
      // can say why it will not read that site.
      const stderr = String((err as { stderr?: Buffer | string }).stderr ?? "");
      const refused = /REFUSED: (.+)/.exec(stderr);
      if (refused) return { sourceId: id, refused: true, reason: refused[1].trim().replace(/\s*\([^)]*\)\s*$/, "") };
      throw err;
    }
    const metaPath = join(root, "extractions", id, "meta.json");
    const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : {};
    return { sourceId: id, summary: { ok: meta.ok, polarity: meta.polarity, density: meta.density, tokens: meta.tokenCounts?.total }, signalsPath: metaPath, previews: [join(root, "extractions", id, "screenshot.png")], stdout: out.split("\n").slice(-2).join("\n") };
  },
  build_system: async (input) => {
    const sources = (input.sources as { sourceId: string }[]) ?? [];
    const id = sources[0]?.sourceId ?? slug();
    const dir = join(root, "extractions", id);
    const tokensPath = join(dir, "tokens.json");
    // The next generate_library builds for the source that was just built, not
    // for whichever one the library happened to hold before.
    const metaPath = join(root, "app/src/generated/meta.json");
    const prev = (() => { try { return JSON.parse(readFileSync(metaPath, "utf8")); } catch { return {}; } })();
    writeFileSync(metaPath, JSON.stringify({ ...prev, slug: id }, null, 2) + "\n");
    const doc = JSON.parse(readFileSync(tokensPath, "utf8"));
    const flat: [string, any][] = [];
    const walk = (node: any, path: string[]) => { if (node && typeof node === "object" && "$value" in node) { flat.push([path.join("."), node]); return; } if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) if (!k.startsWith("$")) walk(v, [...path, k]); };
    walk(doc, []);
    const kind = (k: string) => flat.filter(([, t]) => t.$extensions?.["com.justinperea.dextractor"]?.reason_kind === k).map(([p]) => p);
    return { tokensPath, designMdPath: join(dir, "DESIGN.md"), cssPath: join(dir, "tokens.css"), lint: lintDesignMd(join(dir, "DESIGN.md")), adjusted: flat.filter(([, t]) => t.$extensions?.["com.justinperea.dextractor"]?.adjusted).map(([p]) => p), mapped: flat.filter(([, t]) => t.$extensions?.["com.justinperea.dextractor"]?.mapped_from).map(([p]) => p), lowConfidence: flat.filter(([, t]) => Math.max(...(t.$extensions?.["com.justinperea.dextractor"]?.provenance ?? []).map((p: any) => p.confidence ?? 1)) < 0.5).map(([p]) => p), derived: kind("derived"), measured: kind("measured") };
  },
  generate_library: async () => {
    if (engine.healMode) return { refused: "generate_library is refused while heal mode is on" };
    return engine.enqueue(async () => {
      const id = slug();
      await tsx("scripts/generate-library.ts", [id]);
      // A freshly generated library has not been scored; the old scores no
      // longer describe these files, so the matrix empties until run_grid.
      engine.lastScores = {};
      await engine.start();
      await writeGridFeed();
      return { components: Object.keys(engine.manifests).map((name) => ({ name, variants: engine.manifests[name] ? Object.keys((engine.manifests[name] as any).variants ?? {}) : [], states: (engine.manifests[name] as any)?.states ?? [], files: [join("app/src/generated/library", name, "look.module.css")] })), showcaseUrl: `${process.env.DEXTRACTOR_APP_URL ?? "http://127.0.0.1:5173"}/?page=showcase` };
    });
  },
  run_grid: async () => engine.enqueue(async () => {
    const oob = engine.outOfBand();
    if (oob) { await writeGridFeed(); return { outOfBand: oob }; }
    const out = await engine.runGrid();
    await writeGridFeed();
    return out;
  }),
  round: async (input) => (input.action === "start" ? engine.roundStart(Number(input.wave ?? engine.wave)) : engine.roundEnd()),
  get_defects: async (input) => engine.packetFor(String(input.file ?? "")),
  submit_patch: async (input) => {
    const out = await engine.submitPatch(input as any);
    await writeGridFeed();
    return out;
  },
  swap_reference: async (input) => {
    const id = String(input.sourceId ?? "");
    if (!id) return { error: "sourceId required" };
    if (engine.healMode) return { refused: "swap_reference is refused while heal mode is on" };
    return engine.enqueue(async () => {
      const before = await engine.scoreAll();
      const fixesBefore = engine.accepted;
      // Plan 3.9: the swap rewrites tokens only; the healed look files stay.
      copyFileSync(join(root, "extractions", id, "tokens.css"), join(root, "app/src/generated/tokens.css"));
      const metaPath = join(root, "app/src/generated/meta.json");
      const meta = JSON.parse(readFileSync(metaPath, "utf8"));
      meta.slug = id;
      meta.swappedAt = new Date().toISOString();
      try { meta.polarity = JSON.parse(readFileSync(join(root, "extractions", id, "meta.json"), "utf8")).polarity ?? meta.polarity; } catch {}
      writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n");
      await engine.start();
      const after = await engine.scoreAll();
      await writeGridFeed();
      const failing = Object.entries(after).filter(([, t]) => t.score > 0).map(([id2]) => id2);
      const newlyFailing = Object.entries(after).filter(([t, s]) => s.score > 0 && (before[t]?.score ?? 0) === 0).map(([t]) => t);
      const stillGreen = Object.entries(after).filter(([t, s]) => s.score === 0 && (before[t]?.score ?? 1) === 0).map(([t]) => t);
      return { sourceId: id, tokensPath: join(root, "extractions", id, "tokens.json"), failingTiles: failing, newlyFailing, stillGreen, carriedOver: stillGreen, addedForThisSource: newlyFailing, fixesThisSwap: engine.accepted - fixesBefore, patchesKept: engine.accepted };
    });
  },
};

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
}
async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  if (!chunks.length) return {};
  const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("body must be a JSON object");
  return parsed;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${ENGINE_HOST}`);
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, engineVersion: ENGINE_VERSION, mode: "full", pid: process.pid });
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/help")) return send(res, 200, { engine: "dextractor full engine", engineVersion: ENGINE_VERSION, health: "/health", tools: TOOL_NAMES, note: "POST /tool/<name> with a JSON body; the grid page is served by the app, not the engine" });
    if (req.method === "GET" && url.pathname === "/grid.json") return send(res, 200, { rows: Object.keys(engine.lastScores), tiles: engine.lastScores });
    // The app runs on a different localhost port and posts JSON to these tools.
    if (req.method === "OPTIONS") { res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" }); return res.end(); }
    if (req.method === "POST" && url.pathname === "/reload") {
      // Re-read the look files and restart the pages: an adapter that copies a
      // component into the library needs the engine to pick it up.
      await engine.start();
      await writeGridFeed();
      return send(res, 200, { ok: true, reloaded: true });
    }
    if (req.method === "POST" && url.pathname === "/replay") {
      // Replay the accepted heal patches for the chosen library (our library,
      // or Mantine / Radix Themes / Chakra UI / Storybook mounted by the
      // adapter) through the gate; starts in the background and reports
      // progress in the grid feed.
      if (engineRun && !engineRun.done) return send(res, 409, { ok: false, error: "a run is already going" });
      if (engineReplay && !engineReplay.done) return send(res, 409, { ok: false, error: "a replay is already going" });
      if (engineSwap && !engineSwap.done) return send(res, 409, { ok: false, error: "a swap is already going" });
      if (engine.healMode) return send(res, 409, { ok: false, error: "a heal round is open; replay is refused while heal mode is on" });
      const body = await readJson(req).catch(() => ({}));
      const library = String((body as { library?: string }).library ?? "justinperea");
      if (!REPLAY_LIBRARIES[library]) return send(res, 400, { ok: false, error: `unknown library ${library}; one of ${Object.keys(REPLAY_LIBRARIES).join(", ")}` });
      void replayHeal(library);
      return send(res, 200, { ok: true, started: { library, rows: REPLAY_LIBRARIES[library].rows.length } });
    }
    if (req.method === "POST" && url.pathname === "/swap") {
      // Extract another source and swap its tokens onto the current library
      // (the healed look files stay); starts in the background and reports
      // progress and carried-over tiles in the grid feed.
      if (engineRun && !engineRun.done) return send(res, 409, { ok: false, error: "a run is already going" });
      if (engineReplay && !engineReplay.done) return send(res, 409, { ok: false, error: "a replay is already going" });
      if (engineSwap && !engineSwap.done) return send(res, 409, { ok: false, error: "a swap is already going" });
      if (engine.healMode) return send(res, 409, { ok: false, error: "a heal round is open; swap is refused while heal mode is on" });
      const body = await readJson(req).catch(() => ({}));
      const ref = String((body as { ref?: string }).ref ?? "https://goodmachines.ai");
      const sourceId = String((body as { sourceId?: string }).sourceId ?? "goodmachines");
      if (!/^https?:\/\//.test(ref)) return send(res, 400, { ok: false, error: "ref must be an http(s) URL" });
      void swapReference(ref, sourceId);
      return send(res, 200, { ok: true, started: { ref, sourceId } });
    }
    if (req.method === "POST" && url.pathname === "/unmount") {
      // Put our own rows back (regenerates them from the extraction or the
      // committed library) and restart the engine's pages.
      if (engineRun && !engineRun.done) return send(res, 409, { ok: false, error: "a run is already going" });
      if (engineReplay && !engineReplay.done) return send(res, 409, { ok: false, error: "a replay is already going" });
      if (engineSwap && !engineSwap.done) return send(res, 409, { ok: false, error: "a swap is already going" });
      if (engine.healMode) return send(res, 409, { ok: false, error: "a heal round is open; unmount is refused while heal mode is on" });
      void unmountLibrary();
      return send(res, 200, { ok: true, started: true });
    }
    if (req.method === "POST" && url.pathname === "/run") {
      const body = await readJson(req);
      const ref = String(body.ref ?? "");
      if (!ref) return send(res, 400, { ok: false, error: "ref required" });
      const sourceId = String(body.sourceId ?? new URL(ref).hostname.replace(/[^a-z0-9]+/gi, "-").toLowerCase());
      if (engineRun && !engineRun.done) return send(res, 409, { ok: false, error: "a run is already going" });
      if (engineSwap && !engineSwap.done) return send(res, 409, { ok: false, error: "a swap is already going" });
      void runSource(ref, sourceId);
      return send(res, 200, { ok: true, started: { ref, sourceId } });
    }
    const m = /^\/tool\/([a-z_]+)$/.exec(url.pathname);
    if (req.method === "POST" && m) {
      const name = m[1] as ToolName;
      if (!TOOL_NAMES.includes(name)) return send(res, 404, { ok: false, error: `unknown tool ${name}` });
      const handler = handlers[name];
      if (!handler) return send(res, 501, { ok: false, error: `${name} is not implemented` });
      return send(res, 200, { ok: true, result: await handler(await readJson(req)) });
    }
    return send(res, 404, { ok: false, error: "not found" });
  } catch (err) {
    return send(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

await engine.start();
await writeGridFeed();
setInterval(() => { void writeGridFeed(); }, 1500);
const port = enginePort();
server.listen(port, ENGINE_HOST, () => console.log(`dextractor FULL engine ${ENGINE_VERSION} on http://${ENGINE_HOST}:${port}`));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => { void engine.close(); server.close(() => process.exit(0)); });
