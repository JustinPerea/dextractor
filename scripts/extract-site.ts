// Website route (piece 4): extract one candidate site into a tokens.json,
// tokens.css, DESIGN.md and screenshot, gated on robots.txt.
//
//   tsx scripts/extract-site.ts <url> <slug> [--label "Name"] [--no-screenshot]
//
// dembrandt (MIT) does the measurement; this script only gates on robots.txt,
// runs the extraction, normalizes it, and writes the four artifacts under
// extractions/<slug>/ plus a meta.json the contact sheet reads.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { extractBranding } from "dembrandt/extractors";
import { normalizeExtraction, stripTransient } from "dembrandt/normalize";
import { isAllowed } from "../generator/robots.ts";
import { normalize, oklchOf, type Signal } from "../generator/normalize.ts";
import { tokensToCss } from "../generator/tokens-css.ts";
import { mapTokensToDesignMd } from "../generator/design-md.ts";
import { flattenTokens, roleHex } from "../generator/contract/tokens.ts";

const UA = "DextractorBot/0.1 (+design-token research; respects robots.txt)";
const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(root, "extractions");

const nullSpinner = {
  text: "",
  start(t?: string) { this.text = t ?? ""; return this; },
  stop() { return this; },
  succeed() { return this; },
  fail() { return this; },
  warn() { return this; },
  info() { return this; },
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function prettySlug(slug: string): string {
  return slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

async function fetchRobots(url: string): Promise<{ text: string; status: number }> {
  const u = new URL(url);
  const robotsUrl = `${u.protocol}//${u.host}/robots.txt`;
  const res = await fetch(robotsUrl, { headers: { "user-agent": UA }, redirect: "follow" });
  const text = res.status === 200 ? await res.text() : "";
  return { text, status: res.status };
}

function classifyDensity(result: any): { density: "compact" | "spacious"; reason: string; signals: { medianSpace: number; buttonHeight: number; medianType: number; scaleType: string } } {
  const spaceVals = (result.spacing?.commonValues ?? []).map((v: any) => (typeof v.px === "number" ? v.px : parseFloat(v.px))).filter((n: number) => Number.isFinite(n) && n > 0);
  const base = result.spacing?.scaleType ?? "unknown";
  const medianSpace = spaceVals.length ? spaceVals.sort((a: number, b: number) => a - b)[Math.floor(spaceVals.length / 2)] : 16;
  const btn = (result.components?.buttons ?? []).find((b: any) => b.box?.height);
  const btnH = btn?.box?.height ?? 36;
  const sizes = (result.typography?.styles ?? []).map((s: any) => parseFloat(s.size)).filter((n: number) => Number.isFinite(n));
  const medianSize = sizes.length ? sizes.sort((a: number, b: number) => a - b)[Math.floor(sizes.length / 2)] : 16;
  // Spaciousness is driven by type size and the spacing rhythm, with control
  // height as a secondary signal (a single large search button does not make a
  // page spacious). Compact otherwise.
  const spacious = medianSize >= 17 || (medianSpace >= 18 && medianSize >= 14);
  return {
    density: spacious ? "spacious" : "compact",
    reason: `median type ${medianSize}px, median spacing ${medianSpace}px (${base}), button height ${btnH}px`,
    signals: { medianSpace, buttonHeight: btnH, medianType: medianSize, scaleType: base },
  };
}

function classifyPolarity(result: any, tokens: any): { polarity: "light" | "dark"; reason: string } {
  const occ = (result.colors?.occurrences ?? []).filter((o: any) => o.paints === "fill" && o.area > 0);
  let canvas: string | null = null;
  if (occ.length) canvas = occ.sort((a: any, b: any) => b.area - a.area)[0].hex;
  else if (result.colors?.semantic?.background) canvas = result.colors.semantic.background;
  if (canvas && /^#[0-9a-fA-F]{6}$/.test(canvas)) {
    const l = oklchOf(canvas).l;
    return { polarity: l < 0.5 ? "dark" : "light", reason: `dominant fill ${canvas} at OKLCH L ${l.toFixed(3)}` };
  }
  const l = oklchOf(roleHex(tokens, "light", "bg.canvas")).l;
  return { polarity: l < 0.5 ? "dark" : "light", reason: `bg.canvas OKLCH L ${l.toFixed(3)}` };
}

async function main() {
  const url = process.argv[2];
  const slug = process.argv[3];
  if (!url || !slug || !/^https?:\/\//.test(url)) {
    console.error("usage: tsx scripts/extract-site.ts <http(s) url> <slug> [--label Name] [--no-screenshot]");
    process.exit(2);
  }
  const label = arg("--label") ?? prettySlug(slug);
  const screenshot = !process.argv.includes("--no-screenshot");
  const totalStart = Date.now();
  const dir = join(OUT, slug);
  mkdirSync(dir, { recursive: true });

  // 1. robots gate. RFC 9309: 429 and 5xx mean the file is unavailable, which
  // is treated as a full disallow; 4xx (other than 429) means allow all.
  const robots = await fetchRobots(url);
  const path = new URL(url).pathname || "/";
  const robotsUnavailable = robots.status === 429 || robots.status >= 500;
  const robotsDisallowed = robots.status === 200 && !isAllowed(robots.text, UA, path);
  if (robotsUnavailable || robotsDisallowed) {
    const reason = robotsUnavailable ? `robots.txt unavailable (HTTP ${robots.status}); refusing per RFC 9309` : `robots.txt disallows ${path} for ${UA}`;
    const meta = { slug, url, label, ok: false, stage: "robots", reason, robotsStatus: robots.status };
    writeFileSync(join(dir, "meta.json"), JSON.stringify(meta, null, 2));
    console.error(`REFUSED: ${reason}`);
    process.exit(3);
  }

  // 2. extract with a real browser (dembrandt)
  const browser = await chromium.launch();
  let result: any;
  let extractMs = 0;
  try {
    const shot = screenshot ? join(dir, "screenshot.png") : undefined;
    const started = Date.now();
    result = await extractBranding(url, nullSpinner as any, browser, {
      wcag: false,
      voice: false,
      reveal: false,
      navigationTimeout: 20000,
      userAgent: UA,
      screenshotPath: shot,
    });
    extractMs = Date.now() - started;
  } finally {
    await browser.close();
  }
  const totalMs = Date.now() - totalStart;

  const clean = normalizeExtraction(stripTransient(result));
  const meta = clean.meta ?? {};
  const extractorFailed = (meta.errors?.length ?? 0) > 0;
  const botWall = /security checkpoint|just a moment|attention required|enable javascript/i.test(JSON.stringify(clean.siteName ?? "")) ||
    (meta.contentLength !== undefined && meta.contentLength < 400) ||
    (meta.httpStatus !== undefined && meta.httpStatus !== null && meta.httpStatus >= 400);
  const ok = !botWall && !extractorFailed;

  // 3. normalize
  const motionPath = arg("--motion");
  const motion = motionPath ? JSON.parse(readFileSync(motionPath, "utf8")) : undefined;
  const signal: Signal = { sourceId: slug, sourceLabel: label, url, result: clean, ...(motion ? { motion } : {}) };
  const { tokens, stats } = normalize(signal);

  // 4. serialize
  const css = tokensToCss(tokens);
  const designMd = mapTokensToDesignMd(tokens, { name: label, sourceLabel: `${label} (${url})` });
  writeFileSync(join(dir, "tokens.json"), JSON.stringify(tokens, null, 2) + "\n");
  writeFileSync(join(dir, "tokens.css"), css);
  writeFileSync(join(dir, "DESIGN.md"), designMd);

  // 5. stats and classification
  const flat = flattenTokens(tokens);
  const byTier = (t: string) => [...flat.keys()].filter((p) => p.startsWith(t + ".")).length;
  const colorTokens = [...flat.values()].filter((t) => t.$type === "color").length;
  const { polarity, reason: polarityReason } = classifyPolarity(clean, tokens);
  const densityInfo = classifyDensity(clean);
  const { density, reason: densityReason } = densityInfo;

  const metaOut = {
    slug,
    url,
    label,
    ok,
    botWall,
    extractorFailed,
    extractMs,
    totalMs,
    httpStatus: meta.httpStatus ?? null,
    fontsReady: meta.fontsReady ?? null,
    contentLength: meta.contentLength ?? null,
    degraded: meta.degraded ?? [],
    errors: meta.errors ?? [],
    robotsStatus: robots.status,
    screenshot: screenshot ? `screenshot.png` : null,
    polarity,
    polarityReason,
    density,
    densityReason,
    densitySignals: densityInfo.signals,
    tokenCounts: {
      total: flat.size,
      ref: byTier("ref"),
      semantic: byTier("semantic"),
      component: byTier("component"),
      colors: colorTokens,
    },
    stats,
    measured: stats.measured,
    derived: stats.derived,
    defaults: stats.default,
    repaired: stats.repaired,
  };
  writeFileSync(join(dir, "meta.json"), JSON.stringify(metaOut, null, 2) + "\n");

  const secs = (extractMs / 1000).toFixed(2);
  console.log(`${slug}: ${flat.size} tokens (${stats.measured} measured, ${stats.derived} derived, ${stats.default} default), ${polarity}/${density}, ${secs}s${botWall ? " [BOT WALL]" : ""}`);
}

main().catch((err) => {
  console.error(err);
  const slug = process.argv[3] ?? "unknown";
  try {
    mkdirSync(join(OUT, slug), { recursive: true });
    writeFileSync(join(OUT, slug, "meta.json"), JSON.stringify({ slug, url: process.argv[2], ok: false, stage: "extract", error: String(err?.message ?? err) }, null, 2));
  } catch {}
  process.exit(1);
});
