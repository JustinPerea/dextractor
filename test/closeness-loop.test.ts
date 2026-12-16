// Closeness loop helpers: pixel tolerance on measured values and applying a
// proposed token change (with the token contract checked).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applyTokenChange, checkMeasuredTolerance, editableTokens, noJsonRefusal } from "../generator/closeness-loop.ts";
import { flattenTokens, validateTokens, EXT } from "../generator/contract/tokens.ts";

const example = JSON.parse(readFileSync(fileURLToPath(new URL("../spec/examples/tokens.example.json", import.meta.url)), "utf8"));
const clone = () => structuredClone(example);
const tokenAt = (doc: any, path: string) => { const t = flattenTokens(doc).get(path) as any; assert.ok(t, `missing ${path}`); return t; };

test("the example tokens pass the tolerance check against themselves", () => {
  const r = checkMeasuredTolerance(example, clone());
  assert.equal(r.ok, true, JSON.stringify(r.violations));
});

test("measured colours may move within deltaE 2 and no further; derived colours are free", () => {
  const doc = clone();
  const t = tokenAt(doc, "ref.color.neutral.900");
  const hex = t.$value.hex as string;
  const rgb = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  const near = `#${rgb.map((v) => Math.min(255, v + 1).toString(16).padStart(2, "0")).join("")}`;
  const c1 = applyTokenChange(doc, { path: "ref.color.neutral.900", value: near });
  assert.equal(c1.ok, true);
  if (c1.ok) assert.equal(checkMeasuredTolerance(doc, c1.tokens).ok, true, "a 1/255 step is inside deltaE 2");
  const c2 = applyTokenChange(doc, { path: "ref.color.neutral.900", value: "#ff0000" });
  assert.equal(c2.ok, true);
  if (c2.ok) {
    const r = checkMeasuredTolerance(doc, c2.tokens);
    assert.equal(r.ok, false);
    assert.ok(r.violations.some((v) => v.path === "ref.color.neutral.900" && /colour moved deltaE/.test(v.why)));
  }
  // a derived token has no pixel anchor
  const derivedPath = [...flattenTokens(doc).entries()].find(([, x]: any) => x.$type === "color" && x.$extensions[EXT].reason_kind === "derived" && typeof x.$value === "object");
  assert.ok(derivedPath, "example has a derived colour token");
  const c3 = applyTokenChange(doc, { path: derivedPath![0], value: "#123456" });
  assert.equal(c3.ok, true);
  if (c3.ok) assert.equal(checkMeasuredTolerance(doc, c3.tokens).ok, true, "derived tokens are free to change");
});

test("measured dimensions may move 1 px and no further", () => {
  const doc = clone();
  const ok = applyTokenChange(doc, { path: "ref.font.size.md", value: 17 });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(checkMeasuredTolerance(doc, ok.tokens).ok, true);
  const far = applyTokenChange(doc, { path: "ref.font.size.md", value: 20 });
  assert.equal(far.ok, true);
  if (far.ok) {
    const r = checkMeasuredTolerance(doc, far.tokens);
    assert.equal(r.ok, false);
    assert.ok(r.violations.some((v) => v.path === "ref.font.size.md" && /dimension moved 16px -> 20px/.test(v.why)));
  }
});

test("aliases cannot be changed, unknown paths and bad values are refused", () => {
  const doc = clone();
  const alias = applyTokenChange(doc, { path: "semantic.light.fg.primary", value: "#000000" });
  assert.equal(alias.ok, false);
  if (!alias.ok) assert.match(alias.why, /alias/);
  const unknown = applyTokenChange(doc, { path: "ref.color.nope.1", value: "#000000" });
  assert.equal(unknown.ok, false);
  const bad = applyTokenChange(doc, { path: "ref.color.neutral.900", value: "blue" });
  assert.equal(bad.ok, false);
  const negative = applyTokenChange(doc, { path: "ref.radius.md", value: -4 });
  assert.equal(negative.ok, false);
  // a changed alias value in a candidate doc is a tolerance violation
  const cand = clone();
  tokenAt(cand, "semantic.light.fg.primary").$value = "{ref.color.neutral.500}";
  const r = checkMeasuredTolerance(doc, cand);
  assert.equal(r.ok, false);
  assert.ok(r.violations.some((v) => /alias changed/.test(v.why)));
  // every accepted change leaves a valid token document
  const ok = applyTokenChange(doc, { path: "ref.radius.md", value: 9 });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(validateTokens(ok.tokens).valid, true);
});

test("editable tokens list direct values with their provenance and exclude aliases", () => {
  const list = editableTokens(example);
  const paths = list.map((t) => t.path);
  assert.ok(paths.includes("ref.color.neutral.900"));
  assert.ok(paths.includes("ref.radius.md"));
  assert.ok(!paths.includes("semantic.light.fg.primary"), "aliases are not editable");
  const measured = list.find((t) => t.path === "ref.color.neutral.900")!;
  assert.equal(measured.reason, "measured");
  assert.match(measured.tolerance, /deltaE <= 2/);
});

test("a reply with no JSON after the retry is a refusal naming the served model", () => {
  const r = noJsonRefusal("glm-5p3", "reply had no JSON object (stop max_tokens, content thinking(52960))");
  assert.equal(r.path, "(reply)");
  assert.equal(r.served, "glm-5p3");
  assert.match(r.why, /no JSON object in the reply from glm-5p3 after a retry/);
  assert.match(r.why, /max_tokens/);
  assert.equal(noJsonRefusal("", "empty").served, "unknown model");
});
