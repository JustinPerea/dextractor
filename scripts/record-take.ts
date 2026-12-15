// Record one take of the app with Playwright video at 1920x1080.
//
//   tsx scripts/record-take.ts <name> '<steps json>'
//
// Steps: {goto}, {wait}, {scroll: px}, {scrollTo: selector}, {click: selector},
// {untilFile: path, max: ms}. Writes footage/raw/<name>.webm and .mp4.

import { mkdirSync, existsSync, renameSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const name = process.argv[2];
const steps = JSON.parse(process.argv[3] ?? "[]");
const raw = join(root, "footage/raw");
const tmp = join(raw, `.tmp-${name}`);
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: 1920, height: 1080 } } });
const page = await context.newPage();
const t0 = Date.now();
for (const s of steps) {
  if (s.goto) await page.goto(s.goto.startsWith("http") ? s.goto : `http://127.0.0.1:5173${s.goto}`, { waitUntil: "networkidle" }).catch(() => {});
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.scroll) await page.mouse.wheel(0, s.scroll);
  if (s.smoothScroll) {
    for (let i = 0; i < s.smoothScroll.steps; i++) { await page.mouse.wheel(0, s.smoothScroll.px); await page.waitForTimeout(s.smoothScroll.ms ?? 40); }
  }
  if (s.scrollTo) await page.locator(s.scrollTo).first().scrollIntoViewIfNeeded().catch(() => {});
  if (s.click) await page.locator(s.click).first().click().catch(() => {});
  if (s.untilFile) {
    const max = s.max ?? 600000;
    while (!existsSync(s.untilFile) && Date.now() - t0 < max) await page.waitForTimeout(250);
  }
}
await page.waitForTimeout(400);
await context.close();
await browser.close();
const webm = readdirSync(tmp).find((f) => f.endsWith(".webm"));
if (!webm) throw new Error("no video written");
const out = join(raw, `${name}.webm`);
renameSync(join(tmp, webm), out);
rmSync(tmp, { recursive: true, force: true });
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", out, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-crf", "18", join(raw, `${name}.mp4`)]);
rmSync(out);
console.log(`take ${name}: ${((Date.now() - t0) / 1000).toFixed(1)} s → footage/raw/${name}.mp4`);
