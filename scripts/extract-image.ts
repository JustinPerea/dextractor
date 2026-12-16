// Image route: a screenshot, brand card or mood board into the same four
// artifacts the other routes write, under extractions/<slug>/.
//
//   tsx scripts/extract-image.ts <image> <slug> [--label "Name"] [--motion file.json] [--vision file.json]
//
// --vision takes what a Claude Code turn read from the picture: type sizes, radii
// and a spacing rhythm with a confidence. Those become inferred tokens, never
// measured ones.
//
// Colours are measured from the pixels; type, spacing and radii abstain and the
// normalizer marks its defaults. Everything downstream is unchanged.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { extractImage, readImage, type Region } from "../generator/image.ts";
import { visionRead } from "../generator/vision.ts";
import { isOutOfCredits } from "../generator/fireworks.ts";
import { flattenTokens as flat2 } from "../generator/contract/tokens.ts";
import { normalize, oklchOf, type Signal } from "../generator/normalize.ts";
import { tokensToCss } from "../generator/tokens-css.ts";
import { mapTokensToDesignMd } from "../generator/design-md.ts";
import { flattenTokens } from "../generator/contract/tokens.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(root, "extractions");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const file = process.argv[2];
  const slug = process.argv[3];
  if (!file || !slug) {
    console.error("usage: tsx scripts/extract-image.ts <image> <slug> [--label Name] [--scale n] [--motion file.json] [--vision file.json] [--vision-model auto]");
    process.exit(2);
  }
  const label = arg("--label") ?? slug.replace(/[-_]/g, " ").replace(/\bw/g, (c) => c.toUpperCase());
  const started = Date.now();
  const dir = join(OUT, slug);

  const scale = Number(arg("--scale") ?? "1") || 1;
  const result = extractImage(file, { scale });
  const motionPath = arg("--motion");
  const motion = motionPath ? JSON.parse(readFileSync(motionPath, "utf8")) : undefined;
  const visionPath = arg("--vision");
  let vision = visionPath ? JSON.parse(readFileSync(visionPath, "utf8")) : undefined;
  // A Fireworks vision model through Nexus names what pixels cannot (the type
  // family, what each region is); every claim is checked against the pixels.
  const visionModel = arg("--vision-model");
  let visionLog: Record<string, unknown> | undefined;
  if (visionModel) {
    const key = process.env.FIREWORKS_API_KEY ?? "";
    if (!key) {
      console.error(`extract:image: --vision-model needs YOUR OWN Fireworks API key, set as FIREWORKS_API_KEY (it calls ${visionModel} through Nexus to name the type family and the components; a few cents). The pixel-only route runs without a key: drop --vision-model.`);
      process.exit(2);
    }
    const base = (process.env.FIREWORKS_BASE_URL ?? "https://api.fireworks.ai/inference").replace(/\/+$/, "");
    let vr: Awaited<ReturnType<typeof visionRead>>;
    try { vr = await visionRead({ base, key, model: visionModel, png: readImage(file), scale }); }
    catch (err) {
      if (!isOutOfCredits(err)) throw err;
      console.error(`extract:image: ${err.message}`);
      process.exit(3);
    }
    const names = vr.checked.read.components.map((c) => `${c.kind}${c.label ? ` "${c.label}"` : ""} at [${c.bbox.join(",")}]${c.state && c.state !== "default" ? ` (${c.state})` : ""}`);
    console.log(`  vision    ${vr.served} · ${vr.inputTokens} in / ${vr.outputTokens} out tokens · ${vr.ms} ms · ${names.length} claim${names.length === 1 ? "" : "s"} pixel-checked, ${vr.checked.dropped.length} dropped`);
    for (const d of vr.checked.dropped) console.log(`            dropped ${d.claim}: ${d.why}`);
    visionLog = { at: new Date().toISOString(), model: visionModel, served: vr.served, inputTokens: vr.inputTokens, outputTokens: vr.outputTokens, ms: vr.ms, read: vr.checked.read, dropped: vr.checked.dropped, note: "Every claim was checked against the pixels (bbox inside the image and occupied by non-background pixels; numeric reads plausible). Claims that survived are marked inferred, never measured." };
    vision = {
      typeSizes: Object.fromEntries(Object.entries(vr.checked.read.typeScalePx).map(([k, v]) => [k, Math.round((v / scale) * 10) / 10])),
      radius: Object.fromEntries(Object.entries(vr.checked.read.radiusPx).map(([k, v]) => [k, Math.round((v / scale) * 10) / 10])),
      spacing: Object.fromEntries(Object.entries(vr.checked.read.spacingPx).map(([k, v]) => [k, Math.round((v / scale) * 10) / 10])),
      confidence: vr.checked.read.confidence,
      note: `vision read by ${vr.served} through Nexus; ${names.length} component claims pixel-checked, ${vr.checked.dropped.length} dropped`,
    };
  }
  const signal: Signal = { sourceId: slug, sourceLabel: label, url: `file://${file}`, result: result as unknown as Signal["result"], ...(motion ? { motion } : {}), ...(vision ? { vision } : {}), method: "pixel-cluster" };
  const { tokens, stats } = normalize(signal);

  // Nothing is written until every input (the image, --motion, and the key a
  // --vision-model call needs) has been accepted, so a refused run leaves no
  // half-written extraction behind.
  mkdirSync(dir, { recursive: true });
  // A re-run without a vision pass must not leave an earlier pass's file beside the new tokens.
  if (visionLog) writeFileSync(join(dir, "vision-read.json"), JSON.stringify(visionLog, null, 2) + "\n");
  else rmSync(join(dir, "vision-read.json"), { force: true });
  writeFileSync(join(dir, "tokens.json"), JSON.stringify(tokens, null, 2) + "\n");
  writeFileSync(join(dir, "tokens.css"), tokensToCss(tokens));
  writeFileSync(join(dir, "DESIGN.md"), mapTokensToDesignMd(tokens, { name: label, sourceLabel: `${label} (${basename(file)})` }));

  // Crops: one PNG per measured region, so the report can show where each
  // component token came from.
  const cropsDir = join(dir, "crops");
  mkdirSync(cropsDir, { recursive: true });
  const cropFiles: { region: number; kind: string; file: string }[] = [];
  {
    const png = readImage(file); // the source may be a JPEG; readImage converts it
    (result.regions ?? []).forEach((r: Region, i: number) => {
      const pad = 8;
      const x0 = Math.max(0, r.x - pad), y0 = Math.max(0, r.y - pad);
      const x1 = Math.min(png.width - 1, r.x + r.w + pad), y1 = Math.min(png.height - 1, r.y + r.h + pad);
      const crop = new PNG({ width: x1 - x0 + 1, height: y1 - y0 + 1 });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const src = (png.width * y + x) << 2, dst = (crop.width * (y - y0) + (x - x0)) << 2;
        for (let k = 0; k < 4; k++) crop.data[dst + k] = png.data[src + k];
      }
      const f = `${String(i).padStart(2, "0")}-${r.kind}.png`;
      writeFileSync(join(cropsDir, f), PNG.sync.write(crop));
      cropFiles.push({ region: i, kind: r.kind, file: `crops/${f}` });
    });
  }

  const backgroundForReport = result.background;
  const polarityForReport = result.meta.dominant ? (oklchOf(result.meta.dominant).l < 0.5 ? "dark" : "light") : "light";
  // Design sheet: everything measured or inferred from this one image on one
  // page — palette, type scale, radii, spacing, shadows/glows and components —
  // each value tagged measured or inferred, with links to its crops.
  {
    const tagM = `<span class="tag m">measured</span>`;
    const tagI = `<span class="tag i">inferred</span>`;
    const esc = (x: unknown) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const cropLink = (region: number) => {
      const c = cropFiles.find((f) => f.region === region);
      return c ? `<a href="${c.file}"><img src="${c.file}" width="120" alt="crop of region #${region}"></a><br><a href="${c.file}">${c.file}</a>` : "—";
    };
    const totalPal = result.colors.palette.reduce((a, c) => a + c.count, 0) || 1;
    const paletteRows = result.colors.palette.map((c) => `<div class="sw"><span class="chip" style="background:${esc(c.normalized)}"></span><code>${esc(c.normalized)}</code> <small>${Math.round((c.count / totalPal) * 100)}% of samples</small> ${tagM}</div>`).join("");
    const pt = result.typography.pixel;
    const typeRows = pt && pt.sizes.length
      ? `<table><thead><tr><th>Ink band height</th><th>Font size</th><th>Weight</th><th>Line spacing</th><th>Line height</th><th>Bands</th></tr></thead><tbody>${pt.sizes.map((sz) => `<tr><td>${sz.bandHeightPx}px ${tagM}</td><td>${sz.fontSizePx}px ${tagI}</td><td>${sz.weight === null ? `abstained ${tagI}` : `${sz.weight} ${tagI}`}</td><td>${sz.lineHeightPx ? `${sz.lineHeightPx}px ${tagM}` : "—"}</td><td>${sz.lineHeightRatio ? `${sz.lineHeightRatio}× ${tagI}` : "—"}</td><td>${sz.count}</td></tr>`).join("")}</tbody></table>${pt.lineHeight ? `<p>Line height <strong>${pt.lineHeight.normal}×</strong> ${tagI} from measured spacing ${pt.lineHeight.spacingPx}px ${tagM} over inferred size ${pt.lineHeight.sizePx}px ${tagI}.</p>` : ""}`
      : `<p>Type abstains: no glyph-like text bands were measured (solid bars or no text inside the regions); the normalizer's defaults apply.</p>`;
    const radiiList = (result.borderRadius?.values ?? []).length
      ? (result.borderRadius?.values ?? []).map((v) => `<code>${esc(v.value)}</code> <small>×${v.count}</small> ${tagM}`).join(" · ")
      : `<span class="muted">none measured (the normalizer's defaults apply)</span>`;
    const gapsList = (result.gaps ?? []).length
      ? (result.gaps ?? []).map((g) => `<code>${g.px}px</code> <small>×${g.count}</small> ${tagM}`).join(" · ")
      : `<span class="muted">none measured (the normalizer's defaults apply)</span>`;
    const shadowList = (result.shadows ?? []).length
      ? (result.shadows ?? []).map((sh) => `<code>${esc(sh.shadow)}</code> ${tagM}`).join(" · ")
      : `<span class="muted">none measured (the normalizer's default shadow applies)</span>`;
    const glowList = (result.glows ?? []).length
      ? (result.glows ?? []).map((g) => `<code>${esc(g.glow)}</code> around region #${g.region} ${tagM}`).join(" · ")
      : `<span class="muted">none measured above threshold</span>`;
    const buttons = ((result.components as { buttons?: { box: { height: number }; states: { default: { backgroundColor: string; color: string | null; padding: string; borderRadius: number } }; crop?: { x: number; y: number; w: number; h: number } }[] }).buttons ?? []);
    const badges = ((result.components as { badges?: { padding: string; borderRadius: number; backgroundColor: string; crop?: { x: number; y: number; w: number; h: number } }[] }).badges ?? []);
    const regionIndexAt = (crop?: { x: number; y: number; w: number; h: number }) => (result.regions ?? []).findIndex((r: Region) => crop && r.x === crop.x && r.y === crop.y && r.w === crop.w && r.h === crop.h);
    const compRows: string[] = [];
    buttons.forEach((b) => {
      const i = regionIndexAt(b.crop);
      compRows.push(`<tr><td><strong>Button</strong></td><td>fill <code>${esc(b.states.default.backgroundColor)}</code>, label <code>${esc(b.states.default.color ?? "—")}</code>, padding ${esc(b.states.default.padding)}, radius ${b.states.default.borderRadius}px, height ${b.box.height}px ${tagM}</td><td>${i >= 0 ? cropLink(i) : "—"}</td></tr>`);
    });
    badges.forEach((b) => {
      const i = regionIndexAt(b.crop);
      compRows.push(`<tr><td><strong>Badge / pill</strong></td><td>fill <code>${esc(b.backgroundColor)}</code>, padding ${esc(b.padding)}, radius ${b.borderRadius}px ${tagM}</td><td>${i >= 0 ? cropLink(i) : "—"}</td></tr>`);
    });
    (result.regions ?? []).forEach((r: Region, i: number) => {
      if (r.kind !== "card" && !r.glass) return;
      const notes = [r.glass ? "found by its edge (highlight border or step and rounded corners)" : "flat fill", r.translucent ? "translucent" : "opaque", r.container ? "container with children inside" : ""].filter(Boolean).join("; ");
      compRows.push(`<tr><td><strong>Card</strong> #${i}</td><td>fill <code>${esc(r.color)}</code>, radius ${r.radiusPx ?? "—"}px, ${r.w}x${r.h}px — ${notes} ${tagM}</td><td>${cropLink(i)}</td></tr>`);
    });
    if (!compRows.length) compRows.push(`<tr><td colspan="3" class="muted">No button, badge or card regions were measured on this image.</td></tr>`);
    const bg = result.background;
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(label)} — design sheet</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#f5f6f9;color:#17181c}h1{font-size:24px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 8px}table{border-collapse:collapse;width:100%;font-size:13px}th{text-align:left;font:600 11px/1.3 ui-monospace,monospace;text-transform:uppercase;letter-spacing:.06em;color:rgba(23,24,28,.6);padding:6px 8px 8px 0}td{padding:8px 10px 8px 0;border-top:1px solid rgba(23,24,28,.12);vertical-align:top}code{font-family:ui-monospace,monospace;font-size:12px}.muted{color:rgba(23,24,28,.55)}.tag{display:inline-block;font:600 9px/1 ui-monospace,monospace;letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:3px 6px;vertical-align:middle}.tag.m{background:rgba(31,107,58,.12);color:#1f6b3a}.tag.i{background:rgba(47,107,255,.12);color:#2f6bff}.sw{display:inline-flex;align-items:center;gap:6px;margin:0 16px 8px 0}.chip{width:22px;height:22px;border-radius:6px;border:1px solid rgba(23,24,28,.15);display:inline-block}img{border-radius:6px;border:1px solid rgba(23,24,28,.12);background:#fff}.lead{color:rgba(23,24,28,.65);margin:0 0 4px}</style></head><body>
<h1>${esc(label)} — design sheet</h1>
<p class="lead">Everything extracted from <code>${esc(basename(file))}</code> (${result.meta.width}x${result.meta.height}) on one page. Each value is marked ${tagM} or ${tagI}; crops open in <code>crops/</code>. Full token provenance is in <a href="report.html">report.html</a>.</p>
<h2>Background</h2>
<p>${bg ? `${bg.kind === "flat" ? "flat" : [bg.gradient ? "gradient" : "", bg.blurred ? "blurred or photographic" : ""].filter(Boolean).join(" + ")}; stops top <code>${esc(bg.stops.top)}</code>, bottom <code>${esc(bg.stops.bottom)}</code>, left <code>${esc(bg.stops.left)}</code>, right <code>${esc(bg.stops.right)}</code>; mean luma ${bg.luma} -> ${polarityForReport} ${tagM}` : "not measured"}</p>
<h2>Palette</h2>
<div>${paletteRows}</div>
<h2>Type scale</h2>
${typeRows}
<h2>Radii</h2>
<p>${radiiList}</p>
<h2>Spacing (gaps between measured regions)</h2>
<p>${gapsList}</p>
<h2>Shadows and soft glows</h2>
<p><strong>Shadows:</strong> ${shadowList}</p>
<p><strong>Soft glows:</strong> ${glowList}</p>
<h2>Components</h2>
<table><thead><tr><th>Component</th><th>Measured properties</th><th>Crop</th></tr></thead><tbody>${compRows.join("")}</tbody></table>
<h2>Closeness to the source</h2>
<p class="muted" id="closeness">Run <code>npm run demo:image</code> to render a demo screen in the extracted style at this image's size and score it against this image.</p>
<p class="muted" style="margin-top:24px">Also see: <a href="report.html">report.html</a> (every token and its provenance)${existsSync(join(dir, "fidelity.html")) ? ` · <a href="fidelity.html">fidelity.html</a> (the generated library beside its crops)` : ""}.</p>
</body></html>`;
    writeFileSync(join(dir, "design-sheet.html"), html);
  }

  // Report: every token next to the crop it came from, the measured
  // background, glows and type, and (after demo:image) the fidelity view.
  {
    const rows: string[] = [];
    for (const [path, t] of flat2(tokens)) {
      const ext = (t.$extensions ?? {})["com.justinperea.dextractor"] ?? {};
      const value = typeof t.$value === "string" ? t.$value : JSON.stringify(t.$value);
      const prov = (ext.provenance ?? []).map((p: { source?: string; evidence?: string }) => `${p.source ?? ""}: ${p.evidence ?? ""}`).join(" · ");
      rows.push(`<tr><td><code>${path}</code></td><td><code>${value.replace(/</g, "&lt;")}</code></td><td>${ext.reason_kind ?? "?"}</td><td>${String(prov).replace(/</g, "&lt;")}</td></tr>`);
    }
    const visionNames: { label: string; claim: string }[] = visionLog ? ((visionLog.read as { components?: { kind: string; label: string | null; bbox: number[]; state?: string }[] }).components ?? []).map((c) => ({ label: `${c.kind}${c.label ? ` "${c.label}"` : ""}${c.state && c.state !== "default" ? ` (${c.state})` : ""}`, claim: `[${c.bbox.join(", ")}]` })) : [];
    const nameFor = (i: number) => {
      const r = (result.regions ?? [])[i];
      if (!r) return "";
      const hit = visionNames.find((n) => {
        const m = /\[(\d+), (\d+), (\d+), (\d+)\]/.exec(n.claim);
        if (!m) return false;
        const [x, y, w, h] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
        const ox = Math.max(0, Math.min(r.x + r.w, x + w) - Math.max(r.x, x));
        const oy = Math.max(0, Math.min(r.y + r.h, y + h) - Math.max(r.y, y));
        return ox * oy > 0.5 * r.w * r.h;
      });
      return hit ? `<span class="kind">named ${hit.label}</span>` : "";
    };
    const regionRows = (result.regions ?? []).map((r: Region, i: number) => {
      const crop = cropFiles.find((c) => c.region === i);
      const notes = [r.translucent ? "translucent: fill blends with the " + (result.background?.kind ?? "gradient") + " background" : "", r.container ? "container: children inside" : ""].filter(Boolean).join("; ") || "opaque";
      const halo = r.shadowPx ? `shadow ${r.shadowPx}px` : r.glow ? `glow ${r.glow.radiusPx}px, ${r.glow.deltaLuma > 0 ? "+" : ""}${r.glow.deltaLuma} luma` : "—";
      return `<tr><td>#${i} ${r.kind}${nameFor(i)}</td><td><code>${r.color}</code></td><td>${notes}</td><td>${r.x},${r.y} ${r.w}x${r.h}</td><td>${r.radiusPx ?? "—"}</td><td>${r.textBands.length} text band(s)</td><td>${halo}</td><td>${crop ? `<img src="${crop.file}" width="160">` : ""}</td></tr>`;
    });
    const bg = result.background;
    const bgHtml = bg
      ? `<h2>Background (measured)</h2>
<p>Kind: <code>${bg.kind}</code>${bg.gradient ? " (a gradient)" : ""}${bg.blurred ? " (blurred or photographic)" : ""}; stops: top <code>${bg.stops.top}</code>, bottom <code>${bg.stops.bottom}</code>, left <code>${bg.stops.left}</code>, right <code>${bg.stops.right}</code>; mean luma ${bg.luma} -> ${polarityForReport}; strip variation (luma std): top ${bg.stripStd.top}, bottom ${bg.stripStd.bottom}. ${bg.kind === "flat" ? "A flat background: one modal colour." : "The stops are measured palette entries, and polarity follows their mean luma."}</p>`
      : "";
    const glows = result.glows ?? [];
    const glowHtml = `<h2>Soft glows (measured)</h2>
<p>${glows.length ? glows.map((g) => `region #${g.region}: <code>box-shadow: ${g.glow}</code> (radius ${g.radiusPx}px, halo ${g.deltaLuma > 0 ? "+" : ""}${g.deltaLuma} luma against the nearby background)`).join("; ") : "None measured: no ring just outside a region differs from the nearby background on three sides and fades with distance."}</p>`;
    const pt = result.typography.pixel;
    const typeHtml = pt && pt.sizes.length
      ? `<h2>Type from pixels (measured bands, inferred sizes and weights)</h2>
<p>${pt.method}. Line spacing is measured top-to-top between consecutive bands of the same ink; a font size is inferred from the ink height, so it is marked <code>inferred</code> (method <code>pixel-band</code>), never measured.</p>
<table><thead><tr><th>Measured ink band</th><th>Inferred font size</th><th>Inferred weight</th><th>Measured line spacing</th><th>Inferred line height</th><th>Bands</th></tr></thead><tbody>${pt.sizes.map((sz) => `<tr><td>${sz.bandHeightPx}px tall</td><td>${sz.fontSizePx}px</td><td>${sz.weight === null ? "abstained (stroke between bands)" : `${sz.weight} — ${sz.weightBasis ?? ""}`}</td><td>${sz.lineHeightPx ? `${sz.lineHeightPx}px` : "—"}</td><td>${sz.lineHeightRatio ? `${sz.lineHeightRatio}× (inferred)` : "—"}</td><td>${sz.count}</td></tr>`).join("")}</tbody></table>
${pt.lineHeight ? `<p>Line height: measured line spacing <code>${pt.lineHeight.spacingPx}px</code> over inferred size <code>${pt.lineHeight.sizePx}px</code> -> <code>${pt.lineHeight.normal}</code>× (inferred from ${pt.lineHeight.count} line pair(s)).</p>` : "<p>Line height: no repeated-line bands of the same size were found, so line height abstains.</p>"}`
      : `<h2>Type from pixels</h2>
<p>No glyph-like text bands were measured (solid bars or no text inside the regions); type abstains and the normalizer's defaults apply.</p>`;
    const fidelityHtml = existsSync(join(dir, "fidelity.html"))
      ? `<h2>Fidelity: the generated library beside the crops it came from</h2>
<p>Side by side, from <code>npm run demo:image</code>: <a href="fidelity.html">fidelity.html</a> (each generated component rendered from the tokens next to the measured crop it was generated from).</p>`
      : `<p class="kind">Fidelity view: run <code>npm run demo:image</code> to render the generated library's components beside the crops they came from.</p>`;
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${label} — extracted tokens</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#f5f6f9;color:#17181c}h1{font-size:22px}table{border-collapse:collapse;width:100%;font-size:13px}th{text-align:left;font:600 11px/1.3 ui-monospace,monospace;text-transform:uppercase;letter-spacing:.06em;color:rgba(23,24,28,.6);padding:6px 8px 8px 0}td{padding:6px 8px 6px 0;border-top:1px solid rgba(23,24,28,.12);vertical-align:top}code{font-family:ui-monospace,monospace;font-size:12px}.kind{text-transform:uppercase;font:600 10px/1 ui-monospace,monospace;letter-spacing:.05em;color:rgba(23,24,28,.55)}img{border-radius:6px;border:1px solid rgba(23,24,28,.12)}</style></head><body>
<h1>${label} — extracted tokens</h1>
<p><a href="design-sheet.html">Design sheet</a>: palette, type scale, radii, spacing, shadows/glows and components on one page.</p>
<p>Source image <code>${basename(file)}</code> (${result.meta.width}x${result.meta.height}, scale ${scale}). Measured from pixels: ${result.meta.clusters} colour clusters, ${result.meta.regions ?? 0} regions, ${result.meta.gaps ?? 0} gap values, ${result.meta.shadows ?? 0} shadow${(result.meta.shadows ?? 0) === 1 ? "" : "s"}, ${(result.meta.glows ?? 0)} soft glow${(result.meta.glows ?? 0) === 1 ? "" : "s"}, ${(result.textBands ?? []).length} text-line bands. Abstained (needs a vision pass): ${result.meta.abstained.join(", ")}.</p>
${fidelityHtml}
${bgHtml}
${glowHtml}
${typeHtml}
<h2>Closeness to the source</h2>
<p class="kind" id="closeness">Run <code>npm run demo:image</code> to render a demo screen in the extracted style at this image's size and score it against this image.</p>
<h2>Regions and their crops</h2>
<table><thead><tr><th>Region</th><th>Colour</th><th>Fill</th><th>BBox (image px)</th><th>Corner radius (px)</th><th>Text</th><th>Shadow / glow</th><th>Crop</th></tr></thead><tbody>${regionRows.join("")}</tbody></table>
${visionLog ? `<h2>Vision read (inferred; checked against the pixels)</h2>
<p>Type family guess: <code>${String((visionLog.read as { fontFamilyGuess?: string }).fontFamilyGuess ?? "—")}</code>; type scale (CSS px): <code>${JSON.stringify((visionLog.read as { typeScalePx?: unknown }).typeScalePx ?? {})}</code>; radii: <code>${JSON.stringify((visionLog.read as { radiusPx?: unknown }).radiusPx ?? {})}</code>; spacing: <code>${JSON.stringify((visionLog.read as { spacingPx?: unknown }).spacingPx ?? {})}</code>; confidence ${(visionLog.read as { confidence?: number }).confidence}. Model ${(visionLog.served as string) ?? "?"}, ${(visionLog.inputTokens as number) ?? 0} in / ${(visionLog.outputTokens as number) ?? 0} out tokens. Dropped claims: ${((visionLog.dropped as { claim: string; why: string }[]) ?? []).map((d) => `${d.claim} (${d.why})`).join("; ") || "none"}.</p>` : ""}
<h2>Tokens (${rows.length})</h2>
<table><thead><tr><th>Token</th><th>Value</th><th>Kind</th><th>Provenance</th></tr></thead><tbody>${rows.join("")}</tbody></table>
</body></html>`;
    writeFileSync(join(dir, "report.html"), html);
  }

  const flat = flattenTokens(tokens);
  const byTier = (t: string) => [...flat.keys()].filter((p) => p.startsWith(t + ".")).length;
  const dominant = result.meta.dominant;
  const background = result.background;
  // Polarity follows the largest measured colour cluster (the palette's first
  // entry), as before; the background section reports the gradient stops and
  // their mean luma beside it.
  const polarity = dominant ? (oklchOf(dominant).l < 0.5 ? "dark" : "light") : "light";
  const pixelType = result.typography.pixel;

  writeFileSync(join(dir, "meta.json"), JSON.stringify({
    slug,
    url: `file://${file}`,
    label,
    source: "image",
    ok: flat.size > 0,
    extractMs: Date.now() - started,
    width: result.meta.width,
    height: result.meta.height,
    clusters: result.meta.clusters,
    sampled: result.meta.sampled,
    abstained: result.meta.abstained,
    regions: result.meta.regions,
    gaps: result.meta.gaps,
    shadows: result.meta.shadows,
    glows: result.meta.glows,
    background: background ? { kind: background.kind, gradient: background.gradient, blurred: background.blurred, stops: background.stops, luma: background.luma, stripStd: background.stripStd } : undefined,
    translucentRegions: (result.regions ?? []).filter((r) => r.translucent).length,
    type: pixelType ? { method: pixelType.method, bands: pixelType.bands.filter((b) => b.textLike).length, sizes: pixelType.sizes, lineHeight: pixelType.lineHeight, weights: pixelType.weights } : undefined,
    scale,
    crops: cropFiles,
    dominantFill: dominant,
    polarity,
    tokenCounts: { total: flat.size, ref: byTier("ref"), semantic: byTier("semantic"), component: byTier("component"), colors: [...flat.values()].filter((t) => t.$type === "color").length },
    stats,
  }, null, 2) + "\n");

  console.log(`${slug}: ${flat.size} tokens (${stats.measured} measured, ${stats.derived} derived, ${stats.inferred} inferred, ${stats.default} default) from ${result.meta.clusters} colour clusters, ${polarity}, ${((Date.now() - started) / 1000).toFixed(2)}s`);
  console.log(`  measured  ${result.meta.regions ?? 0} regions (corner radii ${(result.regions ?? []).filter((r) => (r.radiusPx ?? 0) > 0).map((r) => r.radiusPx).join(", ") || "none"} px), ${(result.meta.gaps ?? 0)} gap values, ${(result.meta.shadows ?? 0)} shadow${(result.meta.shadows ?? 0) === 1 ? "" : "s"}, ${(result.meta.glows ?? 0)} soft glow${(result.meta.glows ?? 0) === 1 ? "" : "s"}, ${(result.textBands ?? []).length} text-line bands`);
  if (background) { const bgLabel = background.kind === "flat" ? "flat" : [background.gradient ? "gradient" : "", background.blurred ? "blurred or photographic" : ""].filter(Boolean).join(" + ") || background.kind; console.log(`  background ${bgLabel}: top ${background.stops.top}, bottom ${background.stops.bottom}, luma ${background.luma} -> ${polarity}`); }
  if (pixelType && pixelType.sizes.length) console.log(`  type      from pixels: ${pixelType.sizes.length} size group(s) (inferred sizes ${pixelType.sizes.map((s) => s.fontSizePx + "px").join(", ")}; weights ${pixelType.weights.join(", ") || "abstained"}${pixelType.lineHeight ? `; line height ${pixelType.lineHeight.normal}×` : ""})`);
  console.log(`  abstained: ${result.meta.abstained.join(", ")}${vision ? " (filled by the vision read, marked inferred)" : " (defaults, marked default)"}`);
  console.log(`  report    ${join(dir, "report.html")} (${cropFiles.length} crops)`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
