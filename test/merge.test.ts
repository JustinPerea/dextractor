// Merge route: the strongest evidence wins, ties keep the earlier source, and
// every token records which source it came from.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeTokenDocs } from "../generator/merge.ts";

const EXT = "com.justinperea.dextractor";
const token = (hex: string, source: string, confidence: number) => ({
  $type: "color",
  $value: { colorSpace: "oklch", components: [0.6, 0.1, 30], hex },
  $description: `from ${source}`,
  $extensions: { [EXT]: { provenance: [{ source, confidence }], reason_kind: "measured" } },
});

test("the higher confidence wins and the loser is recorded", () => {
  const a = { ref: { color: { accent: { $type: "color", "600": token("#111111", "a", 0.4) } } } };
  const b = { ref: { color: { accent: { $type: "color", "600": token("#222222", "b", 0.9) } } } };
  const r = mergeTokenDocs([{ id: "a", doc: a }, { id: "b", doc: b }]);
  const t = (r.tokens as any).ref.color.accent["600"];
  assert.equal(t.$value.hex, "#222222");
  assert.equal(t.$extensions[EXT].chosen_source, "b");
  assert.deepEqual(t.$extensions[EXT].merged_from, ["a", "b"]);
});

test("a tie keeps the earlier source", () => {
  const a = { ref: { color: { accent: { $type: "color", "600": token("#111111", "a", 0.5) } } } };
  const b = { ref: { color: { accent: { $type: "color", "600": token("#222222", "b", 0.5) } } } };
  const r = mergeTokenDocs([{ id: "a", doc: a }, { id: "b", doc: b }]);
  assert.equal((r.tokens as any).ref.color.accent["600"].$value.hex, "#111111");
});

test("a token only one source has still lands", () => {
  const a = { ref: { color: { accent: { $type: "color", "600": token("#111111", "a", 0.4) } } } };
  const b = { ref: { color: { accent: { $type: "color", "600": token("#222222", "b", 0.5) } }, shadow: { sm: token("#333333", "b", 0.7) } } };
  const r = mergeTokenDocs([{ id: "a", doc: a }, { id: "b", doc: b }]);
  assert.ok((r.tokens as any).ref.shadow.sm, "the b-only token should be present");
  assert.equal(r.chosen.length, 2);
});
