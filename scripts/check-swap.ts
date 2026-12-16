// Checks Swap reference on the grid page end to end: start the app and the full
// engine on ports of their own, open the grid page in a browser, press Replay
// heal (our library to 97 of 97 green), then press Swap to goodmachines.ai: the
// engine extracts goodmachines.ai, swaps its tokens onto the healed library and
// rescores; the grid must stay 97 of 97 green with 85 carried and 0 new
// failures. Then swap back to justinperea.com the same way. Restores the tree.
//
//   npm run check:swap
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const children: ChildProcess[] = [];
const stop = (code = 0): never => {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
  process.exit(code);
};
process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));

function freePort(): number {
  const srv = createServer();
  srv.listen(0);
  const port = (srv.address() as { port: number }).port;
  srv.close();
  return port;
}
async function waitFor(url: string, what: string, ms = 180000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

async function main(): Promise<void> {
  const appPort = freePort();
  const appUrl = `http://127.0.0.1:${appPort}`;
  children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
  await waitFor(appUrl, "the app");
  const enginePort = freePort();
  const engineUrl = `http://127.0.0.1:${enginePort}`;
  children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: "ignore", detached: true }));
  await waitFor(`${engineUrl}/health`, "the engine");

  console.log("dextractor check:swap · Swap reference on the grid page: 97 of 97 carried to goodmachines.ai\n");
  let browser = await chromium.launch();
  let page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(`${appUrl}/?page=grid`, { waitUntil: "load" });
  await page.waitForSelector('table[aria-label="Tile status"]', { timeout: 30000 });
  let lastRead: Record<string, any> = {};
  const ensurePage = async (): Promise<void> => {
    if (browser.isConnected() && !page.isClosed()) return;
    console.log(`  browser disconnected or page closed (connected=${browser.isConnected()}); relaunching`);
    if (browser.isConnected()) await browser.close().catch(() => {});
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(`${appUrl}/?page=grid`, { waitUntil: "load" });
    await page.waitForSelector('table[aria-label="Tile status"]', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1200);
  };
  const clickButton = async (name: string): Promise<void> => {
    for (let i = 0; i < 8; i++) {
      await ensurePage();
      try { await page.getByRole("button", { name }).click({ timeout: 10000 }); return; } catch { await page.waitForTimeout(400); }
    }
    throw new Error(`could not click ${name}`);
  };
  const read = async (): Promise<Record<string, any>> => {
    for (let i = 0; i < 80; i++) {
      await ensurePage();
      try {
        lastRead = await page.evaluate(() => {
          const cells = [...document.querySelectorAll('table[aria-label="Tile status"] td')];
          const counters = Object.fromEntries([...document.querySelectorAll("dl div")].map((d) => [d.querySelector("dt")?.textContent ?? "", d.querySelector("dd")?.textContent ?? ""]));
          const status = document.querySelector('[aria-label="Run a source"] [aria-live="polite"]')?.textContent ?? "";
          const subtitle = document.querySelector("main header p")?.textContent ?? "";
          return { green: counters["Green"] ?? "", red: cells.filter((td) => td.getAttribute("data-state") === "failing").length, status, subtitle };
        });
        return lastRead;
      } catch { await page.waitForTimeout(250); }
    }
    return lastRead;
  };

  // Heal our library first (the swap keeps the healed look files).
  const untilStart = Date.now() + 30000;
  let cur = await read();
  while (Date.now() < untilStart && cur.green === "") { await page.waitForTimeout(300); cur = await read(); }
  const t0 = Date.now();
  await clickButton("Replay heal");
  const until1 = Date.now() + 90000;
  while (Date.now() < until1 && !/^Replayed/.test((await read()).status)) { await page.waitForTimeout(300); }
  await page.waitForTimeout(1000);
  cur = await read();
  console.log(`  healed   ${Date.now() - t0} ms · green ${cur.green} · red ${cur.red} · "${cur.status}"`);

  // Swap to goodmachines.ai.
  const t1 = Date.now();
  await clickButton("Swap to goodmachines.ai");
  let swap1 = await read();
  const until2 = Date.now() + 180000;
  while (Date.now() < until2 && !/^Swapped to/.test(swap1.status) && !/^Swap stopped/.test(swap1.status)) { await page.waitForTimeout(400); swap1 = await read(); }
  await page.waitForTimeout(1200);
  swap1 = await read();
  const swap1Ms = Date.now() - t1;
  console.log(`  swap A   ${swap1Ms} ms · green ${swap1.green} · red ${swap1.red} · "${swap1.status}" · "${swap1.subtitle}"`);
  await page.screenshot({ path: join(root, "docs/runs/2026-12-16/swap-grid/grid-swap.png"), fullPage: true }).catch(() => {});

  // Swap back to justinperea.com.
  const t2 = Date.now();
  await clickButton("Swap to justinperea.com");
  let swap2 = await read();
  const untilStartB = Date.now() + 15000;
  while (Date.now() < untilStartB) { swap2 = await read(); if (/^Swapping to https:\/\/justinperea\.com/.test(swap2.status)) break; await page.waitForTimeout(300); }
  const until3 = Date.now() + 180000;
  while (Date.now() < until3 && !/^Swapped to https:\/\/justinperea\.com/.test(swap2.status) && !/^Swap stopped/.test(swap2.status)) { await page.waitForTimeout(400); swap2 = await read(); }
  await page.waitForTimeout(1200);
  swap2 = await read();
  const swap2Ms = Date.now() - t2;
  console.log(`  swap B   ${swap2Ms} ms · green ${swap2.green} · red ${swap2.red} · "${swap2.status}" · "${swap2.subtitle}"`);
  await browser.close();

  const problems: string[] = [];
  if (cur.green !== "97/97") problems.push(`after Replay heal green is ${cur.green}, expected 97/97`);
  if (swap1.green !== "97/97" || swap1.red !== 0) problems.push(`after swapping to goodmachines.ai green/red is ${swap1.green}/${swap1.red}, expected 97/97 and 0`);
  if (!/^Swapped to https:\/\/goodmachines\.ai: 97 of 97 carried, 0 new failures$/.test(swap1.status)) problems.push(`swap A status is "${swap1.status}"`);
  if (!/Reference goodmachines/.test(swap1.subtitle)) problems.push(`swap A subtitle is "${swap1.subtitle}"`);
  if (swap2.green !== "97/97" || swap2.red !== 0) problems.push(`after swapping back green/red is ${swap2.green}/${swap2.red}, expected 97/97 and 0`);
  if (!/^Swapped to https:\/\/justinperea\.com: 97 of 97 carried, 0 new failures$/.test(swap2.status)) problems.push(`swap B status is "${swap2.status}"`);
  if (!/Reference justinperea/.test(swap2.subtitle)) problems.push(`swap B subtitle is "${swap2.subtitle}"`);
  for (const p of problems) console.log(`  FAIL ${p}`);

  const logDir = join(root, "docs/runs/2026-12-16/swap-grid");
  mkdirSync(logDir, { recursive: true });
  writeFileSync(join(logDir, "run.json"), JSON.stringify({
    what: "Swap reference on the grid page: after Replay heal (97 of 97), swapping tokens to goodmachines.ai and back to justinperea.com keeps the healed look files and carries 97 of 97 green (round 47, piece 2)",
    at: new Date().toISOString(),
    healed: cur,
    swapToGoodmachines: { ...swap1, ms: swap1Ms },
    swapBack: { ...swap2, ms: swap2Ms },
  }, null, 2) + "\n");

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  const engineUntil = Date.now() + 5000;
  while (Date.now() < engineUntil) {
    try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; }
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 300));
  try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored " + RESTORE.join(", ")); } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  const ok = problems.length === 0;
  console.log(ok ? "\n  PASS: Swap reference keeps the healed library and carries 97 of 97 green to goodmachines.ai and back, in the browser." : "\n  FAIL: Swap reference did not carry 97 of 97 as expected.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
