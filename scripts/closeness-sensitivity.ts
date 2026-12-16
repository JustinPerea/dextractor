// Sensitivity check for the closeness score (round 59): does a wrong token set
// clearly lose? Re-score the rebuild with deliberately wrong tokens — palette
// shifted, radii zeroed, type scale off by two steps, spacing doubled — and
// with a blank page. Records how far each drops from the baseline.
//
//   tsx scripts/closeness-sensitivity.ts <image> <slug> [--label Name] [--out file.json]

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { extractImage, readImage } from "../generator/image.ts";
import { type TokenDoc } from "../generator/contract/tokens.ts";
import { imageSimilarity, paletteShifted, radiiZeroed, spacingDoubled, typeScaleOffByTwo } from "../generator/closeness.ts";
import { scoreRebuild } from "./closeness-run.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const fail = (s: string): never => { console.error(`closeness-sensitivity stopped: ${s}`); process.exit(1); };
const r3 = (n: number) => Math.round(n * 1000) / 1000;

async function main(): Promise<void> {
  const positional = process.argv.slice(2).filter((a, i) => i === 0 || !a.startsWith("--"))[0];
  const imageArg = positional;
  const slug = process.argv[3];
  if (!imageArg || !slug || slug.startsWith("--")) fail("usage: tsx scripts/closeness-sensitivity.ts <image> <slug> [--label Name] [--out file.json]");
  const imagePath = isAbsolute(imageArg) ? imageArg : resolve(root, imageArg);
  if (!existsSync(imagePath)) fail(`image not found: ${imageArg}`);
  const label = arg("--label") ?? slug;
  const outFile = arg("--out");
  const ex = spawnSync("node", ["--import", "tsx", "scripts/extract-image.ts", imagePath, slug, "--label", label], { cwd: root, encoding: "utf8" });
  if (ex.status !== 0) fail(`extract:image exited ${ex.status}:\n${(ex.stderr ?? ex.stdout ?? "").slice(-400)}`);
  const dir = join(root, "extractions", slug);
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  const tokens = JSON.parse(readFileSync(join(dir, "tokens.json"), "utf8")) as TokenDoc;
  const sourcePng = readImage(imagePath);
  const source = extractImage(imagePath);
  const mode: "light" | "dark" = meta.polarity === "dark" ? "dark" : "light";
  const sdir = join(dir, "sensitivity");
  mkdirSync(sdir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: sourcePng.width, height: sourcePng.height }, deviceScaleFactor: 1 });
  const regions = (source.regions ?? []).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
  try {
    const scoreWith = async (tag: string, doc: TokenDoc) => {
      const s = await scoreRebuild(page, slug, source, doc, mode, sourcePng, source, meta, { rebuildPath: join(sdir, `${tag}-rebuild.png`), heatmapPath: join(sdir, `${tag}-heatmap.png`) });
      return { overall: s.overall, similarity: s.similarity, agreement: s.agreement, colourDeltaE: s.tokens.colour.meanDeltaE, radiusDiffPx: s.tokens.radius.meanDiffPx, spacingDiffPx: s.tokens.spacing.meanDiffPx, typeDiffPx: s.tokens.typeSize.meanDiffPx };
    };
    const baseline = await scoreWith("baseline", tokens);
    const cases: { name: string; overall: number; drop: number; similarity: any; agreement: any }[] = [];
    for (const [name, doc] of [
      ["palette shifted (hue +120)", paletteShifted(tokens)],
      ["radii zeroed", radiiZeroed(tokens)],
      ["type scale off by two steps", typeScaleOffByTwo(tokens)],
      ["spacing doubled", spacingDoubled(tokens)],
    ] as [string, TokenDoc][]) {
      const s = await scoreWith(name.split(" ")[0], doc);
      cases.push({ name, overall: s.overall, drop: r3(baseline.overall - s.overall), similarity: s.similarity, agreement: s.agreement });
    }
    // Blank page: an empty white page at the source's size.
    const blankHtml = join(sdir, "blank.html");
    writeFileSync(blankHtml, `<!doctype html><html><head><meta charset="utf-8"><title>Blank</title></head><body data-blank="1" style="margin:0;width:${sourcePng.width}px;height:${sourcePng.height}px;background:#ffffff"></body></html>`);
    await page.setViewportSize({ width: sourcePng.width, height: sourcePng.height });
    await page.goto("file://" + blankHtml, { waitUntil: "load" });
    await page.waitForSelector("body[data-blank]");
    const blankPath = join(sdir, "blank.png");
    await page.screenshot({ path: blankPath });
    const blankSim = imageSimilarity(sourcePng, readImage(blankPath), { regions });
    cases.push({ name: "blank page", overall: Math.round((0.7 * blankSim.overall + 0.3 * baseline.agreement.overall) * 1000) / 1000, drop: 0, similarity: blankSim, agreement: baseline.agreement });
    cases[cases.length - 1].drop = r3(baseline.overall - cases[cases.length - 1].overall);
    const record = {
      what: "closeness sensitivity check: the rebuild is re-scored with deliberately wrong tokens and with a blank page, and each case's drop from the baseline is recorded",
      at: new Date().toISOString(),
      command: `tsx scripts/closeness-sensitivity.ts ${process.argv.slice(2).join(" ")}`,
      image: relative(root, imagePath),
      slug,
      label,
      baseline: { overall: baseline.overall, similarity: baseline.similarity, agreement: baseline.agreement, colourDeltaE: baseline.colourDeltaE, radiusDiffPx: baseline.radiusDiffPx, spacingDiffPx: baseline.spacingDiffPx, typeDiffPx: baseline.typeDiffPx },
      cases,
      note: "The rebuild places the measured regions at their measured positions and sizes and styles them from tokens.json: colours, radii, shadows, type-scale-driven bar heights and spacing-driven offsets. The score compares the rebuild with the source on a 32x32 grid weighted towards the component regions: colour (deltaE2000), luma structure and edges, averaged with token-vs-measurement agreement (colours, radii, type sizes, spacing).",
    };
    console.log(`\n${label} (${relative(root, imagePath)}) — baseline rebuild closeness ${baseline.overall}`);
    console.log(`  ${"case".padEnd(30)} ${"score".padEnd(8)} ${"drop".padEnd(8)} image(colour/structure/edge)  agreement(colour/radius/type/spacing)`);
    for (const c of cases) console.log(`  ${c.name.padEnd(30)} ${String(c.overall).padEnd(8)} ${("-" + c.drop.toFixed(3)).padEnd(8)} ${c.similarity.colourSimilarity}/${c.similarity.structureSimilarity}/${c.similarity.edgeSimilarity}   ${c.agreement.colour}/${c.agreement.radius}/${c.agreement.typeSize}/${c.agreement.spacing}`);
    if (outFile) {
      const p = isAbsolute(outFile) ? outFile : join(root, outFile);
      mkdirSync(join(p, ".."), { recursive: true });
      writeFileSync(p, JSON.stringify(record, null, 2) + "\n");
      console.log(`  wrote ${relative(root, p)}`);
    }
  } finally {
    await browser.close().catch(() => {});
  }
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
