// Manifests (piece 5): all ten must-work components validate against the
// contract's example tokens, which carry the same token paths every extraction
// emits (ref scales, semantic roles, and the component tokens).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MANIFESTS, COMPONENT_NAMES } from "../generator/manifests.ts";
import { validateManifest } from "../generator/contract/manifest.ts";

const tokens = JSON.parse(readFileSync(fileURLToPath(new URL("../spec/examples/tokens.example.json", import.meta.url)), "utf8"));

test("ten components are defined", () => {
  assert.equal(COMPONENT_NAMES.length, 10);
  for (const name of ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"]) {
    assert.ok(MANIFESTS[name], `missing ${name}`);
  }
});

for (const name of COMPONENT_NAMES) {
  test(`${name} manifest is valid against the example tokens`, () => {
    const v = validateManifest(MANIFESTS[name], tokens);
    assert.equal(v.valid, true, JSON.stringify([...v.schemaErrors, ...v.issues.map((i) => `${i.path}: ${i.rule} ${i.message}`)], null, 2));
  });
}
