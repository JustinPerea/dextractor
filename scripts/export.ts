// Export (plan 3.9): write the system a team takes away, from the active
// library and its source's tokens.
//
//   tsx scripts/export.ts [--out export]
//
// export/<slug>/tokens.json, DESIGN.md, tokens.css, lint-policy.json and
// components/<Name>/{component.json, look.module.css, function.tsx}.

import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outIdx = process.argv.indexOf("--out");
const outRoot = join(root, outIdx >= 0 ? process.argv[outIdx + 1] : "export");
const meta = JSON.parse(readFileSync(join(root, "app/src/generated/meta.json"), "utf8"));
const slug: string = meta.slug;
const src = join(root, "extractions", slug);
const dir = join(outRoot, slug);
rmSync(dir, { recursive: true, force: true });
mkdirSync(join(dir, "components"), { recursive: true });

cpSync(join(src, "tokens.json"), join(dir, "tokens.json"));
cpSync(join(src, "DESIGN.md"), join(dir, "DESIGN.md"));
cpSync(join(root, "app/src/generated/tokens.css"), join(dir, "tokens.css"));
const lib = join(root, "app/src/generated/library");
for (const name of readdirSync(lib)) {
  cpSync(join(lib, name), join(dir, "components", name), { recursive: true });
}

// lint-policy.json (plan 3.10): the rules a team ships, read from the spec.
const scoring = JSON.parse(readFileSync(join(root, "spec/scoring.json"), "utf8"));
const policy = {
  source: slug,
  rules: scoring.rules.map((r: { id: string; name: string; kind: string; threshold: unknown; source: string }) => ({ id: r.id, name: r.name, kind: r.kind, threshold: r.threshold, source: r.source })),
  tokenKinds: { T1: ["padding", "gap", "border-radius", "font-size", "font-family", "font-weight", "line-height", "duration"], T2: ["color", "length", "duration"] },
  truncateAllowed: [],
};
writeFileSync(join(dir, "lint-policy.json"), JSON.stringify(policy, null, 2) + "\n");

// A listing for the export view.
const list: { path: string; bytes: number }[] = [];
const walk = (d: string) => {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p);
    else list.push({ path: relative(outRoot, p), bytes: statSync(p).size });
  }
};
walk(dir);
list.sort((a, b) => a.path.localeCompare(b.path));
mkdirSync(join(root, "app/public/takes"), { recursive: true });
writeFileSync(join(root, "app/public/takes/export-tree.json"), JSON.stringify({ slug, root: relative(root, dir), files: list }, null, 2));
console.log(`exported ${list.length} files to ${relative(root, dir)}`);
