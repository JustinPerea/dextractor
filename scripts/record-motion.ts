// Record the motion harness so the motion route has a real input: one click, one
// animation, captured at 60 fps.
//
//   tsx scripts/record-motion.ts [out]

import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = process.argv[2] ?? join(root, "footage/raw/motion-harness.mp4");
mkdirSync(dirname(out), { recursive: true });
const tmp = join(root, "footage/.motion-tmp");
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 640, height: 480 }, recordVideo: { dir: tmp, size: { width: 640, height: 480 } } });
const page = await ctx.newPage();
await page.goto(pathToFileURL(join(root, "spec/fixtures/motion/harness.html")).href, { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await page.mouse.click(320, 240);
await page.waitForTimeout(900);
await ctx.close();
await browser.close();

const webm = readdirSync(tmp).find((f) => f.endsWith(".webm"));
if (!webm) throw new Error("no video written");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(tmp, webm), "-r", "60", "-c:v", "libx264", "-pix_fmt", "yuv420p", out]);
rmSync(tmp, { recursive: true, force: true });
console.log(`recorded ${out}`);
