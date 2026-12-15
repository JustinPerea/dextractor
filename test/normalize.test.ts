// Normalizer (piece 4): a synthetic signal must produce a valid tokens.json
// with provenance on every token, all base contrast pairs passing in both
// modes, and one tokens.css property per token.

import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, type Signal } from "../generator/normalize.ts";
import { tokensToCss } from "../generator/tokens-css.ts";
import { basePairs, flattenTokens, validateTokens, MODES, SEMANTIC_ROLES, REQUIRED_REF_TOKENS, EXT } from "../generator/contract/tokens.ts";

const signal: Signal = {
  sourceId: "synthetic",
  sourceLabel: "Synthetic",
  url: "https://example.test/",
  result: {
    colors: {
      palette: [
        { normalized: "#ffffff", count: 40, confidence: "high" },
        { normalized: "#f7f7f8", count: 30, confidence: "high" },
        { normalized: "#eeeef0", count: 20, confidence: "high" },
        { normalized: "#dcdce0", count: 15, confidence: "high" },
        { normalized: "#8a8a94", count: 10, confidence: "high" },
        { normalized: "#111114", count: 25, confidence: "high" },
        { normalized: "#2457d6", count: 12, confidence: "high" },
      ],
      semantic: { primary: "#2457d6" },
    },
    typography: {
      styles: [
        { family: "Inter", size: "16px", weight: 400, lineHeight: "24px", count: 30, context: "body" },
        { family: "Inter", size: "14px", weight: 500, lineHeight: "20px", count: 20, context: "button" },
        { family: "Inter", size: "24px", weight: 600, lineHeight: "30px", count: 8, context: "heading-1" },
      ],
    },
    spacing: { scaleType: "base-4", commonValues: [{ px: 4 }, { px: 8 }, { px: 12 }, { px: 16 }, { px: 24 }, { px: 32 }] },
    borderRadius: { values: [{ value: "4px", count: 4 }, { value: "8px", count: 6 }, { value: "12px", count: 3 }] },
    borders: { widths: [{ value: "1px", count: 10 }] },
    shadows: [{ shadow: "0px 1px 2px 0px rgba(17,17,20,0.08)", count: 4 }],
    components: {
      buttons: [{ box: { height: 36, lineHeight: "20px", minHeight: "36px" }, states: { default: { padding: "8px 16px", borderRadius: "8px" } } }],
      inputs: [{ box: { height: 36, lineHeight: "20px" }, padding: "8px 12px", borderRadius: "4px" }],
      badges: [{ padding: "2px 8px", borderRadius: "9999px", backgroundColor: "#f4c7c3" }],
    },
    meta: { httpStatus: 200, fontsReady: true, contentLength: 5000 },
  },
};

test("normalizer output is a valid tokens.json", () => {
  const { tokens } = normalize(signal);
  const check = validateTokens(tokens);
  assert.equal(check.valid, true, JSON.stringify([...check.schemaErrors, ...check.issues], null, 2));
});

test("every base semantic contrast pair passes in both modes", () => {
  const { tokens } = normalize(signal);
  const failing = basePairs(tokens).filter((p) => !p.pass);
  assert.deepEqual(failing, [], `failing pairs: ${JSON.stringify(failing)}`);
});

test("every semantic role and required ref token is present", () => {
  const { tokens } = normalize(signal);
  const flat = flattenTokens(tokens);
  for (const mode of MODES) for (const role of SEMANTIC_ROLES) assert.ok(flat.has(`semantic.${mode}.${role}`), `missing ${mode} ${role}`);
  for (const ref of REQUIRED_REF_TOKENS) assert.ok(flat.has(ref), `missing ${ref}`);
});

test("every token carries provenance and a reason_kind", () => {
  const { tokens } = normalize(signal);
  for (const [path, token] of flattenTokens(tokens)) {
    const ext = token.$extensions[EXT];
    assert.ok(ext, `${path} has no extension`);
    assert.ok(ext.provenance.length >= 1, `${path} has no provenance`);
    assert.ok(["measured", "derived", "inferred", "default"].includes(ext.reason_kind), `${path} bad reason_kind`);
  }
});

test("tokens.css emits one custom property per token", () => {
  const { tokens } = normalize(signal);
  const count = flattenTokens(tokens).size;
  const css = tokensToCss(tokens);
  // Light and dark roles share a name but are emitted under two selectors, so
  // every token still produces exactly one declaration line.
  const decls = (css.match(/^\s+--[A-Za-z0-9-]+:/gm) ?? []).length;
  assert.equal(decls, count);
});

test("the normalizer is deterministic", () => {
  const a = normalize(signal).tokens;
  const b = normalize(signal).tokens;
  assert.deepEqual(a, b);
});

test("a mono-dominant site keeps a real sans family and does not split fallbacks", () => {
  const monoSignal: Signal = {
    ...signal,
    result: {
      ...signal.result,
      typography: {
        styles: [
          { family: "Satoshi", size: "16px", weight: 400, lineHeight: "24px", count: 7 },
          // dembrandt can return fallbacks as a comma string; a bare string must not become letters.
          { family: "ui-monospace", size: "13px", weight: 400, lineHeight: "20px", count: 18, fallbacks: "SFMono-Regular, Menlo, Monaco, Consolas" },
        ],
      },
    },
  };
  const flat = flattenTokens(normalize(monoSignal).tokens);
  const sans = flat.get("ref.font.family.sans")!.$value as string[];
  assert.equal(sans[0], "Satoshi");
  assert.ok(!/mono/i.test(sans.join(",")), `sans is monospace: ${sans.join(",")}`);
  for (const f of sans) assert.ok(f.length > 1, `single-letter family fragment: ${f}`);
  const mono = flat.get("ref.font.family.mono")!.$value as string[];
  assert.ok(/mono/i.test(mono[0]), `mono family not detected: ${mono.join(",")}`);
  // A stack that ends in no generic family falls back to the browser serif.
  const generic = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif", "ui-monospace"]);
  assert.ok(generic.has(sans[sans.length - 1].toLowerCase()), `sans stack has no generic tail: ${sans.join(",")}`);
  assert.ok(generic.has(mono[mono.length - 1].toLowerCase()), `mono stack has no generic tail: ${mono.join(",")}`);
});

test("a single pill radius does not promote into the small/medium steps", () => {
  const pillSignal: Signal = { ...signal, result: { ...signal.result, borderRadius: { values: [{ value: "9999px", count: 1 }] } } };
  const flat = flattenTokens(normalize(pillSignal).tokens);
  const px = (p: string) => (flat.get(p)!.$value as { value: number }).value;
  assert.equal(px("ref.radius.sm"), 4);
  assert.equal(px("ref.radius.md"), 8);
  assert.equal(px("ref.radius.pill"), 9999);
});

test("the default shadow keeps blur and offset in the right order", () => {
  const noShadow: Signal = { ...signal, result: { ...signal.result, shadows: [] } };
  const flat = flattenTokens(normalize(noShadow).tokens);
  const sm = flat.get("ref.shadow.sm")!.$value as { offsetY: { value: number }; blur: { value: number } };
  assert.equal(sm.offsetY.value, 1);
  assert.equal(sm.blur.value, 2);
});

test("a generated accent is not labelled measured", () => {
  const neutralOnly: Signal = {
    ...signal,
    result: { ...signal.result, colors: { palette: [{ normalized: "#7a7a7a", count: 9, confidence: "high" }] } },
  };
  const flat = flattenTokens(normalize(neutralOnly).tokens);
  const kind = (flat.get("ref.color.accent.600")!.$extensions[EXT] as { reason_kind: string }).reason_kind;
  assert.equal(kind, "derived");
});
