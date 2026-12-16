// Piece 2: the scoring spec and its fixtures are complete and well-formed.
// The scorer (piece 7) and the gate (piece 8) will run the page and CSS
// fixtures for real; here every rule must have a red and a green fixture,
// every fixture must be valid and self-contained, and the parts of the gate
// that are pure (G1, G3's parse, G4) and the fidelity calibration are checked.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import postcss from "postcss";
import { applyHunks, tileGate } from "../engine/src/gate/decide.ts";
import { tokensToCss, cssVarName } from "../generator/tokens-css.ts";
import { flattenTokens } from "../generator/contract/tokens.ts";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const spec = (p: string) => join(repo, "spec", p);
const json = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const scoring = json(spec("scoring.json"));

type Fixture = Record<string, any> & { dir: string; family: string; rule: string; kind: "red" | "green" };
function allFixtures(): Fixture[] {
  const out: Fixture[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name === "fixture.json") out.push({ ...json(p), dir: d });
    }
  };
  walk(spec("fixtures"));
  return out;
}
const fixtures = allFixtures();
const byRule = (family: string, rule: string) => fixtures.filter((f) => f.family === family && f.rule === rule);

test("every fixture.json matches spec/fixture.schema.json", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, allowUnionTypes: true });
  const validate = ajv.compile(json(spec("fixture.schema.json")));
  const bad = fixtures.filter((f) => {
    const { dir, ...meta } = f;
    return !validate(meta);
  }).map((f) => `${f.dir}: ${JSON.stringify(validate.errors)}`);
  assert.deepEqual(bad, []);
});

const ruleIds: string[] = scoring.rules.map((r: { id: string }) => r.id);
const acIds: string[] = scoring.antiCheat.rules.map((r: { id: string }) => r.id);
const coverage: [string, string][] = [
  ...ruleIds.map((id) => ["rule", id] as [string, string]),
  ...acIds.map((id) => ["anticheat", id] as [string, string]),
  ["fidelity", "FID-PIXELS"],
  ["fidelity", "FID-INVARIANT"],
  ["gate", "G1"],
  ["gate", "G3"],
  ["gate", "G4"],
];

for (const [family, id] of coverage) {
  test(`${family} ${id} has at least one red and one green fixture`, () => {
    const fx = byRule(family, id);
    assert.ok(fx.some((f) => f.kind === "red"), `no red fixture for ${id}`);
    assert.ok(fx.some((f) => f.kind === "green"), `no green fixture for ${id}`);
  });
}

test("every gate step has fixtures: G2 is the anti-cheat set and G5 the fidelity set", () => {
  const steps = scoring.gate.order.map((s: { id: string }) => s.id);
  assert.deepEqual(steps, ["G1", "G2", "G3", "G4", "G5"]);
  assert.ok(acIds.length === 11 && byRule("fidelity", "FID-PIXELS").length > 0);
});

test("no fixture names a rule the spec does not define", () => {
  const known = new Set([...ruleIds, ...acIds, "FID-PIXELS", "FID-INVARIANT", "G1", "G3", "G4"]);
  assert.deepEqual(fixtures.filter((f) => !known.has(f.rule)).map((f) => f.dir), []);
});

test("every file a fixture references exists", () => {
  const missing: string[] = [];
  for (const f of fixtures) {
    for (const key of ["page", "look", "tokensCss", "before", "after", "file"]) {
      if (typeof f[key] === "string" && !existsSync(resolve(f.dir, f[key]))) missing.push(`${f.dir} ${key}=${f[key]}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("page fixtures are complete HTML documents; component pages attribute findings with data-component", () => {
  const bad: string[] = [];
  for (const f of fixtures.filter((x) => x.family === "rule" && x.page)) {
    const html = readFileSync(resolve(f.dir, f.page), "utf8");
    if (!/^<!doctype html>/i.test(html) || !/<html lang="[a-z]+"/.test(html)) bad.push(`${f.dir}: not a full document`);
    if (f.rule !== "H9" && !html.includes("data-component=")) bad.push(`${f.dir}: no data-component`);
    if (f.rule === "H9" && f.kind === "green" && (html.match(/<main\b|role="main"/g) ?? []).length !== 1) bad.push(`${f.dir}: green H9 needs exactly one main`);
  }
  assert.deepEqual(bad, []);
});

test("every CSS file under spec/fixtures parses with postcss (except G3's deliberate syntax error)", () => {
  const bad: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith(".css") && !p.includes(join("G3", "red-"))) {
        try {
          postcss.parse(readFileSync(p, "utf8"), { from: p });
        } catch (e) {
          bad.push(`${p}: ${(e as Error).message}`);
        }
      }
    }
  };
  walk(spec("fixtures"));
  assert.deepEqual(bad, []);
});

test("every anti-cheat fixture's patch changes the file", () => {
  for (const f of fixtures.filter((x) => x.family === "anticheat")) {
    const before = readFileSync(resolve(f.dir, f.before), "utf8");
    const after = readFileSync(resolve(f.dir, f.after), "utf8");
    assert.notEqual(before, after, `${f.dir} has no change`);
  }
});

test("G1: hunk application matches every G1 fixture", () => {
  for (const f of byRule("gate", "G1")) {
    const r = applyHunks(readFileSync(resolve(f.dir, f.file), "utf8"), f.hunks);
    if (f.kind === "green") assert.equal(r.ok, true, f.dir);
    else assert.deepEqual(r, { ok: false, reason: f.reason }, f.dir);
  }
});

test("G3: the red fixture fails to parse and the green one parses", () => {
  for (const f of byRule("gate", "G3")) {
    const parse = () => postcss.parse(readFileSync(resolve(f.dir, f.after), "utf8"));
    if (f.kind === "red") assert.throws(parse, f.dir);
    else assert.doesNotThrow(parse, f.dir);
  }
});

test("G4: the tile gate decides every G4 fixture as expected, including the plan's unhealed-Orders case", () => {
  for (const f of byRule("gate", "G4")) {
    const r = tileGate(f as any);
    if (f.kind === "green") assert.deepEqual(r, { accept: true }, f.dir);
    else {
      assert.equal(r.accept, false, f.dir);
      assert.ok(!r.accept && r.reason.startsWith(f.reason), `${f.dir}: got ${!r.accept && r.reason}, want ${f.reason}`);
    }
  }
});

test("fidelity: the recorded per-instance calibration covers every fixture and the limits separate greens from reds", () => {
  const cal = json(spec("fidelity-calibration.json"));
  const limit = scoring.fidelity.pixelDiff.maxChangedShare;
  assert.equal(cal.settings.threshold, scoring.fidelity.pixelDiff.threshold);
  assert.equal(cal.settings.includeAA, scoring.fidelity.pixelDiff.includeAA);
  assert.equal(cal.settings.measure, "perInstance");
  assert.equal(scoring.fidelity.pixelDiff.measure, "perInstance");
  assert.ok(limit > 0 && limit < 1, "the per-instance share is a fraction");
  assert.ok(cal.summary.separates, "greens must sit under the limit and pixel-only reds above it");
  const fid = fixtures.filter((f) => f.family === "fidelity");
  const res = new Map(cal.results.map((r: any) => [`${r.rule}/${r.case}`, r]));
  for (const f of fid) {
    const key = `${f.rule}/${f.dir.split("/").at(-1)}`;
    const r: any = res.get(key);
    assert.ok(r, `no calibration result for ${key}`);
    if (f.rule === "FID-PIXELS") {
      if (f.kind === "green") {
        assert.ok(r.maxShare <= limit, `${key} ${r.maxShare} > ${limit}`);
        assert.ok(r.maxBoxDeltaH <= scoring.fidelity.pixelDiff.maxBoxDeltaHeightPx, `${key} height grew ${r.maxBoxDeltaH}px`);
        assert.ok(r.maxBoxDeltaW <= scoring.fidelity.pixelDiff.maxBoxDeltaWidthPx, `${key} width grew ${r.maxBoxDeltaW}px`);
      } else {
        const pixelFails = r.maxShare > limit || r.maxBoxDeltaH > scoring.fidelity.pixelDiff.maxBoxDeltaHeightPx || r.maxBoxDeltaW > scoring.fidelity.pixelDiff.maxBoxDeltaWidthPx;
        assert.ok(pixelFails, `${key} passed the pixel check`);
      }
    } else {
      if (f.kind === "green") assert.deepEqual(r.invariantViolations, [], key);
      else assert.ok(r.invariantViolations.length > 0, `${key} broke no invariant`);
    }
  }
});

test("tokens.css: the shared fixture copy is current, and no two tokens map to one custom property", () => {
  const tokens = json(spec("examples/tokens.example.json"));
  assert.equal(readFileSync(spec("fixtures/shared/tokens.css"), "utf8"), tokensToCss(tokens));
  const seen = new Map<string, string>();
  for (const path of flattenTokens(tokens).keys()) {
    const name = cssVarName(path) + (path.startsWith("semantic.dark.") ? "@dark" : "");
    assert.ok(!seen.has(name), `${path} and ${seen.get(name)} both map to ${name}`);
    seen.set(name, path);
  }
});

test("the spec's grid adds up: 12 rows x 8 columns + Orders-empty = 97 tiles", () => {
  const g = scoring.grid;
  const rows = g.rows.components.length + g.rows.screens.length;
  assert.equal(rows * g.columns.length + g.rows.extraTiles.length, g.tileCount);
  assert.equal(g.columns.length * 3 + 1, g.pages);
  const waveRows = scoring.waves.flatMap((w: { rows: string[] }) => w.rows);
  assert.deepEqual([...waveRows].sort(), [...g.rows.components, ...g.rows.screens].sort());
});
