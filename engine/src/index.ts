// Dextractor engine daemon.
//
// Piece 1 shipped the transport and `hello`. Piece 3 adds the thin slice
// through Button: two persistent Playwright pages (Rest and 200% zoom), the
// probe and tile score, `run_grid`, `round`, `get_defects` and `submit_patch`
// with the gate (G1 hunks, G2 anti-cheat, G3 parse and console, G4 tiles,
// G5 fidelity). The engine is the only writer of workspace/.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { appendFileSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { ENGINE_HOST, enginePort, ENGINE_VERSION, TOOL_NAMES, type ToolName } from "../../shared/protocol.ts";
import { applyHunks, tileGate, type Hunk, type TileScore as GateTileScore } from "./gate/decide.ts";
import { collectFindingsInPage, scoreFindings, type Finding, type TileScore } from "./probe.ts";
import { buildTokenTable, t2Findings } from "./css-rules.ts";
import { checkAntiCheat } from "./anticheat.ts";
import { captureRestInstances, fidelityViolations, type InstanceShot } from "./fidelity.ts";
import {
  BUTTON_LOOK,
  SHOWCASE,
  TOKENS_CSS,
  ensureWorkspace,
  hashWorkspace,
  readWorkspace,
  resolveWorkspaceFile,
  tokenValues,
  workspaceDir,
  writeWorkspace,
} from "./workspace.ts";

const startedAt = Date.now();

const scoring = JSON.parse(readFileSync(new URL("../../spec/scoring.json", import.meta.url), "utf8"));
const FID = scoring.fidelity;

type Viewport = { width: number; height: number };
const COLUMNS: Record<"rest" | "zoom200", Viewport> = {
  rest: scoring.grid.columns.find((c: { id: string }) => c.id === "rest").viewport,
  zoom200: scoring.grid.columns.find((c: { id: string }) => c.id === "zoom200").viewport,
};

// ---- workspace and state ---------------------------------------------------

ensureWorkspace();

const committed = new Map<string, string>();
for (const rel of [TOKENS_CSS, SHOWCASE, BUTTON_LOOK]) committed.set(rel, readWorkspace(rel));
let committedHashes = hashWorkspace();

type Pages = { rest: Page; zoom200: Page };
let browser: Browser | null = null;
let pages: Pages | null = null;
let consoleErrors: string[] = [];
let baseline: InstanceShot[] | null = null;
let baselineCanvas = "rgb(255, 255, 255)";
let lastScores: Record<string, TileScore> = {};
let acceptedCount = 0;
let revertedCount = 0;
let recheckTimes: number[] = [];
let refused: { file: string; hunks: Hunk[]; reason: string }[] = [];
let round = 0;
let wave = 1;

async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => r(null)));
  });
}

async function ensurePages(): Promise<Pages> {
  if (pages) return pages;
  browser = await chromium.launch();
  const context = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: "reduce" });
  // tsx/esbuild wraps named functions with a `__name` helper; the probe is
  // serialized into the page, so define a no-op there before it runs.
  await context.addInitScript("globalThis.__name = function (f) { return f; };");
  const rest = await context.newPage();
  const zoom200 = await context.newPage();
  for (const page of [rest, zoom200]) {
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));
  }
  await rest.setViewportSize(COLUMNS.rest);
  await zoom200.setViewportSize(COLUMNS.zoom200);
  const url = `http://${ENGINE_HOST}:${enginePort()}/w/${SHOWCASE}`;
  await rest.goto(url);
  await zoom200.goto(url);
  await settle(rest);
  await settle(zoom200);
  pages = { rest, zoom200 };
  baselineCanvas = await rest.evaluate(() => getComputedStyle(document.body).backgroundColor);
  baseline = await captureRestInstances(rest);
  return pages;
}

async function reloadAll(): Promise<void> {
  if (!pages) return;
  consoleErrors = [];
  await Promise.all([pages.rest.reload(), pages.zoom200.reload()]);
  await Promise.all([settle(pages.rest), settle(pages.zoom200)]);
}

async function probePage(page: Page, tileId: string): Promise<TileScore> {
  const raw = await page.evaluate(collectFindingsInPage as any, { pageKind: "showcase" });
  const findings: Finding[] = raw as Finding[];
  if (tileId === "button@rest") {
    findings.push(...t2Findings(readWorkspace(BUTTON_LOOK), buildTokenTable(readWorkspace(TOKENS_CSS))));
  }
  return scoreFindings(findings);
}

async function probeGrid(): Promise<Record<string, TileScore>> {
  const p = await ensurePages();
  const rest = await probePage(p.rest, "button@rest");
  const zoom = await probePage(p.zoom200, "button@zoom200");
  lastScores = { "button@rest": rest, "button@zoom200": zoom };
  return lastScores;
}

const gateScore = (t: TileScore): GateTileScore => ({ hard: t.hard, soft: t.soft, rules: t.rules });

// ---- tools -----------------------------------------------------------------

const ANTI_CHEAT_CTX = {
  requiredParts: ["root", "label"],
  optionalParts: ["stateLayer", "spinner", "icon"],
  slotTruncate: { label: false },
  minFontSizePx: 12,
  assignedFile: BUTTON_LOOK,
};

function packetFor(file: string) {
  const source = readWorkspace(file);
  const defects = Object.entries(lastScores).flatMap(([tile, t]) =>
    t.findings.map((f) => ({ tile, rule: f.rule, selector: f.part, measured: f.measured, expected: f.expected, message: f.message })),
  );
  return {
    file,
    source,
    defects,
    gateRules: [
      "G1: each hunk's old text must occur exactly once in the file.",
      "G2 anti-cheat: no overflow/contain/clip/mask clipping; no scale/matrix/perspective/zoom/clip-path/content-visibility; no word-break: break-all, negative letter/word-spacing, font-stretch or font-size-adjust; no asymmetric 4-value shorthands; no font-size below 12px on a required part; no padding zeroed under a query; no display:none, visibility:hidden/collapse, opacity<0.5, filter opacity/blur, transparent text on a required part; no ellipsis/line-clamp without truncate:true; no !important; no new literal color/length/duration or var() fallback; no position:fixed or negative offsets; no :global, @import, custom-property declarations or unscoped element/root selectors.",
      "G3: the file must parse and the page must log no console.error.",
      "G4: no scoped tile may rise, no hard-rule count may rise, and at least one scoped tile must fall.",
      "G5 fidelity: every Rest instance may change at most 15% of its pixels, grow at most 2px in height or 4px in width, and must keep its background-color, text color, border-color (all sides), border-radius (all corners), font-family, font-size and font-weight.",
    ],
    tokens: [...readWorkspace(TOKENS_CSS).matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]),
    slots: [{ name: "label", part: "label", takes: "text", maxLength: 24, truncate: false }],
    fidelityLimit: { maxChangedShare: FID.pixelDiff.maxChangedShare, maxBoxDeltaHeightPx: FID.pixelDiff.maxBoxDeltaHeightPx, maxBoxDeltaWidthPx: FID.pixelDiff.maxBoxDeltaWidthPx },
    earlierRefusedPatches: refused.filter((r) => r.file === file).slice(-5),
  };
}

async function submitPatch(input: Record<string, unknown>) {
  const file = String(input.file ?? "");
  const hunks = (input.hunks as Hunk[]) ?? [];

  // AC9 + path canonicalization.
  try {
    resolveWorkspaceFile(file);
  } catch (err) {
    return { accepted: false, why: `ANTI_CHEAT: AC9 ${(err as Error).message}` };
  }
  if (file !== BUTTON_LOOK) return { accepted: false, why: `ANTI_CHEAT: AC9 patches only ${BUTTON_LOOK}` };

  // Synchronous out-of-band check before any probe.
  const now = hashWorkspace();
  for (const [rel, h] of now) {
    if (committedHashes.get(rel) !== h) {
      for (const [r, c] of committed) writeWorkspace(r, c);
      committedHashes = hashWorkspace();
      await reloadAll();
      return { accepted: false, why: "OUT_OF_BAND_EDIT: restored the engine's copy" };
    }
  }

  const before = readWorkspace(file);
  // G1
  const applied = applyHunks(before, hunks);
  if (!applied.ok) {
    refused.push({ file, hunks, reason: applied.reason });
    return { accepted: false, why: applied.reason };
  }
  const after = applied.result;

  // G2 anti-cheat.
  try {
    const violations = checkAntiCheat(before, after, ANTI_CHEAT_CTX);
    if (violations.length) {
      const why = violations.map((v) => `ANTI_CHEAT: ${v.rule} ${v.selector} ${v.declaration}`).join("; ");
      refused.push({ file, hunks, reason: why });
      return { accepted: false, why };
    }
  } catch (err) {
    return { accepted: false, why: `BUILD_ERROR: ${(err as Error).message}` };
  }

  // Probe the current state so the gate compares against what the fixer saw.
  const beforeScores = await probeGrid();
  const tilesBefore = Object.fromEntries(Object.entries(beforeScores).map(([k, v]) => [k, v.score]));
  const t0 = performance.now();
  writeWorkspace(file, after);
  await reloadAll();

  // G3: parse + console.
  if (consoleErrors.length) {
    writeWorkspace(file, before);
    await reloadAll();
    return { accepted: false, why: `BUILD_ERROR: ${consoleErrors[0]}` };
  }

  // G4.
  const scoresAfter = await probeGrid();
  const tilesAfter = Object.fromEntries(Object.entries(scoresAfter).map(([k, v]) => [k, v.score]));
  const gate = tileGate({
    patchedRow: "Button",
    containedBy: { Button: [] },
    before: Object.fromEntries(Object.entries(beforeScores).map(([k, v]) => [k, gateScore(v)])),
    after: Object.fromEntries(Object.entries(scoresAfter).map(([k, v]) => [k, gateScore(v)])),
    expected: ["button@rest", "button@zoom200"],
  });
  if (!gate.accept) {
    writeWorkspace(file, before);
    await reloadAll();
    revertedCount++;
    refused.push({ file, hunks, reason: gate.reason });
    return { accepted: false, why: gate.reason, tilesBefore, tilesAfter };
  }

  // G5 fidelity.
  const afterShots = await captureRestInstances((await ensurePages()).rest);
  const fid = baseline ? fidelityViolations(baseline, afterShots, baselineCanvas, {
    maxChangedShare: FID.pixelDiff.maxChangedShare,
    maxBoxDeltaHeightPx: FID.pixelDiff.maxBoxDeltaHeightPx,
    maxBoxDeltaWidthPx: FID.pixelDiff.maxBoxDeltaWidthPx,
    colorDeltaE2000Max: FID.invariants.colorDeltaE2000Max,
    radiusTolerancePx: FID.invariants.radiusTolerancePx,
    fontSizeTolerancePx: FID.invariants.fontSizeTolerancePx,
  }) : [];
  if (fid.length) {
    writeWorkspace(file, before);
    await reloadAll();
    revertedCount++;
    const why = `FIDELITY_INVARIANT: ${fid.join("; ")}`;
    refused.push({ file, hunks, reason: why });
    return { accepted: false, why, tilesBefore, tilesAfter };
  }

  // Accepted.
  const recheckMs = Math.round(performance.now() - t0);
  recheckTimes.push(recheckMs);
  acceptedCount++;
  committed.set(file, after);
  committedHashes = hashWorkspace();
  baseline = afterShots;
  appendFileSync(
    join(workspaceDir, "heal-log.jsonl"),
    JSON.stringify({ at: new Date().toISOString(), file, hunks, tilesBefore, tilesAfter, reason: hunks.map((h) => h.reason).join(" "), recheckMs, sourceId: "thin-slice", swapIndex: 0 }) + "\n",
  );
  return { accepted: true, tilesBefore, tilesAfter, recheckMs, changed: { "button@rest": tilesBefore["button@rest"], "button@zoom200": tilesBefore["button@zoom200"] } };
}

// ---- tools -----------------------------------------------------------------

type Handler = (input: Record<string, unknown>) => Promise<unknown> | unknown;

const handlers: Partial<Record<ToolName, Handler>> = {
  hello: (input) => ({
    reply: "hello from the dextractor engine",
    echo: typeof input.message === "string" ? input.message : null,
    engineVersion: ENGINE_VERSION,
    enginePid: process.pid,
    uptimeMs: Date.now() - startedAt,
  }),
  run_grid: async () => {
    const scores = await probeGrid();
    const tiles = Object.entries(scores).map(([id, t]) => ({ id, row: "Button", column: id.split("@")[1], score: t.score, pass: t.score === 0, findings: t.findings }));
    const median = recheckTimes.length ? recheckTimes.slice().sort((a, b) => a - b)[Math.floor(recheckTimes.length / 2)] : null;
    return { tiles, total: tiles.length, medianRecheckMs: median };
  },
  round: async (input) => {
    if (input.action === "start") {
      round++;
      wave = Number(input.wave ?? 1);
      const scores = await probeGrid();
      const failing = Object.entries(scores).filter(([, t]) => t.score > 0).map(([id, t]) => ({ tile: id, score: t.score }));
      return { round, wave, files: failing.length ? [{ file: BUTTON_LOOK, failingTiles: failing, rounds_used: 0 }] : [], needsYou: [] };
    }
    return { accepted: acceptedCount, reverted: revertedCount, greenBefore: 0, greenAfter: Object.values(lastScores).filter((t) => t.score === 0).length, needsYou: [] };
  },
  get_defects: async (input) => {
    await probeGrid();
    return packetFor(String(input.file ?? BUTTON_LOOK));
  },
  submit_patch: async (input) => submitPatch(input),
};

// ---- HTTP ------------------------------------------------------------------

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const MIME: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".json": "application/json" };

function serveWorkspace(res: ServerResponse, pathname: string): void {
  const rel = pathname.replace(/^\/w\//, "");
  try {
    const abs = resolveWorkspaceFile(rel);
    res.writeHead(200, { "content-type": MIME[extname(abs)] ?? "application/octet-stream" });
    res.end(readFileSync(abs));
  } catch {
    send(res, 404, { ok: false, error: `not found: ${pathname}` });
  }
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return {};
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("request body must be a JSON object");
  return parsed as Record<string, unknown>;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${ENGINE_HOST}`);
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, engineVersion: ENGINE_VERSION, pid: process.pid });
    if (req.method === "GET" && url.pathname.startsWith("/w/")) return serveWorkspace(res, url.pathname);
    const match = /^\/tool\/([a-z_]+)$/.exec(url.pathname);
    if (req.method === "POST" && match) {
      const name = match[1] as ToolName;
      if (!TOOL_NAMES.includes(name)) return send(res, 404, { ok: false, error: `unknown tool ${name}` });
      const handler = handlers[name];
      if (!handler) return send(res, 501, { ok: false, error: `${name} is not implemented yet` });
      const result = await handler(await readJson(req));
      return send(res, 200, { ok: true, result });
    }
    return send(res, 404, { ok: false, error: "not found" });
  } catch (err) {
    return send(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

const port = enginePort();
server.listen(port, ENGINE_HOST, () => {
  console.log(`dextractor engine ${ENGINE_VERSION} listening on http://${ENGINE_HOST}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void browser?.close();
    server.close(() => process.exit(0));
  });
}
