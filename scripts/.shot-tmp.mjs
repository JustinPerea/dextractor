import { chromium } from "playwright";
const [out] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await p.goto("http://127.0.0.1:5173/?page=grid", { waitUntil: "networkidle" });
await p.waitForTimeout(4500);
await p.screenshot({ path: out });
await b.close();
console.log(out);
