// Checks the Replay heal button on the grid page end to end: start the app and
// the full engine on ports of their own, open the grid page in a browser, press
// Replay heal, and check that the accepted patches go through the gate and the
// tiles turn green (85 of 85, 6 accepted, 0 refused), then that a second press
// is a no-op (0 accepted). Restores the tree it touched.
//
//   npm run check:replay
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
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

  console.log("dextractor check:replay · the Replay heal button on the grid page, through the gate\n");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(`${appUrl}/?page=grid`, { waitUntil: "load" });
  await page.waitForSelector('table[aria-label="Tile status"]', { timeout: 30000 });
  const read = () => page.evaluate(() => {
    const cells = [...document.querySelectorAll('table[aria-label="Tile status"] td')];
    const counters = Object.fromEntries([...document.querySelectorAll("dl div")].map((d) => [d.querySelector("dt")?.textContent ?? "", d.querySelector("dd")?.textContent ?? ""]));
    const events = [...document.querySelectorAll('[aria-label="Gate decisions"] li')].map((li) => li.textContent ?? "");
    const status = document.querySelector('[aria-label="Run a source"] [aria-live="polite"]')?.textContent ?? "";
    return { green: counters["Green"] ?? "", accepted: counters["Accepted"] ?? "", refused: counters["Refused"] ?? "", red: cells.filter((td) => td.getAttribute("data-state") === "failing").length, acceptedEvents: events.filter((e) => e.startsWith("Accepted")).length, status };
  });
  // Wait until the engine has written its startup feed (the page polls every 700 ms).
  const untilStart = Date.now() + 30000;
  let before = await read();
  while (Date.now() < untilStart && before.green === "") { await page.waitForTimeout(300); before = await read(); }
  console.log(`  before   green ${before.green} · red ${before.red} · accepted events ${before.acceptedEvents}`);
  if (before.red !== 15 || before.acceptedEvents !== 0) {
    console.log(`\n  FAIL: expected the shipped pass-1 grid (15 red, no events), got ${JSON.stringify(before)}`);
    await browser.close(); stop(1);
  }

  const t0 = Date.now();
  await page.getByRole("button", { name: "Replay heal" }).click();
  let after = await read();
  const until = Date.now() + 120000;
  while (Date.now() < until && !after.status.startsWith("Replayed:")) { await page.waitForTimeout(300); after = await read(); }
  const elapsedMs = Date.now() - t0;
  // Give the feed poll one more tick so the counters and cells match the last patch.
  await page.waitForTimeout(1200);
  after = await read();
  console.log(`  replay   ${elapsedMs} ms · green ${after.green} · red ${after.red} · accepted ${after.accepted} · refused ${after.refused} · accepted events ${after.acceptedEvents} · "${after.status}"`);
  await page.screenshot({ path: join(root, "docs/runs/2026-12-16/replay-heal/grid.png"), fullPage: true }).catch(() => {});

  const t1 = Date.now();
  await page.getByRole("button", { name: "Replay heal" }).click();
  let second = await read();
  const until2 = Date.now() + 30000;
  while (Date.now() < until2 && !second.status.startsWith("Replayed:")) { await page.waitForTimeout(300); second = await read(); }
  await page.waitForTimeout(1200);
  second = await read();
  console.log(`  again    ${Date.now() - t1} ms · green ${second.green} · accepted ${second.accepted} · accepted events ${second.acceptedEvents} · "${second.status}"`);
  await browser.close();

  const problems: string[] = [];
  if (after.green !== "85/85") problems.push(`green is ${after.green}, expected 85/85`);
  if (after.red !== 0) problems.push(`${after.red} red tiles remain`);
  if (after.accepted !== "6") problems.push(`accepted counter is ${after.accepted}, expected 6`);
  if (after.refused !== "0") problems.push(`refused counter is ${after.refused}, expected 0`);
  if (after.acceptedEvents !== 6) problems.push(`${after.acceptedEvents} accepted events, expected 6`);
  if (!/^Replayed: 6 accepted, 0 refused$/.test(after.status)) problems.push(`status is "${after.status}"`);
  if (second.green !== "85/85" || second.accepted !== "6" || second.acceptedEvents !== 6) problems.push(`second press changed the grid: ${JSON.stringify(second)}`);
  if (!/^Replayed: 0 accepted, 0 refused$/.test(second.status)) problems.push(`second status is "${second.status}"`);
  for (const p of problems) console.log(`  FAIL ${p}`);

  const logDir = join(root, "docs/runs/2026-12-16/replay-heal");
  mkdirSync(logDir, { recursive: true });
  writeFileSync(join(logDir, "run.json"), JSON.stringify({
    what: "The Replay heal button on the grid page: the accepted patches for justinperea.com submitted through the engine's gate from the browser, no CLI and no Claude session (round 45, piece d)",
    at: new Date().toISOString(),
    before,
    after,
    secondPress: second,
    replayMs: elapsedMs,
    note: "Every patch goes through submit_patch: the same G1-G5 gate, anti-cheat rules, Vite build, fidelity diff and tile recheck a fixer's patch takes.",
  }, null, 2) + "\n");

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  const engineUntil = Date.now() + 5000;
  while (Date.now() < engineUntil) {
    try { const r = await fetch(`${engineUrl}/health`); if (!r.ok) break; } catch { break; }
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 300));
  try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); console.log("  restored " + RESTORE.join(", ")); } catch { console.log("  note: could not restore " + RESTORE.join(", ")); }
  const ok = problems.length === 0;
  console.log(ok ? "\n  PASS: Replay heal takes the six accepted patches through the gate; the grid turns 85 of 85 green, and a second press is a no-op." : "\n  FAIL: the Replay heal button did not behave as expected.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
