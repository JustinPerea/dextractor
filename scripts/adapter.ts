// The adapter, first slice: a team's own look file is scored by the same grid
// and healed through the same gate, and the healed file lands as a pull request
// on the team's repository.
//
//   tsx scripts/adapter.ts score <repoDir> [Component ...]
//   tsx scripts/adapter.ts pr <OWNER/REPO> --branch <name> --title <title> [Component ...]
//
// score copies each <Component>/look.module.css from the local <repoDir> into the
// generated library, scores the 85 tiles and prints that component's failing
// tiles. pr copies the (healed) library file back into a branch of the
// repository and opens a pull request with gh.
//
// It needs a running engine (npm run engine:full) and the app (npm run dev),
// and gh signed in for pr.

import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { storybookRowSource, type StorybookManifest } from "../shared/storybook.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const LIB = join(root, "app/src/generated/library");
const E = process.env.DEX_ENGINE ?? "http://127.0.0.1:4317";

const [cmd, repoDir, ...rest] = process.argv.slice(2);
if (!cmd || !["score", "pr", "mount", "unmount"].includes(cmd)) {
  console.error("usage: tsx scripts/adapter.ts mount <library> [Row ...]\n       tsx scripts/adapter.ts unmount\n       tsx scripts/adapter.ts score <repoDir> [Component ...]\n       tsx scripts/adapter.ts pr <OWNER/REPO> --branch <name> --title <title> [Component ...]");
  process.exit(2);
}

function arg(name: string): string | undefined {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
}
const components = rest.filter((a) => !a.startsWith("--") && a !== arg("--branch") && a !== arg("--title"));

async function tool(name: string, input: Record<string, unknown> = {}) {
  const res = await fetch(`${E}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  const j = await res.json();
  if (!j.ok) throw new Error(`${name}: ${j.error}`);
  return j.result;
}

if (cmd === "mount") {
  // mount <library> [Row ...]: copy each row the library's adapter.json lists
  // (function.tsx and its look.module.css) into the library row it replaces.
  // A row's "../shared" import is rewritten to the adapter's shared module, so
  // the mounted copy and the source use one provider and one bridge.
  const lib = repoDir;
  const dir = join(root, "app/src/adapters", lib);
  const manifestPath = join(dir, "adapter.json");
  if (!existsSync(manifestPath)) throw new Error(`no app/src/adapters/${lib}/adapter.json`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as StorybookManifest & { library: string; version: string; rows: Record<string, string> };
  const rows = rest.length ? rest : Object.keys(manifest.rows);
  for (const row of rows) {
    if (!manifest.rows[row]) throw new Error(`${lib} does not map the ${row} row (adapter.json)`);
    const src = join(dir, row, "function.tsx");
    const css = join(dir, row, "look.module.css");
    if (manifest.storybook) {
      // Generic Storybook adapter: the row's function.tsx is generated from
      // adapter.json's stories entry (no hand-written wrapper per row).
      writeFileSync(join(LIB, row, "function.tsx"), storybookRowSource(row, manifest));
    } else {
      if (!existsSync(src)) throw new Error(`no app/src/adapters/${lib}/${row}/function.tsx`);
      const code = readFileSync(src, "utf8").replace(/from "\.\.\/shared"/g, `from "../../../adapters/${lib}/shared"`);
      writeFileSync(join(LIB, row, "function.tsx"), code);
    }
    if (existsSync(css)) copyFileSync(css, join(LIB, row, "look.module.css"));
  }
  writeFileSync(join(LIB, ".adapter.json"), JSON.stringify({ library: manifest.library, version: manifest.version, rows }, null, 2) + "\n");
  console.log(`adapter: mounted ${manifest.library} ${manifest.version} into ${rows.length} rows: ${rows.join(", ")}`);
} else if (cmd === "unmount") {
  // unmount: regenerate our own rows from the extraction's tokens.json, or
  // restore the committed library when there is no extraction on disk. It
  // works with no engine running; a running engine is asked to reload if it
  // answers on DEX_ENGINE (default 127.0.0.1:4317).
  const metaPath = join(root, "app/src/generated/meta.json");
  const slug = (() => { try { return JSON.parse(readFileSync(metaPath, "utf8")).slug as string; } catch { return "justinperea"; } })();
  if (existsSync(join(root, "extractions", slug, "tokens.json"))) {
    execFileSync("npx", ["tsx", "scripts/generate-library.ts", slug], { cwd: root, stdio: "ignore" });
    console.log(`adapter: library regenerated from extractions/${slug}/tokens.json; our own rows are back`);
  } else {
    execFileSync("git", ["checkout", "--", "app/src/generated"], { cwd: root });
    console.log("adapter: no extraction on disk, so the committed library was restored (git checkout -- app/src/generated); our own rows are back");
  }
  rmSync(join(LIB, ".adapter.json"), { force: true });
  await fetch(`${E}/reload`, { method: "POST" }).catch(() => {});
} else if (cmd === "score") {
  const names = components.length ? components : ["Button"];
  for (const name of names) {
    const from = join(repoDir, name, "look.module.css");
    if (!existsSync(from)) throw new Error(`no ${name}/look.module.css in ${repoDir}`);
    copyFileSync(from, join(LIB, name, "look.module.css"));
    console.log(`adapter: copied ${name}/look.module.css from ${repoDir} into the library`);
  }
  // The engine reads the look files when its pages start; ask it to reload.
  await fetch(`${E}/reload`, { method: "POST" }).catch(() => {});
  const grid = await tool("run_grid") as { tiles: { id: string; score: number; findings: { rule: string; message: string }[] }[] };
  let failing = 0;
  for (const t of grid.tiles) {
    const comp = t.id.split("@")[0];
    if (!names.includes(comp)) continue;
    if (t.score > 0) {
      failing++;
      console.log(`  ${t.id.padEnd(18)} ${t.score} finding(s): ${[...new Set(t.findings.map((f) => f.rule))].join(", ")}`);
    }
  }
  console.log(`adapter: ${failing} of ${grid.tiles.filter((t) => names.includes(t.id.split("@")[0])).length} tiles failing for ${names.join(", ")}`);
} else {
  const branch = arg("--branch") ?? `dextractor/heal-${Date.now()}`;
  const title = arg("--title") ?? "Dextractor heal: patched look files";
  const names = components.length ? components : ["Button"];
  const tmp = mkdtempSync(join(tmpdir(), "dex-adapter-"));
  try {
    execFileSync("gh", ["repo", "clone", repoDir, tmp], { stdio: "inherit" });
    execFileSync("git", ["-C", tmp, "checkout", "-b", branch]);
    for (const name of names) {
      const to = join(tmp, name, "look.module.css");
      copyFileSync(join(LIB, name, "look.module.css"), to);
    }
    execFileSync("git", ["-C", tmp, "add", "-A"]);
    execFileSync("git", ["-C", tmp, "-c", "user.name=Justin Perea", "-c", "user.email=72950107+JustinPerea@users.noreply.github.com", "commit", "-m", title]);
    execFileSync("git", ["-C", tmp, "push", "-u", "origin", branch], { stdio: "inherit" });
    const body = [
      "Healed look files from the Dextractor grid, through the gate (anti-cheat, Vite build, per-instance pixel diff, tile recheck).",
      "",
      ...names.map((n) => `- \`${n}/look.module.css\``),
    ].join("\n");
    const url = execFileSync("gh", ["pr", "create", "--repo", repoDir, "--head", branch, "--base", "main", "--title", title, "--body", body], { encoding: "utf8" }).trim();
    console.log(`adapter: pull request ${url}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
