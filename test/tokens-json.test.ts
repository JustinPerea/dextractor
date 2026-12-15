// Token-file route: a DTCG export measures into the same shape the other routes
// produce, with the brand colour as the accent and the type sizes read from the
// dimension tokens.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { extractTokenJson } from "../generator/tokens-json.ts";

const fixture = fileURLToPath(new URL("../spec/fixtures/tokens-source/design-tokens.json", import.meta.url));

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

test("a token file carries no spacing or radii, and says so", () => {
  const r = extractTokenJson(fixture);
  assert.deepEqual(r.spacing.commonValues, []);
  assert.deepEqual(r.borderRadius.values, []);
});
