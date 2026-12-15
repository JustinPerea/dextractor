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
import { ENGINE_HOST, enginePort, ENGINE_VERSION, TOOL_NAMES, type ToolName } from "../../shared/protocol.ts";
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
  const projectKey = root.replace(/[^a-zA-Z0-9]+/g, "-");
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
      const add = (r: any, fixer: boolean) => {
        const k = r.displayModel ?? r.model;
        byModel[k] ??= { requests: 0, output: 0, fireworks: !!r.fireworks };
        byModel[k].requests++;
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

async function writeGridFeed() {
  const scores = engine.lastScores;
  const rows = [...JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8")).grid.rows.components, ...JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8")).grid.rows.screens, "orders-empty"];
  const cols = JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8")).grid.columns.map((c: any) => c.id);
  const tiles: Record<string, unknown> = {};
  for (const [id, t] of Object.entries(scores)) tiles[id] = { score: t.score, hard: t.hard, soft: t.soft, rules: t.rules };
  const total = Object.keys(tiles).length;
  const green = Object.values(scores).filter((t) => t.score === 0).length;
  const times = engine.recheckTimes.slice().sort((a, b) => a - b);
  const nexus = nexusUsage;
  const grid = { rows, columns: cols, tiles, source: slug(), summary: { total, green, failing: total - green, deterministic: true, medianRecheckMs: times.length ? times[Math.floor(times.length / 2)] : 0, accepted: engine.accepted, reverted: engine.reverted }, events: engine.events.slice(-40), nexus };
  writeFileSync(join(root, "app/public/grid-data.json"), JSON.stringify(grid, null, 2));
}

type Handler = (input: Record<string, unknown>) => Promise<unknown> | unknown;
const handlers: Partial<Record<ToolName, Handler>> = {
  hello: () => ({ reply: "hello from the dextractor full engine", engineVersion: ENGINE_VERSION, pid: process.pid, uptimeMs: Date.now() - startedAt }),
  extract_source: async (input) => {
    const ref = String(input.ref ?? "");
    const id = String(input.sourceId ?? new URL(ref).hostname.replace(/[^a-z0-9]+/gi, "-").toLowerCase());
    const out = await tsx("scripts/extract-site.ts", [ref, id, "--label", id]);
    const metaPath = join(root, "extractions", id, "meta.json");
    const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : {};
    return { sourceId: id, summary: { ok: meta.ok, polarity: meta.polarity, density: meta.density, tokens: meta.tokenCounts?.total }, signalsPath: metaPath, previews: [join(root, "extractions", id, "screenshot.png")], stdout: out.split("\n").slice(-2).join("\n") };
  },
  build_system: async (input) => {
    const sources = (input.sources as { sourceId: string }[]) ?? [];
    const id = sources[0]?.sourceId ?? slug();
    const dir = join(root, "extractions", id);
    const tokensPath = join(dir, "tokens.json");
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
    if (req.method === "GET" && url.pathname === "/grid.json") return send(res, 200, { rows: Object.keys(engine.lastScores), tiles: engine.lastScores });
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
