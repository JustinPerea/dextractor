// Checks the Replay heal controls on the grid page end to end: start the app
// and the full engine on ports of their own, open the grid page in a browser,
// press Replay heal for our library (97 of 97 green, 7 accepted, 0 refused;
// a second press replays the same six), then pick Mantine and press Replay heal (the
// adapter mounts and its ten patches go through the gate: 80 of 97 green,
// 16 tiles accepted by policy.json, Button@motion red), then press Restore
// (our pass-1 grid is back: 77 of 97 green, 20 red). Restores the tree it touched.
//
//   npm run check:replay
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

  console.log("dextractor check:replay · the Replay heal button on the grid page, through the gate\n");
  let browser = await chromium.launch();
  let page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.log(`  pageerror: ${String(e).slice(0, 160)}`));
  page.on("crash", () => console.log("  page crashed"));
  await page.goto(`${appUrl}/?page=grid`, { waitUntil: "load" });
  await page.waitForSelector('table[aria-label="Tile status"]', { timeout: 30000 });
  // A replay that regenerates the library makes Vite reload the page, which
  // destroys the evaluation context for a moment, and Chromium can disconnect
  // under load; relaunch the browser when that happens and retry the read
  // until the new document answers.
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
      try { lastRead = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('table[aria-label="Tile status"] td')];
    const counters = Object.fromEntries([...document.querySelectorAll("dl div")].map((d) => [d.querySelector("dt")?.textContent ?? "", d.querySelector("dd")?.textContent ?? ""]));
    const events = [...document.querySelectorAll('[aria-label="Gate decisions"] li')].map((li) => li.textContent ?? "");
    const status = document.querySelector('[aria-label="Run a source"] [aria-live="polite"]')?.textContent ?? "";
    const subtitle = document.querySelector("main header p")?.textContent ?? "";
    const policyPanel = document.querySelector('[aria-label="Accepted by policy"]')?.textContent ?? "";
    return { green: counters["Green"] ?? "", accepted: counters["Accepted"] ?? "", policyAccepted: counters["Accepted by policy"] ?? "0", refused: counters["Refused"] ?? "", red: cells.filter((td) => td.getAttribute("data-state") === "failing").length, amber: cells.filter((td) => td.getAttribute("data-state") === "accepted").length, acceptedEvents: events.filter((e) => e.startsWith("Accepted")).length, status, subtitle, policyPanel };
      }); return lastRead; } catch { await page.waitForTimeout(250); }
    }
    return lastRead;
  };
  // Wait until the engine has written its startup feed (the page polls every 700 ms).
  const untilStart = Date.now() + 30000;
  let before = await read();
  while (Date.now() < untilStart && before.green === "") { await page.waitForTimeout(300); before = await read(); }
  console.log(`  before   green ${before.green} · red ${before.red} · accepted events ${before.acceptedEvents}`);
  if (before.red !== 20 || before.acceptedEvents !== 0) {
    console.log(`\n  FAIL: expected the shipped pass-1 grid (20 red, no events), got ${JSON.stringify(before)}`);
    await browser.close();
    try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); } catch {}
    stop(1);
  }

  const t0 = Date.now();
  await clickButton("Replay heal");
  let after = await read();
  const until = Date.now() + 120000;
  while (Date.now() < until && !after.status.startsWith("Replayed:")) { await page.waitForTimeout(300); after = await read(); }
  const elapsedMs = Date.now() - t0;
  // Give the feed poll one more tick so the counters and cells match the last patch.
  await page.waitForTimeout(1200);
  after = await read();
  console.log(`  replay   ${elapsedMs} ms · green ${after.green} · red ${after.red} · accepted ${after.accepted} · refused ${after.refused} · accepted events ${after.acceptedEvents} · "${after.status}"`);
  await page.screenshot({ path: join(root, "docs/runs/2026-12-16/replay-heal/grid.png"), fullPage: true }).catch(() => {});

  // A second press replays from pass 1 again: the same six patches, the same result.
  const t1 = Date.now();
  await clickButton("Replay heal");
  let second = await read();
  const untilStart2 = Date.now() + 15000;
  while (Date.now() < untilStart2) { second = await read(); if (/^Replaying/.test(second.status)) break; await page.waitForTimeout(200); }
  const until2 = Date.now() + 90000;
  while (Date.now() < until2 && !second.status.startsWith("Replayed:")) { await page.waitForTimeout(300); second = await read(); }
  await page.waitForTimeout(1200);
  second = await read();
  console.log(`  again    ${Date.now() - t1} ms · green ${second.green} · accepted ${second.accepted} · accepted events ${second.acceptedEvents} · "${second.status}"`);

  // Phase 2: pick Mantine and replay its heal through the gate (the adapter mounts).
  for (let i = 0; i < 8; i++) {
    await ensurePage();
    try { await page.selectOption('select[aria-label="Library to replay"]', "mantine", { timeout: 10000 }); break; } catch { await page.waitForTimeout(400); }
  }
  const t2 = Date.now();
  await clickButton("Replay heal");
  let mantine = await read();
  const until3 = Date.now() + 120000;
  while (Date.now() < until3 && !mantine.status.startsWith("Replayed Mantine")) { await page.waitForTimeout(300); mantine = await read(); }
  await page.waitForTimeout(1200);
  mantine = await read();
  const mantineMs = Date.now() - t2;
  console.log(`  mantine  ${mantineMs} ms · green ${mantine.green} · failing ${mantine.red} · amber ${mantine.amber} · accepted ${mantine.accepted} · policy accepted ${mantine.policyAccepted} · refused ${mantine.refused} · "${mantine.status}"`);
  await page.screenshot({ path: join(root, "docs/runs/2026-12-16/replay-heal/grid-mantine.png"), fullPage: true }).catch(() => {});

  // Phase 3: Restore puts our own pass-1 rows back.
  const t3 = Date.now();
  await clickButton("Restore");
  let restored = await read();
  const until4 = Date.now() + 60000;
  while (Date.now() < until4 && (restored.green !== "77/97" || /adapter:/.test(restored.subtitle))) { await page.waitForTimeout(300); restored = await read(); }
  await page.waitForTimeout(800);
  restored = await read();
  console.log(`  restore  ${Date.now() - t3} ms · green ${restored.green} · red ${restored.red} · subtitle "${restored.subtitle}"`);

  const problems: string[] = [];
  if (after.green !== "97/97") problems.push(`green is ${after.green}, expected 97/97`);
  if (after.red !== 0) problems.push(`${after.red} red tiles remain`);
  if (after.accepted !== "7") problems.push(`accepted counter is ${after.accepted}, expected 7`);
  if (after.refused !== "0") problems.push(`refused counter is ${after.refused}, expected 0`);
  if (after.acceptedEvents !== 7) problems.push(`${after.acceptedEvents} accepted events, expected 7`);
  if (!/^Replayed: 7 accepted, 0 refused$/.test(after.status)) problems.push(`status is "${after.status}"`);
  if (second.green !== "97/97" || second.accepted !== "7" || second.acceptedEvents !== 7) problems.push(`second press did not replay the same seven patches: ${JSON.stringify(second)}`);
  if (!/^Replayed: 7 accepted, 0 refused$/.test(second.status)) problems.push(`second status is "${second.status}"`);
  if (mantine.green !== "80/97") problems.push(`Mantine green is ${mantine.green}, expected 80/97`);
  if (mantine.red !== 1 || mantine.amber !== 16) problems.push(`Mantine failing/accepted-by-policy is ${mantine.red}/${mantine.amber}, expected 1/16 (16 tiles accepted by policy.json, Button@motion red: its loader span transitions inline in Mantine's JS)`);
  if (mantine.accepted !== "10" || mantine.refused !== "0") problems.push(`Mantine accepted/refused is ${mantine.accepted}/${mantine.refused}, expected 10/0`);
  if (mantine.policyAccepted !== "16") problems.push(`Mantine policy-accepted counter is ${mantine.policyAccepted}, expected 16`);
  if (!/Badge · T1/.test(mantine.policyPanel)) problems.push("the policy panel does not list the Badge entry");
  if (!/adapter: Mantine/.test(mantine.subtitle)) problems.push(`subtitle does not name the adapter: "${mantine.subtitle}"`);
  if (restored.green !== "77/97" || restored.red !== 20) problems.push(`after Restore green/red is ${restored.green}/${restored.red}, expected 77/97 and 20`);
  if (/adapter:/.test(restored.subtitle)) problems.push(`adapter still mounted after Restore: "${restored.subtitle}"`);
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
    mantine: { ...mantine, ms: mantineMs },
    restored: { ...restored, ms: Date.now() - t3 },
    controls: "the Library picker, Replay heal and Restore buttons in the Run bar; every patch still goes through submit_patch (the gate)",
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
  console.log(ok ? "\n  PASS: Replay heal takes our seven accepted patches through the gate (97 of 97 green, a second press replays the same seven), then Mantine's ten through the same gate (80 of 97 green, 16 accepted by policy.json, amber; Button@motion stays red), and Restore puts our pass-1 grid back (77 of 97)." : "\n  FAIL: the Replay heal controls did not behave as expected.");
  stop(ok ? 0 : 1);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : String(err)); stop(1); });
