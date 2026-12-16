// Closeness loop (round 57): use the closeness score as a loop.
//
//   tsx scripts/closeness-loop.ts <image> <slug> [--label Name] [--record dir]
//     [--rounds 3] [--budget-tokens 60000] [--model auto]
//
// 1. Extract the image, generate the library, render the generated Settings
//    screen at the image's size in the extracted style, and score it against
//    the source (the closeness score: per-token differences and one overall
//    image-similarity number).
// 2. Send the worst tokens and regions (with their crops) to a Fireworks model
//    through Nexus (FIREWORKS_API_KEY / FIREWORKS_BASE_URL from your own key or
//    the Nexus profile) and let it propose token changes.
// 3. Apply a change only if the re-rendered closeness goes up and every
//    measured value stays within its pixel tolerance; otherwise refuse it, the
//    way the gate refuses a patch.
// 4. Stop on no improvement, after --rounds 3, or on the token budget.

import { createServer } from "node:http";
import { spawn, spawnSync, execFileSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, cpSync, rmSync } from "node:fs";
import { join, relative, resolve, isAbsolute, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { differenceCiede2000, parse } from "culori";
import { extractImage, readImage } from "../generator/image.ts";
import { imageSimilarity, tokenCloseness } from "../generator/closeness.ts";
import { applyTokenChange, checkMeasuredTolerance, editableTokens, type TokenChange } from "../generator/closeness-loop.ts";
import { aliasTarget, flattenTokens, validateTokens, type TokenDoc } from "../generator/contract/tokens.ts";
import { cssVarName } from "../generator/tokens-css.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated"];
const dE = differenceCiede2000();
const de = (a: string, b: string) => { try { return dE(parse(a)!, parse(b)!); } catch { return Infinity; } };
const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const fail = (s: string): never => { console.error(`\ncloseness-loop stopped: ${s}`); process.exit(1); };
const log = (s: string) => console.log(s);

function freePort(): number {
  const srv = createServer();
  srv.listen(0);
  const port = (srv.address() as { port: number }).port;
  srv.close();
  return port;
}
async function waitFor(url: string, what: string, ms = 60000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  fail(`${what} did not answer at ${url} within ${ms / 1000} s`);
}
function cleanTree(): boolean {
  try { return execFileSync("git", ["status", "--porcelain", ...RESTORE], { cwd: root }).toString().trim() === ""; } catch { return false; }
}
function tsx(script: string, args: string[], env: NodeJS.ProcessEnv = process.env): { status: number; out: string; ms: number } {
  const started = Date.now();
  const res = spawnSync("node", ["--import", "tsx", script, ...args], { cwd: root, encoding: "utf8", env });
  return { status: res.status ?? 1, out: `${res.stdout ?? ""}${res.stderr ?? ""}`, ms: Date.now() - started };
}
const children: ChildProcess[] = [];
function stopAll(): void {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
}

type RegionDiff = { region: number; kind: string; source: { color: string; radiusPx: number | null; w: number; h: number }; rendered: { kind: string; color: string; radiusPx: number | null; w: number; h: number } | null; colourDeltaE: number | null; radiusDiffPx: number | null; crop: string | null };
type Score = { overall: number; similarity: ReturnType<typeof imageSimilarity>; tokens: ReturnType<typeof tokenCloseness>; regions: RegionDiff[]; screen: string };

async function renderScreen(page: Page, appUrl: string, width: number, height: number, mode: string, outPath: string): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(`${appUrl}/?page=settings&fixture=en&mode=${mode}&dir=ltr`, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; } *, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
  await page.evaluate(async () => { await (document as any).fonts.ready; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: outPath });
}

function regionDiffs(source: ReturnType<typeof extractImage>, rendered: ReturnType<typeof extractImage>, meta: any): RegionDiff[] {
  const crops: { region: number; kind: string; file: string }[] = meta.crops ?? [];
  const ren = rendered.regions ?? [];
  const out: RegionDiff[] = [];
  (source.regions ?? []).forEach((r, i) => {
    if (!(r.kind === "button" || r.kind === "pill" || r.kind === "card" || r.glass)) return;
    const sameKind = ren.filter((x) => x.kind === r.kind);
    const pool = sameKind.length ? sameKind : ren;
    let best: (typeof ren)[number] | null = null, bestD = Infinity;
    for (const x of pool) { const d = de(r.color, x.color); if (d < bestD) { bestD = d; best = x; } }
    out.push({
      region: i, kind: r.kind,
      source: { color: r.color, radiusPx: r.radiusPx, w: r.w, h: r.h },
      rendered: best ? { kind: best.kind, color: best.color, radiusPx: best.radiusPx, w: best.w, h: best.h } : null,
      colourDeltaE: best ? r1(bestD) : null,
      radiusDiffPx: best && r.radiusPx !== null && best.radiusPx !== null ? Math.abs(best.radiusPx - r.radiusPx) : null,
      crop: crops.find((c) => c.region === i)?.file ?? null,
    });
  });
  return out.sort((a, b) => (b.colourDeltaE ?? 0) + (b.radiusDiffPx ?? 0) * 2 - ((a.colourDeltaE ?? 0) + (a.radiusDiffPx ?? 0) * 2));
}

async function scoreRender(page: Page, appUrl: string, width: number, height: number, mode: string, outPath: string, sourcePng: ReturnType<typeof readImage>, source: ReturnType<typeof extractImage>, sourceTokens: TokenDoc, meta: any): Promise<Score> {
  await renderScreen(page, appUrl, width, height, mode, outPath);
  const renderedPng = readImage(outPath);
  const rendered = extractImage(outPath);
  const similarity = imageSimilarity(sourcePng, renderedPng);
  const tokenSizes = (() => { try { return Object.values((sourceTokens as any)?.ref?.font?.size ?? {}).map((t: any) => Number(t?.$value?.value)).filter((n) => Number.isFinite(n)); } catch { return []; } })();
  const tokens = tokenCloseness(source, rendered, { sourceTypeTokens: tokenSizes });
  return { overall: similarity.overall, similarity, tokens, regions: regionDiffs(source, rendered, meta), screen: outPath };
}

type ModelReply = { served: string; inputTokens: number; outputTokens: number; ms: number; changes: TokenChange[]; note?: string };

async function callModel(system: string, user: string, model: string): Promise<ModelReply> {
  const key = process.env.FIREWORKS_API_KEY ?? "";
  if (!key) fail("this loop needs a Fireworks key: set FIREWORKS_API_KEY (and FIREWORKS_BASE_URL if not api.fireworks.ai) — your own key, or the Nexus profile's route");
  const base = (process.env.FIREWORKS_BASE_URL ?? "https://api.fireworks.ai/inference").replace(/\/+$/, "");
  const t0 = performance.now();
  const res = await fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-fireworks-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: 8192, system, messages: [{ role: "user", content: [{ type: "text", text: user }] }] }),
  });
  const body = await res.text();
  if (!res.ok) fail(`model HTTP ${res.status}: ${body.slice(0, 200).replace(/fw_[A-Za-z0-9]+/g, "[redacted]")}`);
  const j = JSON.parse(body) as { model?: string; content?: { type: string; text?: string; thinking?: string }[]; usage?: { input_tokens?: number; output_tokens?: number }; stop_reason?: string };
  const text = (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  const ms = Math.round(performance.now() - t0);
  const first = text.indexOf("{"), last = text.lastIndexOf("}");
  const baseReply = { served: j.model ?? model, inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0, ms };
  if (first < 0 || last <= first) return { ...baseReply, changes: [], note: `reply had no JSON object (stop ${j.stop_reason ?? "?"}, ${text.length} chars)` };
  try {
    const parsed = JSON.parse(text.slice(first, last + 1)) as { changes?: unknown };
    const changes = (Array.isArray(parsed.changes) ? parsed.changes : []).filter((c): c is TokenChange => !!c && typeof c === "object" && typeof (c as any).path === "string").slice(0, 8);
    return { ...baseReply, changes };
  } catch {
    return { ...baseReply, changes: [], note: "reply JSON did not parse" };
  }
}

const SETTINGS_COMPONENTS = ["Button", "TextField", "Select", "Switch", "Checkbox", "Card"];

/** CSS custom properties the Settings screen and the library components it uses actually reference. */
function demoScreenVars(): Set<string> {
  const vars = new Set<string>();
  const files = [
    ...SETTINGS_COMPONENTS.map((n) => join(root, "app/src/generated/library", n, "look.module.css")),
    join(root, "app/src/screens/screens.module.css"),
    join(root, "app/src/screens/layout.tsx"),
  ];
  for (const f of files) {
    if (!existsSync(f)) continue;
    for (const m of readFileSync(f, "utf8").matchAll(/--[a-z0-9-]+/g)) vars.add(m[0]);
  }
  return vars;
}

/** Direct-value editable tokens that the demo screen's stylesheets reference (directly or through an alias). */
function usedEditable(current: TokenDoc, usedVars: Set<string>) {
  const all = editableTokens(current);
  const byPath = new Map(all.map((t) => [t.path, t]));
  const paths = new Set<string>();
  for (const [path, token] of flattenTokens(current)) {
    if (!usedVars.has(cssVarName(path))) continue;
    if (byPath.has(path)) paths.add(path);
    const target = aliasTarget((token as any).$value);
    if (target && byPath.has(target)) paths.add(target);
  }
  return all.filter((t) => paths.has(t.path));
}

function promptFor(score: Score, current: TokenDoc, label: string, width: number, height: number, imageRel: string, usedVars: Set<string>): { system: string; user: string } {
  const system = "You tune design tokens for a demo screen so that it looks closer to a source design image. The screen is the generated Settings screen rendered in the extracted style at the source image's size. Reply with ONLY one JSON object, no prose, no code fence: {\"changes\":[{\"path\":\"<token path>\",\"value\":<new value>,\"why\":\"<short reason>\"}]}. Propose at most 5 changes, the smallest set that should improve closeness. The overall number is the mean of colour similarity (1 - mean deltaE/100) and structure similarity (luma correlation) on a 32x32 grid, so changes to large visible areas (backgrounds, surfaces, borders, card/field sizes, spacing and type sizes the screen uses) move it most; small details may not move it at all. Values: colours as \"#rrggbb\", dimensions as a number of px, numbers as numbers. Never change alias tokens. Measured and inferred tokens may only move within their stated tolerance; derived and default tokens are free to change. Only use token paths from the list.";
  const c = score.tokens;
  const lines: string[] = [];
  lines.push(`Source image: ${imageRel} (${width}x${height}). Demo screen: the generated Settings screen rendered at that size in the extracted style.`);
  lines.push(`Closeness now: overall image similarity ${score.overall} (1 = identical). Colour similarity ${score.similarity.colourSimilarity} (mean deltaE ${score.similarity.meanDeltaE}), structure similarity ${score.similarity.structureSimilarity}.`);
  lines.push(`Per-token differences: colour mean deltaE ${c.colour.meanDeltaE ?? "—"} (dominant ${c.colour.dominantDeltaE ?? "—"}); radius mean ${c.radius.meanDiffPx ?? "—"} px; spacing mean ${c.spacing.meanDiffPx ?? "—"} px; type size mean ${c.typeSize.meanDiffPx ?? "—"} px.`);
  lines.push(`Worst colour matches (source -> rendered screen, deltaE): ${c.colour.matched.slice().sort((a, b) => b.deltaE - a.deltaE).map((m) => `${m.source} -> ${m.rendered} (${m.deltaE})`).join("; ") || "none"}`);
  if (c.radius.pairs.length) lines.push(`Radius (source -> rendered, px): ${c.radius.pairs.map((p) => `${p.source} -> ${p.rendered}`).join("; ")}`);
  if (c.spacing.pairs.length) lines.push(`Spacing gaps (source -> rendered, px): ${c.spacing.pairs.map((p) => `${p.source} -> ${p.rendered}`).join("; ")}`);
  if (c.typeSize.pairs.length) lines.push(`Type size (source -> rendered, px; ${c.typeSize.basis}): ${c.typeSize.pairs.map((p) => `${p.source} -> ${p.rendered}`).join("; ")}`);
  lines.push("Worst regions (measured on the source, nearest region on the rendered screen, source crop):");
  for (const r of score.regions.slice(0, 6)) {
    lines.push(`- region #${r.region} ${r.kind}: source fill ${r.source.color} ${r.source.w}x${r.source.h} radius ${r.source.radiusPx ?? "—"}px; rendered nearest ${r.rendered ? `${r.rendered.kind} fill ${r.rendered.color} ${r.rendered.w}x${r.rendered.h} radius ${r.rendered.radiusPx ?? "—"}px` : "none"}; colour deltaE ${r.colourDeltaE ?? "—"}; radius diff ${r.radiusDiffPx ?? "—"}px; crop ${r.crop ?? "—"}`);
  }
  const editable = usedEditable(current, usedVars);
  lines.push("Editable tokens used by the demo screen (path = current value [reason_kind; tolerance]):");
  for (const t of editable) lines.push(`${t.path} = ${t.value} [${t.reason}; ${t.tolerance}]`);
  lines.push(`Reply now with the JSON object of at most 5 changes for ${label}.`);
  return { system, user: lines.join("\n") };
}

function summarize(score: Score): string {
  const c = score.tokens;
  return `overall ${score.overall} · colour ΔE ${c.colour.meanDeltaE ?? "—"} · radius Δ${c.radius.meanDiffPx ?? "—"}px · spacing Δ${c.spacing.meanDiffPx ?? "—"}px · type Δ${c.typeSize.meanDiffPx ?? "—"}px`;
}
function tokenValue(doc: TokenDoc, path: string): string {
  const t = flattenTokens(doc).get(path) as any;
  if (!t) return "?";
  if (typeof t.$value === "string") return t.$value;
  if (t.$value && typeof t.$value === "object" && typeof t.$value.hex === "string") return t.$value.hex;
  if (t.$value && typeof t.$value === "object" && typeof t.$value.value === "number") return `${t.$value.value}${t.$value.unit ?? ""}`;
  return JSON.stringify(t.$value);
}

async function main(): Promise<void> {
  const positional = process.argv.slice(2).filter((a, i) => i === 0 || !a.startsWith("--"))[0];
  const imageArg = positional;
  const slug = process.argv[3];
  if (!imageArg || !slug || slug.startsWith("--")) fail("usage: tsx scripts/closeness-loop.ts <image> <slug> [--label Name] [--record dir] [--rounds 3] [--budget-tokens 60000] [--model auto]");
  const imagePath = isAbsolute(imageArg) ? imageArg : resolve(root, imageArg);
  if (!existsSync(imagePath)) fail(`image not found: ${imageArg}`);
  const imageRel = relative(root, imagePath);
  const insideRepo = !imageRel.startsWith("..") && !isAbsolute(imageRel);
  const recordDir = arg("--record");
  if (recordDir && !insideRepo) fail("--record takes only an image inside this repository; keep other images local and gitignored");
  const label = arg("--label") ?? slug.replace(/[-_]/g, " ");
  const rounds = Math.max(1, Number(arg("--rounds") ?? "3") || 3);
  const budget = Number(arg("--budget-tokens") ?? "60000") || 60000;
  const model = arg("--model") ?? "auto";
  if (!process.env.FIREWORKS_API_KEY) fail("this loop needs a Fireworks key: FIREWORKS_API_KEY (your own key, or the Nexus profile's route). The no-key path is npm run demo:image.");
  const wasClean = cleanTree();
  let restored = false;
  const restore = () => {
    if (restored) return; restored = true;
    stopAll();
    try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); log(`  restored     ${RESTORE.join(", ")}`); }
    catch { log(`  note         could not restore ${RESTORE.join(", ")}; run git checkout -- ${RESTORE.join(", ")}`); }
  };
  const started = Date.now();
  log("dextractor closeness loop · Fireworks model through Nexus proposes token changes; the gate accepts only what raises closeness inside the measured pixel tolerances\n");
  log(`  image        ${insideRepo ? imageRel : imageArg}`);
  log(`  slug         ${slug}`);
  try {
    const ex = tsx("scripts/extract-image.ts", [imagePath, slug, "--label", label]);
    if (ex.status !== 0) fail(`extract:image exited ${ex.status}:\n${ex.out.trim()}`);
    const dir = join(root, "extractions", slug);
    const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
    const originalTokens = JSON.parse(readFileSync(join(dir, "tokens.json"), "utf8")) as TokenDoc;
    const valid = validateTokens(originalTokens);
    if (!valid.valid) fail("extracted tokens.json is invalid");
    const gen0 = tsx("scripts/generate-library.ts", [slug]);
    if (gen0.status !== 0) fail(`generate:library exited ${gen0.status}:\n${gen0.out.trim()}`);
    log(`  extract      ${meta.tokenCounts?.total ?? "?"} tokens · ${meta.stats?.measured ?? "?"} measured · ${meta.stats?.inferred ?? 0} inferred · ${meta.polarity}`);

    const appPort = freePort();
    const appUrl = `http://127.0.0.1:${appPort}`;
    children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
    await waitFor(appUrl, "the app");
    const sourcePng = readImage(imagePath);
    const width = sourcePng.width, height = sourcePng.height;
    const mode = meta.polarity === "dark" ? "dark" : "light";
    const source = extractImage(imagePath);
    const cdir = join(dir, "closeness");
    mkdirSync(cdir, { recursive: true });
    const browser: Browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    let current: Score;
    let workingTokens = structuredClone(originalTokens) as TokenDoc;
    try {
      const beforePath = join(cdir, "before.png");
      current = await scoreRender(page, appUrl, width, height, mode, beforePath, sourcePng, source, workingTokens, meta);
      log(`  before       ${summarize(current)}`);
      const before = { overall: current.overall, similarity: current.similarity, perToken: current.tokens, regions: current.regions, screen: "closeness/before.png" };
      const tokensBefore = structuredClone(workingTokens) as TokenDoc;

      type RoundLog = { round: number; model: string; served?: string; inputTokens: number; outputTokens: number; ms: number; note?: string; proposed: TokenChange[]; accepted: { path: string; from: string; to: string; why?: string; closenessBefore: number; closenessAfter: number }[]; refused: { path: string; value: unknown; why: string }[] };
      const roundLogs: RoundLog[] = [];
      let usedTokens = 0;
      let stopReason = `after ${rounds} round${rounds === 1 ? "" : "s"}`;
      const tokensPath = join(dir, "tokens.json");
      for (let round = 1; round <= rounds; round++) {
        if (usedTokens >= budget) { stopReason = "token budget"; break; }
        const { system, user } = promptFor(current, workingTokens, label, width, height, insideRepo ? imageRel : imageArg, demoScreenVars());
        const reply = await callModel(system, user, model);
        usedTokens += reply.inputTokens + reply.outputTokens;
        const accepted: RoundLog["accepted"] = [];
        const refused: RoundLog["refused"] = [];
        log(`  round ${round}    model ${model} (served ${reply.served}) · ${reply.inputTokens} in / ${reply.outputTokens} out tokens · ${reply.ms} ms · proposed ${reply.changes.length}${reply.note ? ` (${reply.note})` : ""}`);
        for (const change of reply.changes) {
          const path = String(change.path ?? "");
          const from = tokenValue(workingTokens, path);
          const applied = applyTokenChange(workingTokens, change);
          if (!applied.ok) { refused.push({ path, value: change.value, why: applied.why }); log(`    refused  ${path} -> ${JSON.stringify(change.value)}: ${applied.why}`); continue; }
          const tol = checkMeasuredTolerance(originalTokens, applied.tokens);
          if (!tol.ok) {
            const why = `measured value out of tolerance: ${tol.violations.map((v) => `${v.path} (${v.why})`).join("; ")}`;
            refused.push({ path, value: change.value, why }); log(`    refused  ${path} ${from} -> ${JSON.stringify(change.value)}: ${why}`); continue;
          }
          writeFileSync(tokensPath, JSON.stringify(applied.tokens, null, 2) + "\n");
          const gen = tsx("scripts/generate-library.ts", [slug]);
          if (gen.status !== 0) {
            writeFileSync(tokensPath, JSON.stringify(workingTokens, null, 2) + "\n");
            const why = `generate:library failed: ${gen.out.trim().split("\n").slice(-2).join(" ").slice(0, 160)}`;
            refused.push({ path, value: change.value, why }); log(`    refused  ${path}: ${why}`); continue;
          }
          await new Promise((r) => setTimeout(r, 250));
          const after = await scoreRender(page, appUrl, width, height, mode, join(cdir, "candidate.png"), sourcePng, source, workingTokens, meta);
          if (after.overall > current.overall + 0.0005) {
            const to = tokenValue(applied.tokens, path);
            accepted.push({ path, from, to, why: change.why, closenessBefore: current.overall, closenessAfter: after.overall });
            workingTokens = applied.tokens;
            current = after;
            log(`    accepted ${path} ${from} -> ${to} · closeness ${accepted[accepted.length - 1].closenessBefore} -> ${after.overall}${change.why ? ` · ${change.why}` : ""}`);
          } else {
            writeFileSync(tokensPath, JSON.stringify(workingTokens, null, 2) + "\n");
            tsx("scripts/generate-library.ts", [slug]);
            const why = `closeness did not go up: ${current.overall} -> ${after.overall}`;
            refused.push({ path, value: change.value, why }); log(`    refused  ${path} ${from} -> ${JSON.stringify(change.value)}: ${why}`);
          }
        }
        roundLogs.push({ round, model, served: reply.served, inputTokens: reply.inputTokens, outputTokens: reply.outputTokens, ms: reply.ms, ...(reply.note ? { note: reply.note } : {}), proposed: reply.changes, accepted, refused });
        if (accepted.length === 0) { stopReason = "no improvement"; break; }
        if (usedTokens >= budget) { stopReason = "token budget"; break; }
      }
      await renderScreen(page, appUrl, width, height, mode, join(cdir, "after.png"));
      const after = current;
      log(`  after        ${summarize(after)}`);
      log(`  stop         ${stopReason} · ${roundLogs.reduce((a, r) => a + r.accepted.length, 0)} accepted, ${roundLogs.reduce((a, r) => a + r.refused.length, 0)} refused, ${usedTokens} tokens in ${roundLogs.length} round(s), ${((Date.now() - started) / 1000).toFixed(1)} s`);

      const loop = {
        what: `closeness loop — a Fireworks model through Nexus proposes token changes after the generated Settings screen is scored against the source image; a change is accepted only if the re-rendered closeness goes up and every measured value stays within its pixel tolerance`,
        at: new Date().toISOString(),
        command: `tsx scripts/closeness-loop.ts ${process.argv.slice(2).join(" ")}`,
        image: insideRepo ? imageRel : imageArg,
        slug,
        label,
        imageSize: `${width}x${height}`,
        demoScreen: "the generated Settings screen rendered at the source image's size in the extracted style",
        tolerances: { colourDeltaE: 2, dimensionPx: 1, weight: 100, ratio: 0.05 },
        before: { overall: before.overall, similarity: before.similarity, perToken: before.perToken, regions: before.regions },
        after: { overall: after.overall, similarity: after.similarity, perToken: after.tokens, regions: after.regions },
        rounds: roundLogs,
        totals: { rounds: roundLogs.length, accepted: roundLogs.reduce((a, r) => a + r.accepted.length, 0), refused: roundLogs.reduce((a, r) => a + r.refused.length, 0), tokens: usedTokens, budgetTokens: budget },
        stopReason,
        screens: { before: "closeness/before.png", after: "closeness/after.png" },
        elapsedMs: Date.now() - started,
      };
      writeFileSync(join(cdir, "loop.json"), JSON.stringify(loop, null, 2) + "\n");

      // Put the before/after result in the design sheet and report when present.
      const para = `<p id="closeness-loop"><strong>Closeness loop, before to after:</strong> overall image similarity <strong>${before.overall} → ${after.overall}</strong> (colour ΔE ${before.perToken.colour.meanDeltaE ?? "—"} → ${after.tokens.colour.meanDeltaE ?? "—"}, radius Δ${before.perToken.radius.meanDiffPx ?? "—"} → Δ${after.tokens.radius.meanDiffPx ?? "—"} px, spacing Δ${before.perToken.spacing.meanDiffPx ?? "—"} → Δ${after.tokens.spacing.meanDiffPx ?? "—"} px, type Δ${before.perToken.typeSize.meanDiffPx ?? "—"} → Δ${after.tokens.typeSize.meanDiffPx ?? "—"} px); ${loop.totals.accepted} change(s) accepted, ${loop.totals.refused} refused over ${loop.totals.rounds} round(s); stop: ${stopReason}; ${usedTokens} tokens. <a href="closeness/before.png">before</a> · <a href="closeness/after.png">after</a></p>`;
      const section = `<h2>Closeness loop: before and after</h2>\n${para}`;
      for (const file of ["design-sheet.html", "report.html"]) {
        const path = join(dir, file);
        if (!existsSync(path)) continue;
        const html = readFileSync(path, "utf8");
        if (html.includes("Closeness loop, before to after")) continue;
        const placeholder = /<p[^>]*id="closeness"[^>]*>[\s\S]*?<\/p>/;
        writeFileSync(path, placeholder.test(html) ? html.replace(placeholder, para) : html.replace("</body>", `${section}</body>`));
      }

      if (recordDir) {
        const outDir = isAbsolute(recordDir) ? recordDir : join(root, recordDir);
        mkdirSync(outDir, { recursive: true });
        cpSync(cdir, join(outDir, "closeness"), { recursive: true });
        writeFileSync(join(outDir, "loop.json"), JSON.stringify(loop, null, 2) + "\n");
        writeFileSync(join(outDir, "tokens-before.json"), JSON.stringify(tokensBefore, null, 2) + "\n");
        writeFileSync(join(outDir, "tokens-after.json"), JSON.stringify(workingTokens, null, 2) + "\n");
        for (const file of ["design-sheet.html", "report.html"]) {
          const src = join(dir, file);
          if (existsSync(src)) copyFileSync(src, join(outDir, file));
        }
        if (existsSync(join(dir, "crops"))) cpSync(join(dir, "crops"), join(outDir, "crops"), { recursive: true });
        log(`  record       ${relative(root, outDir)}/loop.json, closeness/before.png, closeness/after.png, tokens-before.json, tokens-after.json, design-sheet.html, report.html`);
      }
    } finally {
      await browser.close().catch(() => {});
    }
    restore();
  } finally {
    stopAll();
    await new Promise((r) => setTimeout(r, 400));
    restore();
  }
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => { stopAll(); process.exit(process.exitCode ?? 0); });
