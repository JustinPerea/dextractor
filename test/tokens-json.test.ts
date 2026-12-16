// Token-file route: a DTCG export measures into the same shape the other routes
// produce, with the brand colour as the accent, type sizes from the font-size
// tokens, and the spacing and corner-radius scales from the dimension tokens
// whose paths name them.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { extractTokenJson } from "../generator/tokens-json.ts";

const fixture = fileURLToPath(new URL("../spec/fixtures/tokens-source/design-tokens.json", import.meta.url));
const v2 = fileURLToPath(new URL("../spec/fixtures/tokens-source/design-tokens-v2.json", import.meta.url));
const regressed = fileURLToPath(new URL("../spec/fixtures/tokens-source/design-tokens-regressed.json", import.meta.url));

test("group-level $type is inherited, so the colours are read", () => {
  const r = extractTokenJson(fixture);
  assert.equal(r.meta.colors, 9);
  assert.ok(r.colors.palette.some((c) => c.normalized === "#5b3df5"));
});

test("the brand colour is taken as the primary when the path says so", () => {
  const r = extractTokenJson(fixture);
  assert.equal(r.colors.semantic?.primary, "#5b3df5");
});

test("type sizes come from the dimension tokens", () => {
  const r = extractTokenJson(fixture);
  const sizes = r.typography.styles.map((s) => parseFloat(s.size)).sort((a, b) => a - b);
  assert.deepEqual(sizes, [12, 14, 16, 24, 40]);
});

test("spacing steps come from the space dimension tokens", () => {
  const r = extractTokenJson(fixture);
  assert.deepEqual(r.spacing.commonValues.map((v) => v.px), [4, 8, 12, 16, 20, 24, 32, 40]);
  assert.equal(r.meta.spaces, 8);
});

test("corner radii come from the radius dimension tokens", () => {
  const r = extractTokenJson(fixture);
  assert.deepEqual(r.borderRadius.values.map((v) => v.value), ["4px", "8px", "12px", "9999px"]);
  assert.equal(r.meta.radii, 4);
});

test("the regressing fixture differs from the base in one type size token only", () => {
  const base = extractTokenJson(fixture);
  const head = extractTokenJson(regressed);
  const sizes = (r: typeof base) => r.typography.styles.map((s) => parseFloat(s.size)).sort((a, b) => a - b);
  assert.deepEqual(sizes(head), sizes(base).map((px) => (px === 16 ? 15 : px)));
  assert.deepEqual(head.colors.palette, base.colors.palette);
  assert.deepEqual(head.spacing.commonValues, base.spacing.commonValues);
  assert.deepEqual(head.borderRadius.values, base.borderRadius.values);
});

test("the passing fixture differs from the base in the brand colour only", () => {
  const base = extractTokenJson(fixture);
  const head = extractTokenJson(v2);
  assert.equal(head.colors.semantic?.primary, "#c9c4ff");
  assert.deepEqual(head.spacing.commonValues, base.spacing.commonValues);
  assert.deepEqual(head.typography.styles, base.typography.styles);
  assert.deepEqual(head.borderRadius.values, base.borderRadius.values);
});

test("the bundled token files parse as JSON", () => {
  for (const f of [fixture, v2, regressed]) JSON.parse(readFileSync(f, "utf8"));
});
