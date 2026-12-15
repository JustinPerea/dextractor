// Contact sheet for the piece-4 candidate sites.
//
//   tsx scripts/contact-sheet.ts
//
// Reads extractions/*/meta.json (written by scripts/extract-site.ts) and emits
// extractions/contact-sheet.html and .md: one row per candidate with its
// screenshot, extract time, token counts, polarity and density, plus the
// proposed pair to lock and why.

import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(root, "extractions");

type Meta = {
  slug: string; url: string; label: string; ok: boolean; botWall: boolean;
  extractMs: number; totalMs?: number; httpStatus: number | null; contentLength: number | null;
  robotsStatus: number; screenshot: string | null;
  polarity: "light" | "dark"; polarityReason: string;
  density: "compact" | "spacious"; densityReason: string;
  tokenCounts: { total: number; ref: number; semantic: number; component: number; colors: number };
  stats: { measured: number; derived: number; default: number; inferred: number; repaired: number };
};

const metas: Meta[] = readdirSync(OUT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(OUT, d.name, "meta.json")))
  .map((d) => JSON.parse(readFileSync(join(OUT, d.name, "meta.json"), "utf8")))
  .sort((a, b) => Number(b.ok) - Number(a.ok) || (a.label ?? a.slug).localeCompare(b.label ?? b.slug));

const OWN = new Set(["justinperea", "goodmachines", "mitamaton"]);
const LOCKED = ["justinperea", "goodmachines"];
const SOAK = ["govuk", "wikipedia"];

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function secs(ms: number): string {
  return (ms / 1000).toFixed(2) + " s";
}

function row(m: Meta): string {
  const thumb = m.screenshot ? `<a href="${m.slug}/${m.screenshot}"><img src="${m.slug}/${m.screenshot}" alt="${esc(m.label)} screenshot" loading="lazy"></a>` : "—";
  const status = m.botWall ? `<span class="bad">bot wall (HTTP ${m.httpStatus ?? "?"})</span>` : m.ok ? `<span class="good">ok (HTTP ${m.httpStatus ?? "?"})</span>` : `<span class="bad">failed: ${esc((m as any).reason ?? (m as any).stage ?? "extraction")}</span>`;
  const own = OWN.has(m.slug) ? "own" : "public";
  const lock = LOCKED.includes(m.slug) ? `<span class="lock">proposed lock</span>` : SOAK.includes(m.slug) ? `<span class="soak">soak</span>` : "";
  const tc = m.tokenCounts;
  const st = m.stats;
  const nums = tc && st
    ? `<div><strong>${tc.total}</strong> tokens</div>
    <div>${tc.colors} colors · ${tc.component} component</div>
    <div>${st.measured} measured · ${st.derived} derived · ${st.default} default</div>
    <div>${st.repaired} contrast repairs</div>`
    : `<div>no tokens${(m as any).reason ? `: ${esc((m as any).reason)}` : ""}</div>`;
  const why = m.polarity && m.density
    ? `<div><strong>Polarity:</strong> ${esc(m.polarityReason)}</div><div><strong>Density:</strong> ${esc(m.densityReason)}</div>`
    : `<div>${esc((m as any).reason ?? (m as any).error ?? "not extracted")}</div>`;
  return `<tr>
  <td class="shot">${thumb}</td>
  <td>
    <div class="site"><strong>${esc(m.label ?? m.slug)}</strong> ${lock}</div>
    <div class="url">${esc(m.url)}</div>
    <div class="meta">${own} · ${status} · robots ${m.robotsStatus ?? "?"}</div>
    <div class="meta">${m.polarity ?? "—"} / ${m.density ?? "—"} · ${m.extractMs !== undefined ? secs(m.extractMs) : "—"}</div>
  </td>
  <td class="nums">${nums}</td>
  <td class="why">${why}</td>
</tr>`;
}

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dextractor piece 4 — candidate reference sites</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 15px/1.5 system-ui, -apple-system, sans-serif; margin: 0 auto; max-width: 1180px; padding: 32px 24px 80px; }
  h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 18px; margin-top: 40px; }
  .lede { color: #666; margin: 0 0 24px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; vertical-align: top; padding: 12px 10px; border-top: 1px solid #ddd; }
  th { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: #777; }
  .shot img { width: 220px; height: auto; border: 1px solid #ccc; border-radius: 6px; display: block; }
  .site { font-size: 16px; } .url, .meta { color: #666; font-size: 13px; }
  .nums div, .why div { font-size: 13px; }
  .good { color: #18794e; } .bad { color: #b42318; font-weight: 600; }
  .lock { background: #2457d6; color: #fff; font-size: 11px; padding: 1px 6px; border-radius: 999px; vertical-align: middle; }
  .soak { background: #eee; color: #333; font-size: 11px; padding: 1px 6px; border-radius: 999px; vertical-align: middle; }
  .card { border: 1px solid #ddd; border-radius: 8px; padding: 16px 18px; margin: 12px 0; }
  code { background: #f2f2f2; padding: 1px 4px; border-radius: 3px; }
  ul { margin: 8px 0; padding-left: 20px; }
</style></head><body>
<h1>Dextractor — piece 4 candidate reference sites</h1>
<p class="lede">Generated ${new Date().toISOString()}. Each site was fetched only after its <code>robots.txt</code> allowed the path, with no sign-in. Measured by dembrandt (MIT) through Playwright; normalized to DTCG tokens by <code>generator/normalize.ts</code>.</p>
<table>
<thead><tr><th>Screenshot</th><th>Site</th><th>Tokens</th><th>Classification</th></tr></thead>
<tbody>${metas.map(row).join("\n")}</tbody>
</table>

<h2>Proposed pair to lock</h2>
<div class="card">
<p><strong>Lock <code>justinperea.com</code> (dark, compact) and <code>goodmachines.ai</code> (light, spacious).</strong> Both are Justin's own sites, so the video can show them without third-party logos, and both extract with no bot wall.</p>
<ul>
  <li><strong>Polarity contrast:</strong> justinperea is dark (dominant fill <code>#000000</code>); goodmachines is light (<code>#f4f1e9</code>). A swap between them must rewrite the semantic color roles and the derived dark mode.</li>
  <li><strong>Density and type contrast:</strong> justinperea runs a 12 px median type and 25 px buttons; goodmachines a 15 px median type and 42 px buttons. A swap changes type size, control height, spacing and radius, which is exactly the set of measured failures piece 9 needs the swap to produce.</li>
  <li><strong>Not locked:</strong> <code>mitamaton.com</code> sits behind a Vercel security checkpoint (HTTP 429), so it cannot be a locked site. <code>gov.uk</code> and <code>wikipedia.org</code> are independent public sites with clean <code>robots.txt</code>; they are the README soak pair, not locked references.</li>
</ul>
<p class="lede" style="margin-top:12px">Note: measured extraction time is ${metas.filter(m=>m.ok).map(m=>secs(m.extractMs)).join(", ")}, above the plan's “under about 6 s” target. The time is dembrandt's readiness waits (network-idle up to 8 s, then a stabilization window), not network latency; it is a tuning item, recorded in <code>implementation-notes.md</code>.</p>
</div>
</body></html>
`;

const md = `# Dextractor piece 4 — candidate reference sites

Generated ${new Date().toISOString()}. Every site was fetched only after its \`robots.txt\` allowed the path, with no sign-in. Measured by dembrandt (MIT) through Playwright, then normalized to DTCG tokens.

| Site | Own/public | Status | Polarity | Density | Extract | Tokens | Colors | Measured / derived / default |
|---|---|---|---|---|---|---|---|---|
${metas.map((m) => `| [${m.label ?? m.slug}](${m.url}) | ${OWN.has(m.slug) ? "own" : "public"} | ${m.botWall ? `bot wall (HTTP ${m.httpStatus})` : m.ok ? `ok (HTTP ${m.httpStatus})` : `failed: ${(m as any).reason ?? (m as any).stage ?? "extraction"}`} | ${m.polarity ?? "—"} | ${m.density ?? "—"} | ${m.extractMs !== undefined ? secs(m.extractMs) : "—"} | ${m.tokenCounts?.total ?? "—"} | ${m.tokenCounts?.colors ?? "—"} | ${m.stats ? `${m.stats.measured} / ${m.stats.derived} / ${m.stats.default}` : "—"} |`).join("\n")}

Screenshots: ${metas.filter((m) => m.screenshot).map((m) => `\`${m.slug}/${m.screenshot}\``).join(", ") || "none"} (relative to \`extractions/\`).

## Proposed pair to lock

**Lock \`justinperea.com\` (dark, compact) and \`goodmachines.ai\` (light, spacious).** Both are Justin's own sites (video-safe, no third-party logos) and both extract with no bot wall.

- **Polarity contrast:** justinperea is dark (dominant fill #000000); goodmachines is light (#f4f1e9). A swap must rewrite the semantic roles and the derived dark mode.
- **Density and type contrast:** justinperea has a 12 px median type and 25 px buttons; goodmachines a 15 px median type and 42 px buttons. A swap changes type size, control height, spacing and radius — the measured failures piece 9 needs.
- **Not locked:** \`mitamaton.com\` is behind a Vercel security checkpoint (HTTP 429). \`gov.uk\` and \`wikipedia.org\` are independent public sites with clean \`robots.txt\`; they are the README soak pair.

**Extraction time:** ${metas.filter((m) => m.ok).map((m) => secs(m.extractMs)).join(", ")}, above the plan's "under about 6 s" target. The cost is dembrandt's readiness waits (network-idle up to 8 s, then a stabilization window), not network latency. Recorded as a tuning item.
`;

writeFileSync(join(OUT, "contact-sheet.html"), html);
writeFileSync(join(OUT, "contact-sheet.md"), md);
console.log(`wrote ${join(OUT, "contact-sheet.html")} (${metas.length} candidates)`);
