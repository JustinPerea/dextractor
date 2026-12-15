// Build the bundled sample brand guide PDF from its HTML source, so the PDF
// source has a fixture anyone can regenerate.
//
//   tsx scripts/make-brand-guide.ts

import { chromium } from "playwright";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dir = fileURLToPath(new URL("../spec/fixtures/brand-guide/", import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(join(dir, "brand-guide.html")).href, { waitUntil: "networkidle" });
await page.pdf({ path: join(dir, "brand-guide.pdf"), width: "794px", height: "1123px", printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
await browser.close();
console.log(`wrote ${join(dir, "brand-guide.pdf")}`);
