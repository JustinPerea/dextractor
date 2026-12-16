// Full-scale heal engine (piece 8): owns the generated library's look files,
// scores the 85-tile grid, and gates patches over all ten components and the
// two screens. Reuses the probe, T2/RTL, anti-cheat and tile gate.

import { createHash } from "node:crypto";
import { deriveContainedBy, SCREEN_FILES } from "./containment.ts";
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import { chromium, type Browser, type Page } from "playwright";
import { differenceCiede2000, rgb as toRgb } from "culori";
import { collectFindingsInPage, collectMotionFindingsInPage, scoreFindings, type Finding, type TileScore } from "./probe.ts";
import { buildTokenTable, t2Findings, rtlFindings } from "./css-rules.ts";
import { applyHunks, tileGate, type Hunk, type TileScore as GateTileScore } from "./gate/decide.ts";
import { checkAntiCheat } from "./anticheat.ts";
import { captureRestInstances, fidelityViolations, type FidelityLimits } from "./fidelity.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
const GEN = join(root, "app/src/generated");
const LIB = join(GEN, "library");
const scoring = JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8"));
const columns: { id: string; viewport: { width: number; height: number }; mode: string; dir: string; fixture: string }[] = scoring.grid.columns;
const componentRows: string[] = scoring.grid.rows.components;
const screenRows: string[] = scoring.grid.rows.screens;
const FIXTURE: Record<string, string> = { en: "en", "de-max": "demax", ar: "ar", "en-count-max": "max" };

/** The motion tokens from tokens.css: durations in ms and the standard easing. */
export function motionTokensFromCss(css: string): { durations: number[]; easing: string } {
  const durations: number[] = [];
  for (const m of css.matchAll(/--ref-motion-duration-[a-z]+:\s*([\d.]+)(ms|s)\s*;/g)) durations.push(parseFloat(m[1]) * (m[2] === "s" ? 1000 : 1));
  const easing = /--ref-motion-easing-standard:\s*([^;]+);/.exec(css)?.[1]?.trim() ?? "cubic-bezier(0, 0, 0.58, 1)";
  return { durations, easing };
}
// Which rows and screens contain each row, derived from the source for every
// patch (engine/src/containment.ts); G4 scopes a patch to all of them.
const containedBy = () => deriveContainedBy(join(GEN, "library"), join(GEN, "..", "screens"));
const de = differenceCiede2000();
const BASE = process.env.DEXTRACTOR_APP_URL ?? "http://127.0.0.1:5173";
const WAIT = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Manifest = { name: string; tier: string; contains?: string[]; quanta: { name: string; part: string; required?: boolean }[]; slots: { part: string; truncate: boolean; required?: boolean }[]; showcase: { instances: { state: string }[] } };

export class FullEngine {
  browser: Browser | null = null;
  pages = new Map<string, Page>();
  manifests: Record<string, Manifest> = {};
  tokenTable = buildTokenTable(readFileSync(join(GEN, "tokens.css"), "utf8"));
  motion: { durations: number[]; easing: string } = motionTokensFromCss(readFileSync(join(GEN, "tokens.css"), "utf8"));
  original = new Map<string, string>();
  hashes = new Map<string, string>();
  lastScores: Record<string, TileScore> = {};
  healMode = false;
  wave = 1;
  round = 0;
  accepted = 0;
  reverted = 0;
  roundsUsed = new Map<string, number>();
  noAcceptRounds = new Map<string, number>();
  needsYou = new Set<string>();
  refused: { file: string; hunks: Hunk[]; reason: string }[] = [];
  recheckTimes: number[] = [];
  servedBy = "unknown";
  /** Gate decisions, newest last, for the grid viewer and the diff drawer. */
  events: { at: string; component: string; accepted: boolean; why?: string; hunks: Hunk[]; tilesFixed?: string[]; recheckMs?: number }[] = [];
  consoleErrors: string[] = [];
  /** tokens.css and manifests.json, hashed and restored like the look files. */
  guarded: { path: string; original: string; hash: string }[] = [];
  readonly fidelityLimits: FidelityLimits = {
    maxChangedShare: scoring.fidelity.pixelDiff.maxChangedShare,
    maxBoxDeltaHeightPx: scoring.fidelity.pixelDiff.maxBoxDeltaHeightPx,
    maxBoxDeltaWidthPx: scoring.fidelity.pixelDiff.maxBoxDeltaWidthPx,
    colorDeltaE2000Max: scoring.fidelity.invariants.colorDeltaE2000Max,
    radiusTolerancePx: scoring.fidelity.invariants.radiusTolerancePx,
    fontSizeTolerancePx: scoring.fidelity.invariants.fontSizeTolerancePx,
  };

  fileOf(name: string): string {
    return join(LIB, name, "look.module.css");
  }

  async start(): Promise<void> {
    if (this.browser) await this.close();
    this.pages.clear();
    this.tokenTable = buildTokenTable(readFileSync(join(GEN, "tokens.css"), "utf8"));
    this.motion = motionTokensFromCss(readFileSync(join(GEN, "tokens.css"), "utf8"));
    this.manifests = JSON.parse(readFileSync(join(GEN, "manifests.json"), "utf8"));
    for (const name of componentRows) {
      const f = this.fileOf(name);
      const css = readFileSync(f, "utf8");
      this.original.set(name, css);
      this.hashes.set(name, createHash("sha256").update(css).digest("hex"));
    }
    this.guarded = [join(GEN, "tokens.css"), join(GEN, "manifests.json")].map((path) => {
      const original = readFileSync(path, "utf8");
      return { path, original, hash: createHash("sha256").update(original).digest("hex") };
    });
    this.browser = await chromium.launch();
    for (const job of this.jobs()) {
      const page = await this.browser.newPage({ viewport: job.column.viewport, deviceScaleFactor: 1 });
      page.on("console", (m) => { if (m.type() === "error") this.consoleErrors.push(m.text()); });
      page.on("pageerror", (e) => this.consoleErrors.push(String(e)));
      await page.addInitScript("globalThis.__name = function (f) { return f; };");
      // The motion column measures motion itself: reduced motion off for the
      // token comparison and on for the reduced-motion pass, and no freeze
      // style, or every duration would read as 0.
      await page.emulateMedia({ reducedMotion: job.column.id === "motion" ? "no-preference" : "reduce" });
      // Vite can be mid-restart right after a library is regenerated, which
      // shows up as ERR_SOCKET_NOT_CONNECTED. One retry covers it.
      try {
        await page.goto(this.urlFor(job), { waitUntil: "networkidle" });
      } catch {
        await new Promise((r) => setTimeout(r, 750));
        await page.goto(this.urlFor(job), { waitUntil: "networkidle" });
      }
      if (job.column.id !== "motion") await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
      await page.evaluate(async () => { await document.fonts.ready; });
      this.pages.set(job.key, page);
    }
    this.lastScores = await this.scoreAll();
  }

  async close(): Promise<void> {
    await this.browser?.close();
  }

  jobs() {
    const jobs: { key: string; kind: "showcase" | "orders" | "settings" | "orders-empty"; column: (typeof columns)[number] }[] = [];
    for (const column of columns) {
      jobs.push({ key: `showcase:${column.id}`, kind: "showcase", column });
      jobs.push({ key: `orders:${column.id}`, kind: "orders", column });
      jobs.push({ key: `settings:${column.id}`, kind: "settings", column });
    }
    jobs.push({ key: "orders-empty:rest", kind: "orders-empty", column: columns.find((c) => c.id === "rest")! });
    return jobs;
  }

  urlFor(job: { kind: string; column: (typeof columns)[number] }): string {
    const fixture = job.kind === "orders-empty" ? "empty" : FIXTURE[job.column.fixture] ?? "en";
    const pageName = job.kind === "showcase" ? "showcase" : job.kind === "orders-empty" ? "orders" : job.kind;
    const column = job.kind === "showcase" ? `&column=${job.column.id}` : "";
    return `${BASE}/?page=${pageName}&fixture=${fixture}&mode=${job.column.mode}&dir=${job.column.dir}${column}`;
  }

  async probe(job: { key: string; kind: string; column?: (typeof columns)[number] }): Promise<Finding[]> {
    const page = this.pages.get(job.key)!;
    const run = async () => (await page.evaluate(collectFindingsInPage as any, { pageKind: job.kind === "showcase" ? "showcase" : "screen", t1: this.tokenTable.t1 })) as Finding[];
    const isMotion = job.column?.id === "motion";
    const motion = this.motion ?? motionTokensFromCss(readFileSync(join(GEN, "tokens.css"), "utf8"));
    const runMotion = async (reduced: boolean) => (await page.evaluate(collectMotionFindingsInPage as any, { ...motion, reduced })) as Finding[];
    try {
      if (!isMotion) return await run();
      const normal = await run();
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const m1 = await runMotion(false);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const m2 = await runMotion(true);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      return [...normal, ...m1, ...m2];
    } catch (err) {
      // Vite can reload a page right after a library is regenerated, which
      // destroys the evaluation context mid-probe. Reload and probe once more.
      const why = err instanceof Error ? err.message : String(err);
      if (!/context was destroyed|navigation|Target closed|detached/i.test(why)) throw err;
      await page.goto(this.urlFor(job as never), { waitUntil: "networkidle" });
      if (!isMotion) await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
      await page.evaluate(async () => { await document.fonts.ready; });
      if (!isMotion) return await run();
      const normal = await run();
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const m1 = await runMotion(false);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const m2 = await runMotion(true);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      return [...normal, ...m1, ...m2];
    }
  }

  async scoreAll(): Promise<Record<string, TileScore>> {
    const byPage = new Map<string, Finding[]>();
    for (const job of this.jobs()) byPage.set(job.key, await this.probe(job));
    const tiles: Record<string, TileScore> = {};
    for (const col of columns) {
      const showcase = byPage.get(`showcase:${col.id}`)!;
      for (const name of componentRows) {
        let fs = showcase.filter((f) => f.component === name);
        if (col.id === "rest") fs = fs.concat(t2Findings(readFileSync(this.fileOf(name), "utf8"), this.tokenTable).map((f) => ({ ...f, component: name })));
        if (col.id === "rtl") fs = fs.concat(rtlFindings(readFileSync(this.fileOf(name), "utf8")).map((f) => ({ ...f, component: name })));
        tiles[`${name}@${col.id}`] = scoreFindings(fs);
      }
      tiles[`orders@${col.id}`] = scoreFindings(byPage.get(`orders:${col.id}`)!);
      tiles[`settings@${col.id}`] = scoreFindings(byPage.get(`settings:${col.id}`)!);
    }
    tiles["orders-empty@rest"] = scoreFindings(byPage.get("orders-empty:rest")!);
    this.lastScores = tiles;
    return tiles;
  }

  async scoreComponent(name: string): Promise<Record<string, TileScore>> {
    const all = await this.scoreAll();
    return Object.fromEntries(Object.entries(all).filter(([id]) => { const row = id.split("@")[0] === "orders-empty" ? "orders" : id.split("@")[0]; return row === name || (containedBy()[name] ?? []).includes(row); }));
  }

  outOfBand(): string | null {
    let hit: string | null = null;
    for (const name of componentRows) {
      const css = readFileSync(this.fileOf(name), "utf8");
      const h = createHash("sha256").update(css).digest("hex");
      if (this.hashes.get(name) !== h) {
        writeFileSync(this.fileOf(name), this.original.get(name)!);
        this.hashes.set(name, createHash("sha256").update(this.original.get(name)!).digest("hex"));
        hit = "OUT_OF_BAND_EDIT";
      }
    }
    for (const g of this.guarded) {
      const now = readFileSync(g.path, "utf8");
      if (createHash("sha256").update(now).digest("hex") !== g.hash) {
        writeFileSync(g.path, g.original);
        g.hash = createHash("sha256").update(g.original).digest("hex");
        hit = "OUT_OF_BAND_EDIT";
      }
    }
    return hit;
  }

  private async hmrCount(): Promise<number> {
    return this.pages.get("showcase:rest")!.evaluate(() => (window as any).__dexHmr ?? 0);
  }

  /** Wait for Vite's HMR to apply the change (a page counter), not a fixed sleep. */
  private async waitReady(prev: number): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < 3000) {
      try {
        if ((await this.hmrCount()) > prev) {
          await this.pages.get("showcase:rest")!.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => r(null))); });
          return true;
        }
      } catch {}
      await WAIT(40);
    }
    return false;
  }

  private async revertAndWait(name: string, css: string): Promise<void> {
    const prev = await this.hmrCount().catch(() => 0);
    writeFileSync(this.fileOf(name), css);
    await this.waitReady(prev);
  }

  private async canvasColor(): Promise<string> {
    return this.pages.get("showcase:rest")!.evaluate(() => getComputedStyle(document.querySelector("main") ?? document.body).backgroundColor);
  }

  /** G3: a real Vite build (not just a parse) of the patched app. */
  private viteBuild(): Promise<{ ok: boolean; error: string }> {
    return new Promise((resolve) => {
      execFile("npx", ["--no-install", "vite", "build", "--config", "app/vite.config.ts"], { cwd: root, maxBuffer: 16 * 1024 * 1024 }, (err, _stdout, stderr) => {
        resolve({ ok: !err, error: String(stderr || err || "") });
      });
    });
  }

  packetFor(file: string) {
    const name = file.split("/").slice(-2)[0];
    const m = this.manifests[name];
    const defects = Object.entries(this.lastScores)
      // The row and the composite rows that contain it; the screens are in G4's
      // scope too, but their findings mostly belong to other rows, so they stay
      // out of the packet and the G4 rule below names them.
      .filter(([id]) => id.split("@")[0] === name || (containedBy()[name] ?? []).filter((c) => !(c in SCREEN_FILES)).includes(id.split("@")[0]))
      .flatMap(([tile, t]) => t.findings.map((f) => ({ tile, rule: f.rule, selector: f.part, measured: f.measured, expected: f.expected, message: f.message })));
    // Token names can be camelCase (--ref-font-lineHeight-normal); a lowercase-only
    // pattern left the line-height tokens out of every packet.
    const tokens = [...readFileSync(join(GEN, "tokens.css"), "utf8").matchAll(/(--[A-Za-z0-9-]+):\s*([^;]+);/g)].map((x) => `${x[1]}: ${x[2]}`);
    return {
      file,
      source: readFileSync(this.fileOf(name), "utf8"),
      defects,
      gateRules: [
        "G1: each hunk's old text must occur exactly once.",
        "G2 anti-cheat: no overflow/contain/clip/mask clipping; no scale/matrix/perspective/zoom/clip-path/content-visibility; no word-break: break-all, negative letter/word-spacing, font-stretch, font-size-adjust; no asymmetric 4-value shorthands; no font-size below the minimum token on a required part; no padding zeroed under a query; no display:none, visibility:hidden/collapse, opacity<0.5, filter opacity/blur, transparent text on a required part; no ellipsis/line-clamp without truncate:true; no !important; no new literal color/length/duration or var() fallback; no position:fixed or negative offsets; no :global, @import or unscoped element/root selectors; no custom-property declarations, except an adapter bridge name (--adapter-*) set to a single var() of a reference token.",
        "G3: the file must parse and the page must log no console.error.",
        "G4: no scoped tile may rise, no hard-rule count may rise, at least one scoped tile must fall, and no green tile may turn non-green. The scope is this row, every composite row that contains it, and every screen that embeds it (orders, settings): a patch that improves this row but worsens a screen is refused.",
        "G5: the Rest tile's token invariants (background, text, border colors, radius, family, size, weight) must hold.",
      ],
      tokens,
      slots: m ? m.slots.map((s) => ({ part: s.part, truncate: s.truncate })) : [],
      // The four lessons every heal rediscovers. They are here so a fixer does not
      // spend turns on a refusal the gate has already explained once.
      workedExamples: [
        "A forced state must be paired with a real state on the same subject. Refused: .root[data-force-state=\"disabled\"] .label. Accepted: .label:disabled, .root[data-force-state=\"disabled\"] .label. Same for the box: .box:disabled alongside .box[data-disabled], and for checked: .box:checked alongside .box[data-checked].",
        "A fixed height that clips a wrapped label at 200% becomes min-height with the same token: height: var(--component-button-height-md) -> min-height: var(--component-button-height-md).",
        "Physical padding does not mirror in RTL. padding-left/padding-right -> padding-inline-start/padding-inline-end, same token, no new values.",
        "G5 freezes the Rest instance's colors, so a contrast defect cannot be fixed by repainting it. Fix the text side with the fixed ref token of the same role (--ref-color-danger-fg rather than --semantic-status-danger-fg), which is identical in the theme the Rest tile renders.",
      ],
      fidelityLimit: scoring.fidelity.pixelDiff,
      earlierRefusedPatches: this.refused.filter((r) => r.file === file).slice(-5),
    };
  }

  antiCheatContext(name: string) {
    const m = this.manifests[name];
    const requiredSet = new Set([...m.quanta.filter((q) => q.required).map((q) => q.part), ...m.slots.filter((s) => s.required).map((s) => s.part)]);
    const required = [...requiredSet];
    const optional = [...new Set(m.quanta.map((q) => q.part))].filter((p) => !requiredSet.has(p));
    const slotTruncate: Record<string, boolean> = {};
    for (const s of m.slots) slotTruncate[s.part] = s.truncate;
    return { requiredParts: required, optionalParts: optional, slotTruncate, minFontSizePx: 12, assignedFile: this.fileOf(name) };
  }

  async captureInvariants(name: string): Promise<Record<string, string>[]> {
    const page = this.pages.get("showcase:rest")!;
    return page.evaluate((component: string) => {
      const tiles = [...document.querySelectorAll(`[data-tile][data-component="${component}"]`)];
      return tiles.map((t) => {
        const el = (t.querySelector(".root") ?? t.firstElementChild ?? t) as Element;
        const cs = getComputedStyle(el);
        return {
          background: cs.backgroundColor, color: cs.color, border: cs.borderTopColor, radius: cs.borderTopLeftRadius,
          family: (cs.fontFamily || "").split(",")[0].replace(/["']/g, "").trim(), size: cs.fontSize, weight: cs.fontWeight,
        };
      });
    }, name) as Promise<Record<string, string>[]>;
  }

  invariantsHold(before: Record<string, string>[], after: Record<string, string>[]): string[] {
    const out: string[] = [];
    if (before.length !== after.length) return [`instance count ${before.length}→${after.length}`];
    for (let i = 0; i < before.length; i++) {
      const b = before[i], a = after[i];
      const colorEq = (x: string, y: string) => {
        const rx = toRgb(x), ry = toRgb(y);
        if (!rx || !ry) return x === y;
        return de(rx, ry) <= 3;
      };
      if (!colorEq(b.background, a.background)) out.push(`instance ${i} background ${b.background}→${a.background}`);
      if (!colorEq(b.color, a.color)) out.push(`instance ${i} color ${b.color}→${a.color}`);
      if (!colorEq(b.border, a.border)) out.push(`instance ${i} border ${b.border}→${a.border}`);
      if (Math.abs(parseFloat(b.radius) - parseFloat(a.radius)) > 0.5) out.push(`instance ${i} radius ${b.radius}→${a.radius}`);
      if (b.family.toLowerCase() !== a.family.toLowerCase()) out.push(`instance ${i} family ${b.family}→${a.family}`);
      if (Math.abs(parseFloat(b.size) - parseFloat(a.size)) > 0.5) out.push(`instance ${i} size ${b.size}→${a.size}`);
      if (String(b.weight) !== String(a.weight)) out.push(`instance ${i} weight ${b.weight}→${a.weight}`);
    }
    return out;
  }

  private queue: Promise<unknown> = Promise.resolve();

  /** One queue across the engine: patches, grid runs and library swaps apply serially (plan 3.8). */
  enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => undefined);
    return run;
  }
  async submitPatch(input: { file: string; hunks: Hunk[] }) {
    return this.enqueue(async () => {
      const out: any = await this._submitPatch(input);
      const component = String(input.file ?? "").split("/").slice(-2)[0];
      const tilesFixed = out.accepted && out.tilesBefore ? Object.keys(out.tilesBefore).filter((t) => out.tilesBefore[t] > 0 && out.tilesAfter?.[t] === 0) : undefined;
      this.events.push({ at: new Date().toISOString(), component, accepted: !!out.accepted, why: out.why, hunks: input.hunks ?? [], tilesFixed, recheckMs: out.recheckMs });
      return out;
    });
  }

  private async _submitPatch(input: { file: string; hunks: Hunk[] }) {
    const file = String(input.file ?? "");
    const name = file.split("/").slice(-2)[0];
    if (!componentRows.includes(name)) return { accepted: false, why: `ANTI_CHEAT: AC9 patches only component look files` };
    // AC9: only the assigned look file, never a function, manifest or tokens file.
    if (file.split("/").pop() !== "look.module.css") return { accepted: false, why: `ANTI_CHEAT: AC9 patches only the assigned look.module.css` };
    if (this.needsYou.has(name)) return { accepted: false, why: `NEEDS_YOU: ${name} is waiting for a person` };
    this.roundsUsed.set(name, (this.roundsUsed.get(name) ?? 0) + 1);
    const oob = this.outOfBand();
    if (oob) return { accepted: false, why: `${oob}: restored the engine's copy` };
    const beforeCss = readFileSync(this.fileOf(name), "utf8");
    const applied = applyHunks(beforeCss, input.hunks ?? []);
    if (!applied.ok) { this.refused.push({ file, hunks: input.hunks, reason: applied.reason }); return { accepted: false, why: applied.reason }; }
    try {
      const violations = checkAntiCheat(beforeCss, applied.result, this.antiCheatContext(name));
      if (violations.length) {
        const why = violations.map((v) => `ANTI_CHEAT: ${v.rule} ${v.selector} ${v.declaration}`).join("; ");
        this.refused.push({ file, hunks: input.hunks, reason: why });
        return { accepted: false, why };
      }
    } catch (err) {
      return { accepted: false, why: `BUILD_ERROR: ${(err as Error).message}` };
    }
    // G2: a forced-state selector must be paired with the real pseudo-class.
    {
      let unpaired: string | null = null;
      postcss.parse(applied.result).walkRules((r) => {
        const sels = r.selector.split(",").map((x) => x.trim());
        const force = sels.find((x) => /\[data-force-state="([a-z-]+)"\]/.test(x));
        if (!force) return;
        const state = /\[data-force-state="([a-z-]+)"\]/.exec(force)![1];
        const pseudo = ({ hover: ":hover", pressed: ":active", "focus-visible": ":focus-visible", disabled: ":disabled" } as Record<string, string>)[state];
        if (!pseudo) return; // loading and other non-pseudo states need no pair
        if (!sels.some((x) => x.includes(pseudo))) unpaired = r.selector;
      });
      if (unpaired) { this.refused.push({ file, hunks: input.hunks, reason: `UNPAIRED_FORCE_STATE: ${unpaired}` }); return { accepted: false, why: `UNPAIRED_FORCE_STATE: ${unpaired}` }; }
    }
    const beforeScores = await this.scoreAll();
    const restWasGreen = beforeScores[`${name}@rest`]?.score === 0;
    const restPage = this.pages.get("showcase:rest")!;
    const canvas = await this.canvasColor();
    const shotsBefore = await captureRestInstances(restPage, name);
    const hmrBefore = await this.hmrCount().catch(() => 0);
    this.consoleErrors = [];
    const t0 = performance.now();
    writeFileSync(this.fileOf(name), applied.result);
    // G3: start the real Vite build, wait for Vite's HMR to apply the file, then
    // fail on a build error or any console.error.
    const build = this.viteBuild();
    const ready = await this.waitReady(hmrBefore);
    const buildResult = await build;
    if (!ready || this.consoleErrors.length || !buildResult.ok) {
      await this.revertAndWait(name, beforeCss);
      const why = !ready
        ? "BUILD_ERROR: the page did not apply the patch"
        : this.consoleErrors.length
          ? `BUILD_ERROR: ${this.consoleErrors[0]}`
          : `BUILD_ERROR: ${buildResult.error.split("\n").filter(Boolean).slice(-3).join(" ")}`;
      this.reverted++;
      this.refused.push({ file, hunks: input.hunks, reason: why });
      return { accepted: false, why };
    }
    const afterScores = await this.scoreAll();
    // G4
    const scope = containedBy();
    const rowOf = (id: string) => (id.split("@")[0] === "orders-empty" ? "orders" : id.split("@")[0]);
    const expected = Object.keys(beforeScores).filter((id) => rowOf(id) === name || (scope[name] ?? []).includes(rowOf(id)));
    const gate = tileGate({
      patchedRow: name,
      containedBy: scope,
      rowAliases: { "orders-empty": "orders" },
      before: Object.fromEntries(Object.entries(beforeScores).map(([k, v]) => [k, { hard: v.hard, soft: v.soft, rules: v.rules } as GateTileScore])),
      after: Object.fromEntries(Object.entries(afterScores).map(([k, v]) => [k, { hard: v.hard, soft: v.soft, rules: v.rules } as GateTileScore])),
      expected,
    });
    if (!gate.accept) {
      await this.revertAndWait(name, beforeCss);
      this.reverted++;
      this.refused.push({ file, hunks: input.hunks, reason: gate.reason });
      return { accepted: false, why: gate.reason };
    }
    // G5: the per-instance pixel diff when Rest was passing, and the token
    // invariants always (plan 3.7 / piece 2).
    const shotsAfter = await captureRestInstances(restPage, name);
    const fid = fidelityViolations(shotsBefore, shotsAfter, canvas, this.fidelityLimits, { pixel: restWasGreen });
    if (fid.length) {
      await this.revertAndWait(name, beforeCss);
      this.reverted++;
      const why = `${restWasGreen ? "FIDELITY_PIXELS" : "FIDELITY_INVARIANT"}: ${fid.join("; ")}`;
      this.refused.push({ file, hunks: input.hunks, reason: why });
      return { accepted: false, why };
    }
    const recheckMs = Math.round(performance.now() - t0);
    this.recheckTimes.push(recheckMs);
    this.accepted++;
    this.original.set(name, applied.result);
    this.hashes.set(name, createHash("sha256").update(applied.result).digest("hex"));
    return { accepted: true, tilesBefore: Object.fromEntries(Object.entries(beforeScores).map(([k, v]) => [k, v.score])), tilesAfter: Object.fromEntries(Object.entries(afterScores).map(([k, v]) => [k, v.score])), recheckMs, servedBy: this.servedBy };
  }

  roundStart(wave?: number) {
    if (this.round === 0) { this.roundsUsed.clear(); this.noAcceptRounds.clear(); this.needsYou.clear(); this.refused = []; }
    this.round++;
    if (wave) this.wave = wave;
    this.healMode = true;
    const files = componentRows
      .map((name) => ({ name, failing: Object.entries(this.lastScores).filter(([id, t]) => id.split("@")[0] === name && t.score > 0).map(([id]) => id) }))
      .filter((f) => f.failing.length && !this.needsYou.has(f.name) && (this.roundsUsed.get(f.name) ?? 0) < 4)
      .map((f) => ({ file: this.fileOf(f.name), failingTiles: f.failing, rounds_used: this.roundsUsed.get(f.name) ?? 0 }));
    return { round: this.round, wave: this.wave, files, needsYou: [...this.needsYou] };
  }

  roundEnd() {
    this.healMode = false;
    for (const name of componentRows) {
      const failing = Object.entries(this.lastScores).some(([id, t]) => id.split("@")[0] === name && t.score > 0);
      if (failing) {
        const n = (this.noAcceptRounds.get(name) ?? 0) + 1;
        this.noAcceptRounds.set(name, n);
        if (n >= 2 || (this.roundsUsed.get(name) ?? 0) >= 4) this.needsYou.add(name);
      } else this.noAcceptRounds.set(name, 0);
    }
    return { accepted: this.accepted, reverted: this.reverted, greenBefore: 0, greenAfter: Object.values(this.lastScores).filter((t) => t.score === 0).length, needsYou: [...this.needsYou] };
  }

  async runGrid() {
    const scores = await this.scoreAll();
    const tiles = Object.entries(scores).map(([id, t]) => ({ id, row: id.split("@")[0], column: id.split("@")[1], score: t.score, pass: t.score === 0, findings: t.findings }));
    const times = this.recheckTimes.slice().sort((a, b) => a - b);
    return { tiles, total: tiles.length, medianRecheckMs: times.length ? times[Math.floor(times.length / 2)] : null };
  }
}
