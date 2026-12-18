// Films the two new takes of the voice cut's beat 08 on the grid page, with no
// model call and no key: the app and the full engine on ports of their own, a
// Playwright recording at 1920x1080 (the way the December 16 takes were made).
//
//   08-mantine  pick Mantine in the Library menu and press Replay heal: the
//               adapter mounts unmodified Mantine and its ten recorded patches
//               go through the real gate (a replay, labelled so in the cut).
//   08-url      type a public URL from the soak list into Source and press Run:
//               extract, generate and score 97 tiles from scratch.
//
// Takes go to footage/raw (gitignored); what the page showed at each step goes to
// docs/runs/2026-12-18/voice-takes.json. Restores the tree it touched.
//
//   tsx scripts/film-voice-takes.ts [mantine|url ...]   (default: both)

import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, rmSync, writeFileSync, readdirSync, renameSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const RAW = join(root, "footage/raw");
const LOG = join(root, "docs/runs/2026-12-18/voice-takes.json");
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const URL_TAKE = "https://www.gov.uk/";
const which = process.argv.slice(2).length ? process.argv.slice(2) : ["mantine", "url"];

const children: ChildProcess[] = [];
const stopAll = () => { for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} } };
const restoreTree = () => {
  try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); } catch {}
  rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true });
};
process.on("SIGINT", () => { stopAll(); restoreTree(); process.exit(130); });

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

// What the page shows: the counters, tile states, the status line and the run steps.
async function read(page: Page): Promise<Record<string, any>> {
  for (let i = 0; i < 60; i++) {
    try {
      return await page.evaluate(() => {
        const cells = [...document.querySelectorAll('table[aria-label="Tile status"] td')];
        const counters = Object.fromEntries([...document.querySelectorAll("dl div")].map((d) => [d.querySelector("dt")?.textContent ?? "", d.querySelector("dd")?.textContent ?? ""]));
        return {
          green: counters["Green"] ?? "", accepted: counters["Accepted"] ?? "", policyAccepted: counters["Accepted by policy"] ?? "0", refused: counters["Refused"] ?? "",
          red: cells.filter((td) => td.getAttribute("data-state") === "failing").length,
          amber: cells.filter((td) => td.getAttribute("data-state") === "accepted").length,
          status: document.querySelector('[aria-label="Run a source"] [aria-live="polite"]')?.textContent ?? "",
          subtitle: document.querySelector("main header p")?.textContent ?? "",
          steps: [...document.querySelectorAll('[aria-label="Run a source"] ol li')].map((li) => li.textContent ?? ""),
          runButton: [...document.querySelectorAll('[aria-label="Run a source"] button')][0]?.textContent ?? "",
        };
      });
    } catch { await page.waitForTimeout(250); }
  }
  return {};
}

async function main() {
  const appPort = freePort();
  const appUrl = `http://127.0.0.1:${appPort}`;
  children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore", detached: true }));
  await waitFor(appUrl, "the app");
  const enginePort = freePort();
  const engineUrl = `http://127.0.0.1:${enginePort}`;
  children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: "ignore", detached: true }));
  await waitFor(`${engineUrl}/health`, "the engine");

  const log: Record<string, any> = existsSync(LOG) ? JSON.parse(readFileSync(LOG, "utf8")) : {};
  log.what = "The two takes filmed on December 18 for beat 08 of the voice cut (scripts/cut-voice.ts): what the grid page showed at each step, read from the page. No model call and no key; the takes are in gitignored footage/raw.";
  log.how = "scripts/film-voice-takes.ts: the app (vite) and the full engine on free ports, a Playwright recording at 1920x1080; the tree is restored afterwards.";
  const browser = await chromium.launch();

  async function take(name: string, body: (page: Page, t: () => number) => Promise<Record<string, any>>) {
    const tmp = join(RAW, `.tmp-${name}`);
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: 1920, height: 1080 } } });
    // The intro panel is dismissed, as a returning visitor would have it.
    await context.addInitScript(() => { try { localStorage.setItem("dex-intro-dismissed", "1"); } catch {} });
    const page = await context.newPage();
    const t0 = Date.now();
    const t = () => +((Date.now() - t0) / 1000).toFixed(2);
    await page.goto(`${appUrl}/?page=grid`, { waitUntil: "load" });
    await page.waitForSelector('table[aria-label="Tile status"]', { timeout: 30000 });
    let before = await read(page);
    const until = Date.now() + 30000;
    while (Date.now() < until && before.green === "") { await page.waitForTimeout(300); before = await read(page); }
    const result = await body(page, t);
    await context.close();
    const webm = readdirSync(tmp).find((f) => f.endsWith(".webm"));
    if (!webm) throw new Error(`no video written for ${name}`);
    renameSync(join(tmp, webm), join(RAW, `${name}.webm`));
    rmSync(tmp, { recursive: true, force: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(RAW, `${name}.webm`), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-crf", "18", join(RAW, `${name}.mp4`)]);
    log[name] = { at: new Date().toISOString(), before, ...result, note: "times are seconds from the start of the recording; the cut's take times are close to them (the recording starts with the page load)" };
    console.log(`take ${name}: ${JSON.stringify(log[name].final ?? result)}`);
  }

  if (which.includes("mantine")) {
    await take("08-mantine", async (page, t) => {
      const marks: Record<string, any> = {};
      await page.waitForTimeout(1500);
      await page.selectOption('select[aria-label="Library to replay"]', "mantine");
      marks.picked = t();
      await page.waitForTimeout(1000);
      await page.getByRole("button", { name: "Replay heal" }).click();
      marks.pressed = t();
      // Note the first moment the mounted, unmodified Mantine grid is all red.
      let r = await read(page);
      const until = Date.now() + 180000;
      while (Date.now() < until && !String(r.status).startsWith("Replayed Mantine")) {
        if (!marks.allRed && r.red === 97) marks.allRed = { t: t(), ...r };
        if (!marks.firstAccepted && Number(r.accepted) > 0) marks.firstAccepted = { t: t(), ...r };
        await page.waitForTimeout(250);
        r = await read(page);
      }
      marks.replayed = t();
      await page.waitForTimeout(1500);
      const final = await read(page);
      await page.waitForTimeout(4000);
      return { marks, final };
    });
    // Unmount the adapter with the page's own Restore button before the next take (not filmed).
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(`${appUrl}/?page=grid`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Restore" }).click({ timeout: 15000 }).catch(() => {});
    let r = await read(page);
    const until = Date.now() + 60000;
    while (Date.now() < until && (r.green !== "77/97" || /adapter:/.test(r.subtitle))) { await page.waitForTimeout(300); r = await read(page); }
    log.restoredBetweenTakes = r;
    await page.close();
  }

  if (which.includes("url")) {
    await take("08-url", async (page, t) => {
      const marks: Record<string, any> = { url: URL_TAKE };
      await page.waitForTimeout(1200);
      const box = page.locator("#source-url");
      await box.click();
      await box.fill("");
      await box.pressSequentially(URL_TAKE, { delay: 60 });
      marks.typed = t();
      await page.waitForTimeout(500);
      await page.getByRole("button", { name: "Run" }).click();
      marks.pressed = t();
      let r = await read(page);
      const startUntil = Date.now() + 10000;
      while (Date.now() < startUntil && r.runButton !== "Running…") { await page.waitForTimeout(150); r = await read(page); }
      marks.running = t();
      const until = Date.now() + 240000;
      // Generating the library makes Vite reload the page, so a read can come back empty; wait for the engine's own "Done in" line.
      while (Date.now() < until && !/^Done in|Stopped|Not read/.test(String(r.status ?? ""))) {
        if (!marks.scoring && /scor/i.test(String(r.status ?? ""))) marks.scoring = { t: t(), status: r.status };
        await page.waitForTimeout(250); r = await read(page);
      }
      marks.done = t();
      await page.waitForTimeout(1500);
      const final = await read(page);
      await page.waitForTimeout(4000);
      return { marks, final };
    });
  }

  await browser.close();
  stopAll();
  await new Promise((r) => setTimeout(r, 800));
  restoreTree();
  mkdirSync(join(root, "docs/runs/2026-12-18"), { recursive: true });
  writeFileSync(LOG, JSON.stringify(log, null, 2) + "\n");
  console.log(`log: ${LOG}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); stopAll(); restoreTree(); process.exit(1); });
