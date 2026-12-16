// Image judge path: one command, no keys and no accounts.
//
//   npm run demo:image                                  # the bundled owned mockup
//   npm run demo:image -- <image> <slug> [extract-image flags...]
//
// It runs an image through the same pipeline a website goes through:
// extract:image (pixels -> tokens.json, tokens.css, DESIGN.md, report.html and
// crops under extractions/<slug>/), generate:library (ten components and two
// screens into app/src/generated), then run-grid (the 97-tile grid, scored in a
// real browser with the determinism check and the 20-sample recheck). Every
// step is the real code path; no model is called unless --vision-model is
// passed with your own FIREWORKS_API_KEY.
//
// Files it writes (extractions/<slug>/, app/src/generated, app/public/grid-data.json,
// docs/assets/grid-data.json, docs/assets/grid.html, docs/assets/piece-7-grid.png)
// are restored at the end when they were clean to begin with, so a fresh clone
// ends where it started. --record <dir> keeps a copy of the run (run.json,
// grid.png, grid.html) before restoring; only an image inside this repository
// can be recorded, so a third-party picture never lands in a committed run.

import { createServer } from "node:http";
import { spawn, spawnSync, execFileSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, cpSync } from "node:fs";
import { join, relative, resolve, isAbsolute, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { extractImage, readImage } from "../generator/image.ts";
import { imageSimilarity, tokenCloseness } from "../generator/closeness.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json", "docs/assets"];
const DEFAULT_IMAGE = "spec/fixtures/design-mockup/mockup.png";
const DEFAULT_SLUG = "design-mockup";
const DEFAULT_LABEL = "Design mockup";

const log = (s: string) => console.log(s);
const fail = (s: string): never => { console.error(`\ndemo:image stopped: ${s}`); process.exit(1); };

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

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
  for (const c of children) {
    if (!c.pid) continue;
    try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} }
  }
}

const COMPONENTS = ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"];
const KIND_TO_COMPONENT: Record<string, string> = { button: "Button", pill: "Badge", card: "Card" };

/** Render the generated library's components at rest and lay them beside the measured crops they came from. */
async function buildFidelity(appUrl: string, slug: string, imagePath: string, label: string, meta: any): Promise<{ rendered: string[]; matched: Record<string, string>; dir: string; rows: { component: string; rendered: string | null; crop: string | null; kind: string | null }[] }> {
  const dir = join(root, "extractions", slug);
  const fdir = join(dir, "fidelity");
  mkdirSync(fdir, { recursive: true });
  // Source thumbnail (320 px wide) for components with no matching measured region.
  const src = readImage(imagePath);
  const tw = 320, th = Math.max(1, Math.round((src.height / src.width) * tw));
  const thumb = new PNG({ width: tw, height: th });
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const sx = Math.min(src.width - 1, Math.floor((x / tw) * src.width));
    const sy = Math.min(src.height - 1, Math.floor((y / th) * src.height));
    const si = (src.width * sy + sx) << 2, di = (tw * y + x) << 2;
    for (let k = 0; k < 4; k++) thumb.data[di + k] = src.data[si + k];
  }
  writeFileSync(join(fdir, "source.png"), PNG.sync.write(thumb));
  const crops: { region: number; kind: string; file: string }[] = meta.crops ?? [];
  const matched: Record<string, string> = {};
  const rows: { component: string; rendered: string | null; crop: string | null; kind: string | null }[] = [];
  const rendered: string[] = [];
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(`${appUrl}/?page=showcase&fixture=en&mode=light&dir=ltr&column=rest`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
    await page.evaluate(async () => { await (document as any).fonts.ready; });
    for (const name of COMPONENTS) {
      const el = page.locator(`section[aria-labelledby="h-${name}"]`).first();
      if (!(await el.count())) continue;
      const file = `fidelity/${name}.png`;
      await el.screenshot({ path: join(dir, file) });
      rendered.push(name);
      const kind = Object.keys(KIND_TO_COMPONENT).find((k) => KIND_TO_COMPONENT[k] === name);
      const crop = kind ? crops.find((c) => c.kind === kind) : undefined;
      let cropFile: string | null = null;
      if (crop) {
        cropFile = `fidelity/crop-${name}.png`;
        copyFileSync(join(dir, crop.file), join(dir, cropFile));
        matched[name] = crop.file;
      }
      rows.push({ component: name, rendered: file, crop: cropFile, kind: crop?.kind ?? null });
    }
  } finally {
    await browser.close();
  }
  const rowHtml = rows.map((r) => {
    const source = r.crop ? `<img src="${r.crop}" alt="measured ${r.kind} crop">` : `<img src="fidelity/source.png" alt="source image">`;
    const caption = r.crop ? `measured ${r.kind} crop, region #${crops.find((c) => c.kind === r.kind)?.region ?? "?"}` : "no matching measured region: generated from the token set (source image shown)";
    return `<tr><td><strong>${r.component}</strong></td><td>${r.rendered ? `<img src="${r.rendered}" alt="${r.component} rendered from the generated library">` : "not rendered"}</td><td>${source}</td><td>${caption}</td></tr>`;
  }).join("\n");
  const style = "body{font:14px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#f5f6f9;color:#17181c}h1{font-size:22px}h2{font-size:17px;margin-top:28px}table{border-collapse:collapse;width:100%;font-size:13px}th{text-align:left;font:600 11px/1.3 ui-monospace,monospace;text-transform:uppercase;letter-spacing:.06em;color:rgba(23,24,28,.6);padding:6px 8px 8px 0}td{padding:10px 12px 10px 0;border-top:1px solid rgba(23,24,28,.12);vertical-align:top}img{display:block;max-width:100%;border-radius:6px;border:1px solid rgba(23,24,28,.12);background:#fff}td:nth-child(2){width:46%}td:nth-child(3){width:36%}";
  const section = `<h2>Fidelity: the generated library beside the crops it came from</h2>
<p>Each component rendered at rest from the library generated from these tokens (left), beside the measured region crop it was generated from (right); components with no matching measured region are shown beside the source image.</p>
<table><thead><tr><th>Component</th><th>Generated library (rendered)</th><th>Measured source</th><th>Source</th></tr></thead><tbody>${rowHtml}</tbody></table>`;
  writeFileSync(join(fdir, "fidelity.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${label} — fidelity</title><style>${style}</style></head><body><h1>${label} — fidelity</h1>${section}</body></html>\n`);
  // Put the same side-by-side view into the extraction report.
  const reportPath = join(dir, "report.html");
  if (existsSync(reportPath)) {
    const report = readFileSync(reportPath, "utf8");
    const placeholder = /<p class="kind">Fidelity view:[^<]*<code>[^<]*<\/code>[^<]*<\/p>/;
    const replaced = placeholder.test(report) ? report.replace(placeholder, section) : report.replace("</body>", `${section}</body>`);
    writeFileSync(reportPath, replaced);
  }
  return { rendered, matched, dir: fdir, rows };
}

/** Render a demo screen (the generated Settings screen) in the extracted style at the source image's size and score its closeness to the source. */
async function buildCloseness(appUrl: string, slug: string, imagePath: string, meta: any): Promise<{ overall: number; similarity: ReturnType<typeof imageSimilarity>; tokens: ReturnType<typeof tokenCloseness>; screen: string; width: number; height: number }> {
  const dir = join(root, "extractions", slug);
  const cdir = join(dir, "closeness");
  mkdirSync(cdir, { recursive: true });
  const sourcePng = readImage(imagePath);
  const width = sourcePng.width, height = sourcePng.height;
  const screenPath = join(cdir, "screen.png");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const mode = meta.polarity === "dark" ? "dark" : "light";
    await page.goto(`${appUrl}/?page=settings&fixture=en&mode=${mode}&dir=ltr`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }" });
    await page.evaluate(async () => { await (document as any).fonts.ready; });
    await page.waitForTimeout(120);
    await page.screenshot({ path: screenPath });
  } finally {
    await browser.close();
  }
  const renderedPng = readImage(screenPath);
  const source = extractImage(imagePath);
  const rendered = extractImage(screenPath);
  const similarity = imageSimilarity(sourcePng, renderedPng);
  const tokenSizes = (() => {
    try {
      const doc = JSON.parse(readFileSync(join(dir, "tokens.json"), "utf8"));
      return Object.values(doc?.ref?.font?.size ?? {}).map((t: any) => Number(t?.$value?.value)).filter((n) => Number.isFinite(n));
    } catch { return []; }
  })();
  const tokens = tokenCloseness(source, rendered, { sourceTypeTokens: tokenSizes });
  const fmt = (v: number | null, unit = "") => (v === null ? "—" : `${v}${unit}`);
  const list = (a: number[], unit = "") => (a.length ? a.join(", ") + unit : "—");
  const row = (name: string, value: string, detail: string) => `<tr><td><strong>${name}</strong></td><td>${value}</td><td>${detail}</td></tr>`;
  const section = `<p><strong>Overall image similarity: ${similarity.overall}</strong> (1 = identical; ${similarity.grid} grid: colour similarity ${similarity.colourSimilarity} from mean ΔE ${similarity.meanDeltaE}, structure similarity ${similarity.structureSimilarity}).</p>
<table><thead><tr><th>Token</th><th>Difference</th><th>Source vs rendered screen</th></tr></thead><tbody>
${row("Colour (ΔE2000)", `mean ${fmt(tokens.colour.meanDeltaE)}, dominant ${fmt(tokens.colour.dominantDeltaE)}`, tokens.colour.matched.map((m) => `${m.source} → ${m.rendered} (ΔE ${m.deltaE})`).join("; ") || "—")}
${row("Corner radius", `${fmt(tokens.radius.meanDiffPx, " px")}`, `source ${list(tokens.radius.source, " px")} · rendered ${list(tokens.radius.rendered, " px")}`)}
${row("Spacing gaps", `${fmt(tokens.spacing.meanDiffPx, " px")}`, `source ${list(tokens.spacing.source, " px")} · rendered ${list(tokens.spacing.rendered, " px")}`)}
${row("Type size", `${fmt(tokens.typeSize.meanDiffPx, " px")}`, `source ${list(tokens.typeSize.source, " px")} (${tokens.typeSize.basis}) · rendered ${list(tokens.typeSize.rendered, " px")}`)}
</tbody></table>
<p>The demo screen (the generated Settings screen) rendered at ${width}x${height} in the extracted style: <a href="closeness/screen.png"><img src="closeness/screen.png" width="320" alt="the generated Settings screen rendered at the source image's size"></a> <a href="closeness/screen.png">closeness/screen.png</a></p>`;
  for (const file of ["design-sheet.html", "report.html"]) {
    const path = join(dir, file);
    if (!existsSync(path)) continue;
    const html = readFileSync(path, "utf8");
    const re = /<p[^>]*id="closeness"[^>]*>[\s\S]*?<\/p>/;
    if (re.test(html)) writeFileSync(path, html.replace(re, section));
  }
  return { overall: similarity.overall, similarity, tokens, screen: "closeness/screen.png", width, height };
}

async function main(): Promise<void> {
  // Positional arguments come before any --flag; anything after is passed to
  // extract:image (--scale, --vision, --vision-model, --label).
  const dash = process.argv.findIndex((a, i) => i >= 2 && a.startsWith("--"));
  const positional = process.argv.slice(2, dash < 0 ? undefined : dash);
  const passthrough = dash < 0 ? [] : process.argv.slice(dash);
  const imageArg = positional[0] ?? DEFAULT_IMAGE;
  const slug = positional[1] ?? (positional[0] ? "" : DEFAULT_SLUG);
  if (!slug || slug.startsWith("-")) fail("usage: npm run demo:image -- [<image> <slug>] [--label Name] [--vision file.json] [--vision-model auto] [--record dir]");
  const imagePath = isAbsolute(imageArg) ? imageArg : resolve(root, imageArg);
  if (!existsSync(imagePath)) fail(`image not found: ${imageArg}`);
  const recordDir = arg("--record");
  const imageRel = relative(root, imagePath);
  const insideRepo = !imageRel.startsWith("..") && !isAbsolute(imageRel);
  if (recordDir && !insideRepo) {
    fail(`--record takes only an image inside this repository (${DEFAULT_IMAGE} is owned; a licensed image needs its license recorded in the repo). ${imageArg} is outside it; run without --record, or keep that image local and gitignored.`);
  }
  const label = arg("--label") ?? (imageArg === DEFAULT_IMAGE ? DEFAULT_LABEL : slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
  // --record and --label are the demo's flags; extract:image gets the rest.
  const extractFlags: string[] = [];
  for (let i = 0; i < passthrough.length; i++) {
    if (passthrough[i] === "--record") { i++; continue; }
    if (passthrough[i] === "--label") { extractFlags.push("--label", label); i++; continue; }
    extractFlags.push(passthrough[i]);
  }
  if (!passthrough.includes("--label")) extractFlags.push("--label", label);

  const wasClean = cleanTree();
  let restored = false;
  const restore = (): void => {
    if (restored) return;
    restored = true;
    stopAll();
    try {
      execFileSync("git", ["checkout", "--", "app/src/generated", "app/public/grid-data.json"], { cwd: root });
      if (wasClean) execFileSync("git", ["checkout", "--", "docs/assets"], { cwd: root });
      log(`  restored     app/src/generated, app/public/grid-data.json${wasClean ? ", docs/assets" : " (docs/assets left as they were: the tree had local changes before the run)"}`);
    } catch { log("  note         could not restore app/src/generated, app/public/grid-data.json; run git checkout -- app/src/generated app/public/grid-data.json"); }
  };
  const started = Date.now();
  const steps: { label: string; ms: number }[] = [];
  log("dextractor demo:image · no keys, no accounts (unless you pass --vision-model with your own key)\n");
  log(`  image        ${insideRepo ? imageRel : imageArg}${imageArg === DEFAULT_IMAGE ? " (owned: drawn by spec/fixtures/design-mockup/make-mockup.mjs, MIT)" : ""}`);
  log(`  slug         ${slug}`);

  try {
    // 1. Image -> tokens. Pixels only unless a vision flag was passed through.
    const ex = tsx("scripts/extract-image.ts", [imagePath, slug, ...extractFlags]);
    if (ex.status !== 0) fail(`extract:image exited ${ex.status}:\n${ex.out.trim()}`);
    steps.push({ label: "extract:image", ms: ex.ms });
    const metaPath = join(root, "extractions", slug, "meta.json");
    if (!existsSync(metaPath)) fail(`extract:image wrote no ${relative(root, metaPath)}`);
    const meta = JSON.parse(readFileSync(metaPath, "utf8"));
    for (const line of ex.out.trim().split("\n").filter((l) => l.trim() && !l.startsWith(">") && !l.includes("scripts/extract-image.ts"))) log(`  ${line}`);
    const visionPathOut = join(root, "extractions", slug, "vision-read.json");
    const visionRead = existsSync(visionPathOut) ? JSON.parse(readFileSync(visionPathOut, "utf8")) : undefined;
    if (!meta.ok) fail(`extract:image produced no tokens for ${imageArg}`);
    log(`  tokens       ${meta.tokenCounts?.total ?? "?"} total · ${meta.tokenCounts?.colors ?? "?"} colours · ${meta.polarity}`);

    // 2. Tokens -> the generated library (ten components and two screens).
    const gen = tsx("scripts/generate-library.ts", [slug]);
    if (gen.status !== 0) fail(`generate:library exited ${gen.status}:\n${gen.out.trim()}`);
    steps.push({ label: "generate:library", ms: gen.ms });
    log(`  generate     ${gen.out.trim().split("\n").pop() ?? "10 components"}`);

    // 3. The app, on a port of its own, and the real grid scorer against it.
    const appPort = freePort();
    const appUrl = `http://127.0.0.1:${appPort}`;
    children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
    await waitFor(appUrl, "the app");
    const grid = tsx("scripts/run-grid.ts", ["--base", appUrl]);
    if (grid.status !== 0) fail(`run-grid exited ${grid.status}:\n${grid.out.trim()}`);
    steps.push({ label: "run-grid", ms: grid.ms });
    const gridData = JSON.parse(readFileSync(join(root, "app/public/grid-data.json"), "utf8"));
    const s = gridData.summary;
    const failing = Object.entries(gridData.tiles as Record<string, { score: number; rules: Record<string, number> }>)
      .filter(([, t]) => t.score > 0)
      .map(([tile, t]) => ({ tile, score: t.score, rules: Object.keys(t.rules) }));
    const byRule: Record<string, number> = {};
    for (const t of Object.values(gridData.tiles as Record<string, { rules: Record<string, number> }>)) {
      for (const [r, n] of Object.entries(t.rules)) byRule[r] = (byRule[r] ?? 0) + n;
    }
    log(`  score        ${s.total} tiles · ${s.green} green · ${s.failing} red · deterministic: ${s.deterministic ? "yes" : "no"} · median recheck ${s.medianRecheckMs} ms`);
    for (const f of failing) log(`    red        ${f.tile} · score ${f.score} · ${f.rules.join(", ")}`);
    log(`  findings     ${Object.entries(byRule).sort().map(([r, n]) => `${r}=${n}`).join(" ")}`);

    // 3b. Fidelity view: the generated library's components beside the crops
    // they came from, rendered by the app that was just scored.
    let fidelity: Awaited<ReturnType<typeof buildFidelity>> | null = null;
    try {
      fidelity = await buildFidelity(appUrl, slug, imagePath, label, meta);
      log(`  fidelity     ${fidelity.rendered.length} components rendered beside ${Object.keys(fidelity.matched).length} measured crop(s) (extractions/${slug}/report.html, fidelity/fidelity.html)`);
    } catch (err) {
      log(`  fidelity     could not render the components: ${err instanceof Error ? err.message : String(err)}`);
    }

    // 3c. Closeness score: a demo screen rendered in the extracted style at the
    // source image's size, scored against the source (per-token and overall).
    let closeness: Awaited<ReturnType<typeof buildCloseness>> | null = null;
    try {
      closeness = await buildCloseness(appUrl, slug, imagePath, meta);
      const c = closeness.tokens;
      log(`  closeness    overall similarity ${closeness.overall} · colour ΔE ${c.colour.meanDeltaE ?? "—"} · radius Δ${c.radius.meanDiffPx ?? "—"}px · spacing Δ${c.spacing.meanDiffPx ?? "—"}px · type Δ${c.typeSize.meanDiffPx ?? "—"}px (extractions/${slug}/design-sheet.html)`);
    } catch (err) {
      log(`  closeness    could not render the demo screen: ${err instanceof Error ? err.message : String(err)}`);
    }

    // 4. Keep a copy of the run before the tree is restored.
    if (recordDir) {
      const outDir = isAbsolute(recordDir) ? recordDir : join(root, recordDir);
      mkdirSync(outDir, { recursive: true });
      copyFileSync(join(root, "docs/assets/piece-7-grid.png"), join(outDir, "grid.png"));
      copyFileSync(join(root, "docs/assets/grid.html"), join(outDir, "grid.html"));
      if (visionRead) copyFileSync(visionPathOut, join(outDir, "vision-read.json"));
      // The report (with its fidelity section), the fidelity renders and the
      // crops travel with the record so the view works from the record folder.
      const reportSrc = join(root, "extractions", slug, "report.html");
      if (existsSync(reportSrc)) copyFileSync(reportSrc, join(outDir, "report.html"));
      const sheetSrc = join(root, "extractions", slug, "design-sheet.html");
      if (existsSync(sheetSrc)) copyFileSync(sheetSrc, join(outDir, "design-sheet.html"));
      if (fidelity) {
        cpSync(join(root, "extractions", slug, "fidelity"), join(outDir, "fidelity"), { recursive: true });
        copyFileSync(join(root, "extractions", slug, "fidelity", "fidelity.html"), join(outDir, "fidelity.html"));
        cpSync(join(root, "extractions", slug, "crops"), join(outDir, "crops"), { recursive: true });
      }
      if (closeness) cpSync(join(root, "extractions", slug, "closeness"), join(outDir, "closeness"), { recursive: true });
      // A third-party image carries its credit in SOURCE.md beside it; copy
      // the source page, creator and license into the run log.
      const sourcePath = join(dirname(imagePath), "SOURCE.md");
      const sourceText = existsSync(sourcePath) ? readFileSync(sourcePath, "utf8") : "";
      const field = (name: string) => new RegExp(`^- \\*\\*${name}:\\*\\* (.*)$`, "m").exec(sourceText)?.[1]?.trim();
      const record = {
        what: `demo:image — an image through the whole pipeline: image -> tokens -> generated library -> scored on the grid (${s.total} tiles)`,
        at: new Date().toISOString(),
        command: `npm run demo:image${positional.length || passthrough.length ? ` -- ${[...positional, ...passthrough].join(" ")}` : ""}`,
        image: insideRepo ? imageRel : imageArg,
        license: imageArg === DEFAULT_IMAGE
          ? "owned: drawn by this repository (spec/fixtures/design-mockup/make-mockup.mjs, MIT)"
          : sourceText
            ? `third-party: ${field("License") ?? "license recorded in SOURCE.md"} (${relative(root, sourcePath)})`
            : "in-repository image; record its license beside it",
        ...(sourceText ? {
          source: { file: relative(root, sourcePath), creator: field("Creator") ?? null, sourcePage: field("Source page") ?? null, fileUrl: field("File") ?? null, license: field("License") ?? null },
        } : {}),
        slug,
        tokens: {
          total: meta.tokenCounts?.total,
          measured: meta.stats?.measured,
          derived: meta.stats?.derived,
          default: meta.stats?.default,
          ...(meta.stats?.inferred ? { inferred: meta.stats.inferred } : {}),
          colors: meta.tokenCounts?.colors,
          clusters: meta.clusters,
          regions: meta.regions,
          gaps: meta.gaps,
          shadows: meta.shadows,
          polarity: meta.polarity,
          abstained: meta.abstained,
        },
        ...(meta.background ? { background: meta.background } : {}),
        ...(meta.glows !== undefined ? { glows: meta.glows } : {}),
        ...(meta.translucentRegions ? { translucentRegions: meta.translucentRegions } : {}),
        ...(meta.type ? { type: meta.type } : {}),
        ...(existsSync(join(root, "extractions", slug, "design-sheet.html")) ? { designSheet: "design-sheet.html" } : {}),
        ...(closeness ? { closeness: { overallImageSimilarity: closeness.overall, similarity: closeness.similarity, perToken: closeness.tokens, screen: closeness.screen, screenSize: `${closeness.width}x${closeness.height}`, demoScreen: "settings", note: "The generated Settings screen rendered at the source image's size in the extracted style, compared with the source image: per-token differences between the source's measurements and the rendered screen's own measurements, and one overall image-similarity number (mean of colour similarity 1 - mean deltaE/100 and structure similarity from the luma correlation on a 32x32 grid)." } } : {}),
        ...(fidelity ? { fidelity: { rendered: fidelity.rendered, matchedCrops: fidelity.matched, view: "fidelity.html", report: "report.html" } } : {}),
        ...(visionRead ? {
          vision: {
            served: visionRead.served,
            model: visionRead.model,
            inputTokens: visionRead.inputTokens,
            outputTokens: visionRead.outputTokens,
            ms: visionRead.ms,
            components: (visionRead.read?.components ?? []).length,
            dropped: (visionRead.dropped ?? []).length,
            confidence: visionRead.read?.confidence,
            fontFamilyGuess: visionRead.read?.fontFamilyGuess ?? null,
            typeScalePx: visionRead.read?.typeScalePx,
            radiusPx: visionRead.read?.radiusPx,
            spacingPx: visionRead.read?.spacingPx,
            note: "A Fireworks vision model through Nexus named the type scale, radii, spacing and components; every claim was checked against the pixels, and what survived is marked inferred, never measured.",
          },
        } : {}),
        steps,
        grid: {
          total: s.total,
          green: s.green,
          failing: s.failing,
          acceptedByPolicy: s.acceptedByPolicy ?? 0,
          deterministic: s.deterministic,
          medianRecheckMs: s.medianRecheckMs,
          findingsByRule: byRule,
          red: failing,
        },
        elapsedMs: Date.now() - started,
        note: `Every step is the real code path: extract:image reads the pixels${visionRead ? `, and a Fireworks vision pass through Nexus (served ${visionRead.served}) named the type scale, radii, spacing and components, each claim checked against the pixels and marked inferred` : " (no model call; type sizes and weights are inferred from measured text bands where they separate, and marked inferred)"}, generate:library writes the ten components and two screens, run-grid scores all tiles in Chromium with the determinism check and the 20-sample recheck, and the fidelity view renders the generated components beside the crops they came from.`,
      };
      writeFileSync(join(outDir, "run.json"), JSON.stringify(record, null, 2) + "\n");
      log(`  record       ${relative(root, outDir)}/run.json, grid.png, grid.html, report.html, design-sheet.html${visionRead ? ", vision-read.json" : ""}${fidelity ? ", fidelity.html, fidelity/" : ""}${closeness ? ", closeness/" : ""}`);
    }
    restore();
    log(`\n${slug}: ${meta.tokenCounts?.total ?? "?"} tokens -> 10 components -> ${s.total} tiles scored: ${s.green} green, ${s.failing} red, deterministic ${s.deterministic ? "yes" : "no"} (${((Date.now() - started) / 1000).toFixed(1)} s).`);
    log(visionRead
      ? `The vision pass called ${visionRead.served} through Nexus with your key (${visionRead.inputTokens} in / ${visionRead.outputTokens} out tokens); every claim was checked against the pixels and marked inferred.`
      : "No key, no account, no model call. The tokens, the report and the crops stay under");
    if (!visionRead) log(`extractions/${slug}/ (gitignored); the tree's generated files were restored.`);
    else log(`The tokens, the report and the crops stay under extractions/${slug}/ (gitignored); the tree's generated files were restored.`);
  } finally {
    stopAll();
    await new Promise((r) => setTimeout(r, 400));
    restore();
  }
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => { stopAll(); process.exit(process.exitCode ?? 0); });
