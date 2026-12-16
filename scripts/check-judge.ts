// The judge path, as a check: clone the committed tree into a scratch folder,
// install from the lockfile, and run what a judge runs. Prints a pass/fail table
// and exits non-zero if any step fails.
//
//   npm run check:judge [--core] [--keep] [--remote]
//
// --remote clones the public repository instead of the local tree, so the check
// tests what a judge actually fetches.
//
// --core is the fast judge path (about six minutes): clone, npm ci, vite
// build, demo:extract, replay:nexus, replay:image, check:motion, extract:tokens, npm test,
// policy check, check:storybook, check:replay, check:swap and npm run demo. The full table adds the heal replays for justinperea.com,
// Mantine, Radix Themes, Chakra UI and the Storybook kit, the rc-switch
// walkthrough and the token-regression pairs.
//
// This is the rule "the fresh-clone judge path must pass after every piece" as a
// script instead of a habit. It needs network for npm ci and a Chromium build for
// Playwright, exactly like a judge does.

import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const keep = process.argv.includes("--keep");
const remote = process.argv.includes("--remote");
const core = process.argv.includes("--core");
const SOURCE = remote ? "https://github.com/JustinPerea/dextractor" : `file://${root}`;
const scratch = mkdtempSync(join(tmpdir(), "dex-judge-"));
const repo = join(scratch, "repo");

type Row = { step: string; ok: boolean; ms: number; note: string };
const rows: Row[] = [];

function run(step: string, cmd: string, args: string[], env: NodeJS.ProcessEnv = process.env): void {
  const started = Date.now();
  const res = spawnSync(cmd, args, { cwd: repo, encoding: "utf8", env });
  const ms = Date.now() - started;
  const out = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  const ok = res.status === 0;
  // Name the failing tests when the TAP output has them; the last lines of a
  // node:test run are only the counts.
  const failedTests = out.split("\n").filter((l) => /^not ok /.test(l.trim())).map((l) => l.trim().replace(/^not ok \d+ - /, ""));
  const note = ok ? "" : (failedTests.length ? `failed: ${failedTests.slice(0, 4).join(" / ")}` : out.trim().split("\n").slice(-3).join(" / ")).slice(0, 220);
  rows.push({ step, ok, ms, note });
  console.log(`${ok ? "ok  " : "FAIL"} ${step} (${(ms / 1000).toFixed(1)} s)${note ? `\n     ${note}` : ""}`);
}

try {
  const clone = spawnSync("git", ["clone", "--depth", "1", SOURCE, repo], { encoding: "utf8" });
  rows.push({ step: "clone", ok: clone.status === 0, ms: 0, note: clone.status === 0 ? "" : (clone.stderr ?? "").slice(0, 200) });
  console.log(`${clone.status === 0 ? "ok  " : "FAIL"} clone`);

  if (clone.status === 0) {
    // A judge has no API keys set; unset them so nothing can quietly depend on one.
    const noKeys: NodeJS.ProcessEnv = { ...process.env, ANTHROPIC_API_KEY: "", FIREWORKS_API_KEY: "", OPENAI_API_KEY: "" };
    run("npm ci", "npm", ["ci", "--silent"]);
    run("vite build", "npx", ["--no-install", "vite", "build", "--config", "app/vite.config.ts"]);
    run("demo:extract (no keys)", "npm", ["run", "demo:extract"], noKeys);
    run("replay:nexus (recorded Nexus replies through the gate, no model)", "npm", ["run", "replay:nexus"], noKeys);
    run("replay:image (recorded Nexus replies for the image library through the gate, no model)", "npm", ["run", "replay:image"], noKeys);
    run("check:motion", "npm", ["run", "check:motion"]);
    run("extract:tokens", "npx", ["--no-install", "tsx", "scripts/extract-tokens.ts", "spec/fixtures/tokens-source/design-tokens.json", "token-source"]);
    run("npm test", "npm", ["test"]);
    run("policy check", "npm", ["run", "policy", "--", "check"]);
    if (!core) {
      run("demo:heal (no model)", "npm", ["run", "demo:heal"], noKeys);
      run("demo:mantine (no model)", "npm", ["run", "demo:mantine"], noKeys);
      run("demo:radix (no model)", "npm", ["run", "demo:radix"], noKeys);
      run("demo:chakra (no model)", "npm", ["run", "demo:chakra"], noKeys);
      run("demo:storybook (no model)", "npm", ["run", "demo:storybook"], noKeys);
    }
    run("check:storybook (generic Storybook adapter)", "npm", ["run", "check:storybook"], noKeys);
    run("check:replay (Replay heal button)", "npm", ["run", "check:replay"], noKeys);
    run("check:swap (Swap reference on the grid page)", "npm", ["run", "check:swap"], noKeys);
    if (!core) run("check:walkthrough (rc-switch sample)", "npm", ["run", "check:walkthrough"], noKeys);
    if (!core) run("check:storybook-custom (bring your own stories folder)", "npm", ["run", "check:storybook-custom"], noKeys);

    // The token gate: the bundled passing pair must exit 0, and the bundled
    // regressed pair (body size 16px -> 15px) must exit 1 naming the tiles and
    // the token that moved.
    if (!core) {
      const started = Date.now();
      const pass = spawnSync("npm", ["run", "check:tokens", "--", "--base", "spec/fixtures/tokens-source/design-tokens.json", "--head", "spec/fixtures/tokens-source/design-tokens-v2.json"], { cwd: repo, encoding: "utf8", env: noKeys });
      const reg = spawnSync("npm", ["run", "check:tokens", "--", "--base", "spec/fixtures/tokens-source/design-tokens.json", "--head", "spec/fixtures/tokens-source/design-tokens-regressed.json"], { cwd: repo, encoding: "utf8", env: noKeys });
      const passOut = `${pass.stdout ?? ""}${pass.stderr ?? ""}`;
      const regOut = `${reg.stdout ?? ""}${reg.stderr ?? ""}`;
      const ok = pass.status === 0 && /PASS: no tile regressed/.test(passOut)
        && reg.status === 1 && /FAIL: \d+ tile\(s\) regressed/.test(regOut)
        && /REGRESSION Switch@rest\s+0 → 1/.test(regOut)
        && /--ref-font-size-md: 16px → 15px/.test(regOut);
      const note = ok ? "" : `pass exit ${pass.status}, regressed exit ${reg.status}: ${(pass.status === 0 ? regOut : passOut).trim().split("\n").slice(-3).join(" / ").slice(0, 200)}`;
      rows.push({ step: "check:tokens (pass and regression pairs)", ok, ms: Date.now() - started, note });
      console.log(`${ok ? "ok  " : "FAIL"} check:tokens (pass and regression pairs) (${((Date.now() - started) / 1000).toFixed(1)} s)${note ? `\n     ${note}` : ""}`);
    }

    // The README's quick start, not only the headless path: start the app and the
    // engine the way a judge does, and check both answer.
    const started = Date.now();
    const demo = spawn("npm", ["run", "demo"], { cwd: repo, env: noKeys, stdio: ["ignore", "pipe", "pipe"], detached: true });
    let out = "";
    const collect = (d: Buffer) => { out += d.toString(); };
    demo.stdout?.on("data", collect);
    demo.stderr?.on("data", collect);
    const ok = await new Promise<boolean>((resolve) => {
      const until = Date.now() + 90000;
      const tick = async () => {
        const grid = /grid\s+(http:\/\/127\.0\.0\.1:\d+\/\?page=grid)/.exec(out)?.[1];
        const engine = /engine\s+(http:\/\/127\.0\.0\.1:\d+)/.exec(out)?.[1];
        if (grid && engine) {
          try {
            const page = await fetch(grid);
            const health = await fetch(`${engine}/health`);
            resolve(page.ok && health.ok);
            return;
          } catch {}
        }
        if (Date.now() > until) { resolve(false); return; }
        setTimeout(tick, 300);
      };
      tick();
    });
    try { if (demo.pid) process.kill(-demo.pid, "SIGTERM"); } catch { try { demo.kill("SIGTERM"); } catch {} }
    rows.push({ step: "npm run demo (app and engine)", ok, ms: Date.now() - started, note: ok ? "" : out.trim().split("\n").slice(-3).join(" / ").slice(0, 220) });
    console.log(`${ok ? "ok  " : "FAIL"} npm run demo (app and engine) (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  }
} finally {
  const failed = rows.filter((r) => !r.ok);
  console.log("");
  console.log(`judge path${core ? " (core)" : ""}: ${rows.length - failed.length} of ${rows.length} steps passed`);
  if (keep) console.log(`kept: ${scratch}`);
  else rmSync(scratch, { recursive: true, force: true });
  if (failed.length) {
    console.error(`failed: ${failed.map((r) => r.step).join(", ")}`);
    process.exit(1);
  }
}
