// Render the bundled mood board fixture to a PNG, so the image route has a real
// input anyone can regenerate.
//
//   tsx scripts/make-mood-board.ts

import { execFileSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { chromium } from "playwright";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dir = fileURLToPath(new URL("../spec/fixtures/mood-board/", import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(dir, "mood-board.html")).href, { waitUntil: "networkidle" });
await page.evaluate(() => document.body.classList.add("go"));
await page.waitForTimeout(500);
await page.screenshot({ path: join(dir, "mood-board.png") });
await browser.close();

// A short clip of the same board, for the video route: one entrance animation.
const rec = await chromium.launch();
const ctx = await rec.newContext({ viewport: { width: 1200, height: 900 }, recordVideo: { dir: join(dir, ".tmp"), size: { width: 1200, height: 900 } } });
const p2 = await ctx.newPage();
await p2.goto(pathToFileURL(join(dir, "mood-board.html")).href, { waitUntil: "networkidle" });
await p2.waitForTimeout(400);
await p2.evaluate(() => document.body.classList.add("go"));
await p2.waitForTimeout(900);
await ctx.close();
await rec.close();
const webm = readdirSync(join(dir, ".tmp")).find((f) => f.endsWith(".webm"));
if (!webm) throw new Error("no clip written");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(dir, ".tmp", webm), "-c:v", "libx264", "-pix_fmt", "yuv420p", join(dir, "mood-board.mp4")]);
rmSync(join(dir, ".tmp"), { recursive: true, force: true });
console.log(`wrote ${join(dir, "mood-board.png")} and mood-board.mp4`);
