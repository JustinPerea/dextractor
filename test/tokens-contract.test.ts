import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateTokensObject } from "dembrandt/dtcg";
import { validateTokens, basePairs, EXT } from "../generator/contract/tokens.ts";

const example = () => JSON.parse(readFileSync(new URL("../spec/examples/tokens.example.json", import.meta.url), "utf8"));

test("the hand-written example passes the schema and every cross-token rule", () => {
  const r = validateTokens(example());
  assert.deepEqual(r.schemaErrors, []);
  assert.deepEqual(r.issues, []);
  assert.equal(r.valid, true);
});

test("the example is valid DTCG 2025.10 by an independent validator (dembrandt/dtcg)", () => {
  const doc = example();
  delete doc.$schema;
  const r = validateTokensObject(doc) as { valid: boolean; errors: unknown[] };
  assert.deepEqual(r.errors, []);
  assert.equal(r.valid, true);
});

test("every base semantic pair in the example meets WCAG 2.2 in both modes", () => {
  const pairs = basePairs(example());
  assert.ok(pairs.length >= 30, `expected the full pair set, got ${pairs.length}`);
  const failing = pairs.filter((p) => !p.pass).map((p) => `${p.mode} ${p.role} on ${p.on}: ${p.ratio.toFixed(2)}`);
  assert.deepEqual(failing, []);
});

// Red examples: each mutation breaks exactly one rule and must be rejected.
type Mutation = { name: string; mutate: (d: any) => void; expect: "schema" | string };
const mutations: Mutation[] = [
  { name: "dimension written as a string", expect: "schema", mutate: (d) => (d.ref.space["4"].$value = "16px") },
  { name: "duration written as a string", expect: "schema", mutate: (d) => (d.ref.motion.duration.fast.$value = "150ms") },
  { name: "dimension with an unknown unit", expect: "schema", mutate: (d) => (d.ref.space["4"].$value = { value: 1, unit: "em" }) },
  { name: "color as a hex string", expect: "schema", mutate: (d) => (d.ref.color.neutral["0"].$value = "#ffffff") },
  { name: "color without a hex fallback", expect: "schema", mutate: (d) => delete d.ref.color.neutral["0"].$value.hex },
  { name: "color in srgb instead of oklch", expect: "schema", mutate: (d) => (d.ref.color.neutral["0"].$value.colorSpace = "srgb") },
  { name: "token without $type", expect: "schema", mutate: (d) => delete d.ref.radius.md.$type },
  { name: "token without $description", expect: "schema", mutate: (d) => delete d.ref.radius.md.$description },
  { name: "token without provenance", expect: "schema", mutate: (d) => (d.ref.radius.md.$extensions[EXT].provenance = []) },
  { name: "confidence above 1", expect: "schema", mutate: (d) => (d.ref.radius.md.$extensions[EXT].provenance[0].confidence = 1.2) },
  { name: "unknown provenance method", expect: "schema", mutate: (d) => (d.ref.radius.md.$extensions[EXT].provenance[0].method = "guess") },
  { name: "name containing a dot", expect: "schema", mutate: (d) => (d.ref.space["1.5"] = d.ref.space["1"]) },
  { name: "unknown top-level tier", expect: "schema", mutate: (d) => (d.extra = {}) },
  { name: "dark mode missing a role", expect: "semantic-roles", mutate: (d) => delete d.semantic.dark.focus.ring },
  { name: "unknown semantic role", expect: "semantic-roles", mutate: (d) => (d.semantic.light.bg.weird = d.semantic.light.bg.canvas) },
  { name: "dangling alias", expect: "alias-resolves", mutate: (d) => (d.component.button.radius.$value = "{ref.radius.xxl}") },
  { name: "alias cycle", expect: "alias-resolves", mutate: (d) => { d.ref.radius.md.$value = "{component.button.radius}"; } },
  { name: "alias to a token of another type", expect: "alias-type", mutate: (d) => (d.component.button.radius.$value = "{ref.font.lineHeight.tight}") },
  { name: "hex disagrees with oklch", expect: "hex-matches-oklch", mutate: (d) => (d.ref.color.neutral["0"].$value.hex = "#000000") },
  { name: "measured with only a default method", expect: "reason-kind", mutate: (d) => (d.ref.radius.pill.$extensions[EXT].reason_kind = "measured") },
  { name: "vision guess presented as measured", expect: "reason-kind", mutate: (d) => d.ref.radius.md.$extensions[EXT].provenance.push({ source: "img", method: "vision-read", evidence: "region", confidence: 0.4 }) },
  { name: "semantic color without use", expect: "semantic-use", mutate: (d) => delete d.semantic.light.fg.primary.$extensions[EXT].use },
  { name: "on names a role that does not exist", expect: "semantic-on", mutate: (d) => (d.semantic.light.fg.primary.$extensions[EXT].on = ["bg.nowhere"]) },
  { name: "missing ref.font.size.sm", expect: "required-ref", mutate: (d) => delete d.ref.font.size.sm },
  { name: "spring missing mass", expect: "springs", mutate: (d) => delete d.ref.motion.spring.quick.mass },
];

for (const m of mutations) {
  test(`red: ${m.name} is rejected (${m.expect})`, () => {
    const doc = example();
    m.mutate(doc);
    const r = validateTokens(doc);
    assert.equal(r.valid, false);
    if (m.expect === "schema") assert.ok(r.schemaErrors.length > 0, "expected a schema error");
    else assert.ok(r.issues.some((i) => i.rule === m.expect), `expected ${m.expect}, got ${JSON.stringify(r.issues)}`);
  });
}
