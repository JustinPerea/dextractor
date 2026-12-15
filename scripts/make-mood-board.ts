// Render the bundled mood board fixture to a PNG, so the image route has a real
// input anyone can regenerate.
//
//   tsx scripts/make-mood-board.ts

import { chromium } from "playwright";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dir = fileURLToPath(new URL("../spec/fixtures/mood-board/", import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(dir, "mood-board.html")).href, { waitUntil: "networkidle" });
await page.screenshot({ path: join(dir, "mood-board.png") });
await browser.close();
console.log(`wrote ${join(dir, "mood-board.png")}`);
