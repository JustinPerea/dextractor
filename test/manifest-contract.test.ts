import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateManifest } from "../generator/contract/manifest.ts";

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const tokens = load("../spec/examples/tokens.example.json");
const button = () => load("../spec/examples/button.component.json");

test("the hand-written Button manifest passes the schema and every cross-field rule against the example tokens", () => {
  const r = validateManifest(button(), tokens);
  assert.deepEqual(r.schemaErrors, []);
  assert.deepEqual(r.issues, []);
});

test("green: a well-formed heal reason appended by the gate is accepted", () => {
  const m = button();
  m.reasons.push({
    kind: "heal",
    patchId: "p_0001",
    acceptedAt: "2026-12-16T10:00:00Z",
    hunks: [{ old: "height: var(--component-button-height-md);", new: "min-height: var(--component-button-height-md);", reason: "A fixed height clips the wrapped label at 200%." }],
    tilesFixed: ["button@zoom200"],
    rules: ["H2"],
    fixerReason: "Let the label wrap and the button grow.",
    sourceId: "src_example_a",
    swapIndex: 0,
  });
  assert.equal(validateManifest(m, tokens).valid, true);
});

type Mutation = { name: string; mutate: (m: any) => void; expect: "schema" | string };
const mutations: Mutation[] = [
  { name: "unknown quantum kind", expect: "schema", mutate: (m) => (m.quanta[0].kind = "glow") },
  { name: "unknown state", expect: "schema", mutate: (m) => m.states.push("dancing") },
  { name: "text slot with an empty limit", expect: "schema", mutate: (m) => (m.slots[0].limit = {}) },
  { name: "truncate without a way to read the full text", expect: "schema", mutate: (m) => (m.slots[0].truncate = true) },
  { name: "slots_by other than product", expect: "schema", mutate: (m) => (m.slots[0].slots_by = "designer") },
  { name: "function base that names no library", expect: "schema", mutate: (m) => (m.function.base = "some select") },
  { name: "healer-writable function file renamed", expect: "schema", mutate: (m) => (m.files.look = "styles.css") },
  { name: "heal reason without sourceId", expect: "schema", mutate: (m) => m.reasons.push({ kind: "heal", patchId: "p", acceptedAt: "2026-12-16T10:00:00Z", hunks: [{ old: "a", new: "b", reason: "why" }], tilesFixed: ["button@rest"], rules: ["H2"], fixerReason: "x", swapIndex: 0 }) },
  { name: "text slot limited only by minLength", expect: "slot-limit", mutate: (m) => (m.slots[0].limit = { minLength: 1 }) },
  { name: "quantum on a part that does not exist", expect: "quantum-part", mutate: (m) => (m.quanta[2].part = "badge") },
  { name: "binding to an unknown quantum", expect: "binding-quantum", mutate: (m) => (m.bindings[0].quantum = "halo") },
  { name: "font-size bound on a fill quantum", expect: "binding-property", mutate: (m) => (m.bindings[0].property = "font-size") },
  { name: "binding to a token that does not exist", expect: "binding-token", mutate: (m) => (m.bindings[0].tokens = ["semantic.accent.tertiary"]) },
  { name: "color property bound to a dimension token", expect: "binding-token-type", mutate: (m) => (m.bindings[0].tokens = ["ref.space.4"]) },
  { name: "binding for a state the component lacks", expect: "when-state", mutate: (m) => (m.bindings[0].when = { state: "selected" }) },
  { name: "binding for a variant value that does not exist", expect: "when-variant", mutate: (m) => (m.bindings[0].when = { tone: "tertiary" }) },
  { name: "state-layer with one token", expect: "binding-combine", mutate: (m) => (m.bindings[0].combine = "state-layer") },
  { name: "quantum with no binding", expect: "quantum-bound", mutate: (m) => (m.bindings = m.bindings.filter((b: any) => b.quantum !== "shadow")) },
  { name: "showcase label longer than its slot allows", expect: "showcase-slot", mutate: (m) => (m.showcase.instances[0].slots.label = "Save all of these changes now") },
  { name: "showcase missing a state", expect: "showcase-coverage", mutate: (m) => (m.showcase.instances = m.showcase.instances.filter((i: any) => i.state !== "loading")) },
  { name: "showcase missing a variant value", expect: "showcase-coverage", mutate: (m) => (m.showcase.instances = m.showcase.instances.filter((i: any) => i.variant.tone !== "ghost")) },
  { name: "composite that contains nothing", expect: "composite-contains", mutate: (m) => (m.tier = "composite") },
];

for (const mu of mutations) {
  test(`red: ${mu.name} is rejected (${mu.expect})`, () => {
    const m = button();
    mu.mutate(m);
    const r = validateManifest(m, tokens);
    assert.equal(r.valid, false);
    if (mu.expect === "schema") assert.ok(r.schemaErrors.length > 0, "expected a schema error");
    else assert.ok(r.issues.some((i) => i.rule === mu.expect), `expected ${mu.expect}, got ${JSON.stringify(r.issues)}`);
  });
}
