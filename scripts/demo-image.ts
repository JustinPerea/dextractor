// Image judge path: one command, no keys and no accounts.
//
//   npm run demo:image                                  # the bundled owned mockup
//   npm run demo:image -- <image> <slug> [extract-image flags...]
//
// It runs an image through the same pipeline a website goes through:
// extract:image (pixels -> tokens.json, tokens.css, DESIGN.md, report.html and
// crops under extractions/<slug>/), generate:library (ten components and two
// screens into app/src/generated), then run-grid (the 85-tile grid, scored in a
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
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join, relative, resolve, isAbsolute, dirname } from "node:path";
import { fileURLToPath } from "node:url";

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

    // 4. Keep a copy of the run before the tree is restored.
    if (recordDir) {
      const outDir = isAbsolute(recordDir) ? recordDir : join(root, recordDir);
      mkdirSync(outDir, { recursive: true });
      copyFileSync(join(root, "docs/assets/piece-7-grid.png"), join(outDir, "grid.png"));
      copyFileSync(join(root, "docs/assets/grid.html"), join(outDir, "grid.html"));
      if (visionRead) {
        copyFileSync(visionPathOut, join(outDir, "vision-read.json"));
        copyFileSync(join(root, "extractions", slug, "report.html"), join(outDir, "report.html"));
      }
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
        note: `Every step is the real code path: extract:image reads the pixels${visionRead ? `, and a Fireworks vision pass through Nexus (served ${visionRead.served}) named the type scale, radii, spacing and components, each claim checked against the pixels and marked inferred` : " (no model call; type, spacing and radii abstain)"}, generate:library writes the ten components and two screens, and run-grid scores all tiles in Chromium with the determinism check and the 20-sample recheck.`,
      };
      writeFileSync(join(outDir, "run.json"), JSON.stringify(record, null, 2) + "\n");
      log(`  record       ${relative(root, outDir)}/run.json, grid.png, grid.html${visionRead ? ", vision-read.json, report.html" : ""}`);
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
