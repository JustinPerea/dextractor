// The judge path, as a check: clone the committed tree into a scratch folder,
// install from the lockfile, and run what a judge runs. Prints a pass/fail table
// and exits non-zero if any step fails.
//
//   npm run check:judge [--keep] [--remote]
//
// --remote clones the public repository instead of the local tree, so the check
// tests what a judge actually fetches.
//
// This is the rule "the fresh-clone judge path must pass after every piece" as a
// script instead of a habit. It needs network for npm ci and a Chromium build for
// Playwright, exactly like a judge does.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const keep = process.argv.includes("--keep");
const remote = process.argv.includes("--remote");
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
  const note = ok ? "" : out.trim().split("\n").slice(-3).join(" / ").slice(0, 220);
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
    run("check:motion", "npm", ["run", "check:motion"]);
    run("extract:tokens", "npx", ["--no-install", "tsx", "scripts/extract-tokens.ts", "spec/fixtures/tokens-source/design-tokens.json", "token-source"]);
    run("npm test", "npm", ["test"]);
  }
} finally {
  const failed = rows.filter((r) => !r.ok);
  console.log("");
  console.log(`judge path: ${rows.length - failed.length} of ${rows.length} steps passed`);
  if (keep) console.log(`kept: ${scratch}`);
  else rmSync(scratch, { recursive: true, force: true });
  if (failed.length) {
    console.error(`failed: ${failed.map((r) => r.step).join(", ")}`);
    process.exit(1);
  }
}
