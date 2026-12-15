import { test } from "node:test";
import assert from "node:assert/strict";
import { TOOL_NAMES, enginePort, DEFAULT_ENGINE_PORT } from "../shared/protocol.ts";

test("the adapter contract lists hello plus the plan's eight MCP tools", () => {
  assert.equal(TOOL_NAMES.length, 9);
  assert.ok(TOOL_NAMES.includes("hello"));
  assert.ok(TOOL_NAMES.includes("submit_patch"));
});

test("engine port defaults and rejects junk", () => {
  delete process.env.DEXTRACTOR_ENGINE_PORT;
  assert.equal(enginePort(), DEFAULT_ENGINE_PORT);
  process.env.DEXTRACTOR_ENGINE_PORT = "nope";
  assert.throws(() => enginePort());
  delete process.env.DEXTRACTOR_ENGINE_PORT;
});
