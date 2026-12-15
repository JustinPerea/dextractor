import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { parse } from "yaml";
import { lint } from "@google/design.md/linter";
import { mapTokensToDesignMd, springToMotion } from "../generator/design-md.ts";
import { SEMANTIC_ROLES, roleHex } from "../generator/contract/tokens.ts";

const tokens = () => JSON.parse(readFileSync(new URL("../spec/examples/tokens.example.json", import.meta.url), "utf8"));
const opts = { name: "Example A", sourceLabel: "the example reference" };
const frontMatter = (md: string) => parse(md.split("---\n")[1]);

test("the mapper's output lints with 0 errors through the library API", () => {
  const report = lint(mapTokensToDesignMd(tokens(), opts));
  const errors = report.findings.filter((f: { severity: string }) => f.severity === "error");
  assert.deepEqual(errors, []);
  assert.equal(report.summary.errors, 0);
});

test("the mapper's output lints with 0 errors through `npx @google/design.md lint` (exit 0)", () => {
  const dir = mkdtempSync(join(tmpdir(), "dextractor-designmd-"));
  const file = join(dir, "DESIGN.md");
  writeFileSync(file, mapTokensToDesignMd(tokens(), opts));
  writeFileSync(join(dir, "tokens.json"), "{}");
  const r = spawnSync("npx", ["--no-install", "design.md", "lint", "--format", "json", file], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(JSON.parse(r.stdout).summary.errors, 0);
});

test("DESIGN.md colors carry the same hex as tokens.json for every role in both modes", () => {
  const doc = tokens();
  const fm = frontMatter(mapTokensToDesignMd(doc, opts));
  for (const mode of ["light", "dark"]) {
    for (const role of SEMANTIC_ROLES) assert.equal(fm.colors[mode][role.replaceAll(".", "-")], roleHex(doc, mode, role).toLowerCase(), `${mode} ${role}`);
  }
  assert.equal(fm.colors.primary, roleHex(doc, "light", "accent.primary").toLowerCase());
});

test("dimensions become unit strings and aliases to ref tokens become DESIGN.md references", () => {
  const fm = frontMatter(mapTokensToDesignMd(tokens(), opts));
  assert.equal(fm.spacing["4"], "16px");
  assert.equal(fm.components["button-primary"].rounded, "{rounded.md}");
  assert.equal(fm.components["button-primary"].height, "36px");
  assert.equal(fm.typography["body-md"].fontSize, "16px");
});

test("a source with no motion and no radii gets `omitted` entries and still lints clean", () => {
  const doc = tokens();
  delete doc.ref.motion;
  delete doc.ref.radius;
  delete doc.component.button.radius;
  delete doc.component.input.radius;
  delete doc.component.badge.radius;
  const md = mapTokensToDesignMd(doc, opts);
  const fm = frontMatter(md);
  assert.deepEqual(fm.omitted.map((o: { section: string }) => o.section).sort(), ["motion", "rounded"]);
  assert.equal(lint(md).summary.errors, 0);
});

test("springs map to a settle time and a cubic-bezier that tracks the spring within 0.05", () => {
  const quick = springToMotion({ stiffness: 300, damping: 30, mass: 0.8 });
  const smooth = springToMotion({ stiffness: 180, damping: 28, mass: 1 });
  assert.ok(quick.durationMs > 100 && quick.durationMs < 1500, `quick settles in ${quick.durationMs}ms`);
  assert.ok(smooth.durationMs > quick.durationMs, "the softer spring settles later");
  assert.match(quick.easing, /^cubic-bezier\(/);
  assert.ok(quick.fitError < 0.05 && smooth.fitError < 0.05, `fit errors ${quick.fitError}, ${smooth.fitError}`);
});

test("red: a dangling component reference is a lint error, so the lint check has teeth", () => {
  const md = mapTokensToDesignMd(tokens(), opts).replace("{colors.on-primary}", "{colors.on-nothing}");
  assert.ok(lint(md).summary.errors > 0);
});
