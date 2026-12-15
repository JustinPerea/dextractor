// Bounded multi-page crawl: the start page plus a few same-origin links that
// robots.txt allows, measured page by page and merged into one system.
//
//   tsx scripts/crawl-site.ts <url> <slug> [--pages 4] [--label "Name"] [--motion file.json]
//
// Same origin only, robots.txt respected for every page, a small cap. Colours
// and type from every page are merged by weight (how many pages measured a
// value), and crawl.json records which pages were read and what each one
// contributed, so the merged tokens can be traced back to a page.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { extractBranding } from "dembrandt/extractors";
import { normalizeExtraction, stripTransient } from "dembrandt/normalize";
import { isAllowed } from "../generator/robots.ts";
import { sameOriginLinks } from "../generator/crawl.ts";
import { normalize, oklchOf, type Signal } from "../generator/normalize.ts";
import { tokensToCss } from "../generator/tokens-css.ts";
import { mapTokensToDesignMd } from "../generator/design-md.ts";
import { flattenTokens } from "../generator/contract/tokens.ts";

const UA = "DextractorBot/0.1 (+design-token research; respects robots.txt)";
const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(root, "extractions");

const nullSpinner = { text: "", start(t?: string) { this.text = t ?? ""; return this; }, stop() { return this; }, succeed() { return this; }, fail() { return this; }, warn() { return this; }, info() { return this; } };

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function robotsFor(origin: string): Promise<{ text: string; status: number }> {
  const res = await fetch(`${origin}/robots.txt`, { headers: { "user-agent": UA }, redirect: "follow" });
  const text = res.status === 200 ? await res.text() : "";
  return { text, status: res.status };
}

function mergePalette(results: any[]): { palette: any[]; occurrences: any[] } {
  const byHex = new Map<string, { count: number; pages: number; area: number }>();
  for (const r of results) {
    for (const c of r.colors?.palette ?? []) {
      if (!c?.normalized) continue;
      const cur = byHex.get(c.normalized) ?? { count: 0, pages: 0, area: 0 };
      cur.count += c.count ?? 1;
      cur.pages += 1;
      byHex.set(c.normalized, cur);
    }
    for (const o of r.colors?.occurrences ?? []) {
      if (!o?.hex) continue;
      const cur = byHex.get(o.hex);
      if (cur) cur.area += o.area ?? 0;
    }
  }
  const palette = [...byHex.entries()].map(([normalized, v]) => ({ normalized, count: v.count })).sort((a, b) => b.count - a.count);
  const occurrences = [...byHex.entries()].map(([hex, v]) => ({ hex, paints: "fill", area: v.area })).sort((a, b) => b.area - a.area);
  return { palette, occurrences };
}

function mergeStyles(results: any[]): any[] {
  const key = (s: any) => `${s.size}|${s.family ?? ""}|${s.weight ?? ""}`;
  const byKey = new Map<string, any>();
  for (const r of results) {
    for (const s of r.typography?.styles ?? []) {
      const k = key(s);
      const cur = byKey.get(k) ?? { ...s, count: 0 };
      cur.count += s.count ?? 1;
      byKey.set(k, cur);
    }
  }
  return [...byKey.values()];
}

async function main() {
  const url = process.argv[2];
  const slug = process.argv[3];
  if (!url || !slug || !/^https?:\/\//.test(url)) {
    console.error("usage: tsx scripts/crawl-site.ts <http(s) url> <slug> [--pages 4] [--label Name] [--motion file.json]");
    process.exit(2);
  }
  const cap = Math.max(1, Math.min(Number(arg("--pages") ?? 4), 8));
  const label = arg("--label") ?? slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const started = Date.now();
  const dir = join(OUT, slug);
  mkdirSync(dir, { recursive: true });

  const origin = new URL(url).origin;
  const robots = await robotsFor(origin);
  const robotsBlocked = robots.status === 429 || robots.status >= 500;
  if (robotsBlocked || (robots.status === 200 && !isAllowed(robots.text, UA, new URL(url).pathname || "/"))) {
    const reason = robotsBlocked ? `robots.txt unavailable (HTTP ${robots.status}); refusing per RFC 9309` : `robots.txt disallows ${new URL(url).pathname} for ${UA}`;
    writeFileSync(join(dir, "meta.json"), JSON.stringify({ slug, url, label, ok: false, stage: "robots", reason, robotsStatus: robots.status }, null, 2));
    console.error(`REFUSED: ${reason}`);
    process.exit(3);
  }

  // The start page first, then up to cap-1 same-origin links from it.
  const startHtml = await fetch(url, { headers: { "user-agent": UA } }).then((r) => r.text()).catch(() => "");
  const links = sameOriginLinks(startHtml, url, robots.text, robots.status).filter((l) => l !== url);
  const urls = [url, ...links].slice(0, cap);

  const browser = await chromium.launch();
  const pages: { url: string; ok: boolean; tokens: number; ms: number; error?: string }[] = [];
  const results: any[] = [];
  try {
    for (const u of urls) {
      const t0 = Date.now();
      try {
        const raw = await extractBranding(u, nullSpinner as any, browser, { wcag: false, voice: false, reveal: false, navigationTimeout: 20000, userAgent: UA });
        const clean = normalizeExtraction(stripTransient(raw));
        const errs = clean.meta?.errors?.length ?? 0;
        const small = (clean.meta?.contentLength ?? 999) < 400;
        const ok = errs === 0 && !small;
        if (ok) results.push(clean);
        pages.push({ url: u, ok, tokens: ok ? 1 : 0, ms: Date.now() - t0, ...(ok ? {} : { error: errs ? `${errs} extractor errors` : "page too small" }) });
      } catch (e) {
        pages.push({ url: u, ok: false, tokens: 0, ms: Date.now() - t0, error: (e as Error).message.slice(0, 120) });
      }
    }
  } finally {
    await browser.close();
  }
  if (!results.length) {
    writeFileSync(join(dir, "meta.json"), JSON.stringify({ slug, url, label, ok: false, stage: "extract", pages }, null, 2));
    console.error("no page extracted");
    process.exit(1);
  }

  // Merge: colours and type by weight across the pages; spacing, radii, borders
  // and shadows from the start page (they are geometry, not a palette).
  const first = results[0];
  const merged = {
    ...first,
    colors: { ...(first.colors ?? {}), ...mergePalette(results) },
    typography: { ...(first.typography ?? {}), styles: mergeStyles(results) },
  };

  const motionPath = arg("--motion");
  const motion = motionPath ? JSON.parse(readFileSync(motionPath, "utf8")) : undefined;
  const signal: Signal = { sourceId: slug, sourceLabel: `${label} (${results.length} pages)`, url, result: merged as any, ...(motion ? { motion } : {}) };
  const { tokens, stats } = normalize(signal);

  writeFileSync(join(dir, "tokens.json"), JSON.stringify(tokens, null, 2) + "\n");
  writeFileSync(join(dir, "tokens.css"), tokensToCss(tokens));
  writeFileSync(join(dir, "DESIGN.md"), mapTokensToDesignMd(tokens, { name: label, sourceLabel: `${label} (${results.length} pages of ${origin})` }));
  writeFileSync(join(dir, "crawl.json"), JSON.stringify({
    start: url, origin, cap, robotsStatus: robots.status, pagesRead: results.length, pages,
    merged: { paletteSize: merged.colors.palette.length, typeStyles: merged.typography.styles.length },
    note: "colours and type are merged by weight across pages; spacing, radii, borders and shadows come from the start page",
  }, null, 2) + "\n");

  const flat = flattenTokens(tokens);
  const byTier = (t: string) => [...flat.keys()].filter((p) => p.startsWith(t + ".")).length;
  const occ = merged.colors.occurrences?.[0];
  const dominant = occ?.hex ?? null;
  const polarity = dominant && /^#[0-9a-f]{6}$/i.test(dominant) && oklchOf(dominant).l < 0.5 ? "dark" : "light";
  writeFileSync(join(dir, "meta.json"), JSON.stringify({
    slug, url, label, source: "crawl", ok: true, extractMs: Date.now() - started,
    pagesRead: results.length, pages: pages.map((p) => p.url),
    polarity, dominantFill: dominant,
    tokenCounts: { total: flat.size, ref: byTier("ref"), semantic: byTier("semantic"), component: byTier("component"), colors: [...flat.values()].filter((t) => t.$type === "color").length },
    stats,
  }, null, 2) + "\n");

  console.log(`${slug}: ${flat.size} tokens (${stats.measured} measured, ${stats.derived} derived, ${stats.default} default) from ${results.length} of ${urls.length} pages, ${polarity}, ${((Date.now() - started) / 1000).toFixed(1)}s`);
  for (const p of pages) console.log(`  ${p.ok ? "read  " : "skipped"} ${p.url} (${(p.ms / 1000).toFixed(1)} s)${p.error ? ` — ${p.error}` : ""}`);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); process.exit(1); });
