// Record one take of the app with Playwright video at 1920x1080.
//
//   tsx scripts/record-take.ts <name> '<steps json>'
//
// Steps: {goto}, {wait}, {scroll: px}, {scrollTo: selector}, {click: selector},
// {type: {selector, text}}, {untilFile: path, max: ms}, {untilJson: {path, expr, max}},
// {untilPage: {url, expr, max}}. Writes footage/raw/<name>.webm and .mp4.
// Width and height come from TAKE_W and TAKE_H (default 1920x1080).

import { mkdirSync, existsSync, readFileSync, renameSync, readdirSync, rmSync } from "node:fs";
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

const W = Number(process.env.TAKE_W ?? 1920);
const H = Number(process.env.TAKE_H ?? 1080);

// Poll until a JSON file (or a URL) satisfies a small expression, e.g.
// `d.summary.failing === 0`. Used to keep the camera rolling through a real run.
const test = (expr: string, d: any) => new Function("d", `return (${expr});`)(d) === true;
async function waitJson(read: () => Promise<any>, expr: string, max: number) {
  const until = Date.now() + max;
  while (Date.now() < until) {
    try { if (test(expr, await read())) return true; } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: W, height: H } } });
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
  if (s.type) {
    const el = page.locator(s.type.selector).first();
    await el.click().catch(() => {});
    await el.fill("");
    await el.pressSequentially(s.type.text, { delay: s.type.delay ?? 45 }).catch(async () => { await el.fill(s.type.text); });
  }
  if (s.untilJson) {
    const max = s.untilJson.max ?? 600000;
    const ok = await waitJson(async () => JSON.parse(readFileSync(s.untilJson.path, "utf8")), s.untilJson.expr, max);
    if (!ok) console.log(`untilJson timed out: ${s.untilJson.expr}`);
  }
  if (s.untilPage) {
    const max = s.untilPage.max ?? 600000;
    const ok = await waitJson(async () => (await fetch(s.untilPage.url, { cache: "no-store" })).json(), s.untilPage.expr, max);
    if (!ok) console.log(`untilPage timed out: ${s.untilPage.expr}`);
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
