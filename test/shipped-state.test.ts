// The repository ships justinperea.com's library at pass 1, with no outside
// library mounted. Heal rounds and the adapter run in the working tree; this
// fails if one of them is committed by mistake (rounds 21 and 24 did that once).

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const LIB = join(root, "app/src/generated/library");

test("the shipped library is justinperea.com at pass 1", () => {
  const meta = JSON.parse(readFileSync(join(root, "app/src/generated/meta.json"), "utf8"));
  assert.equal(meta.slug, "justinperea");
  const feed = JSON.parse(readFileSync(join(root, "app/public/grid-data.json"), "utf8"));
  assert.equal(feed.source, "justinperea");
  assert.equal(feed.summary.total, 97);
  assert.equal(feed.summary.failing, 20, "the shipped feed is pass 1, not a healed state");
  assert.equal(feed.summary.accepted, 0, "the shipped feed records no accepted patches");
  assert.equal(feed.summary.acceptedByPolicy, 0, "no shipped tile is accepted by policy.json");
  assert.equal(feed.policy?.entries?.length, 1, "the shipped feed carries the bundled policy entry");
  assert.equal(Object.values(feed.tiles as Record<string, { accepted?: boolean }>).filter((t) => t.accepted).length, 0, "no shipped tile is marked accepted");
  assert.equal(feed.events.length, 0, "the shipped feed carries no patch events (a heal or the gate suite ran in the tree)");
});

test("no outside library is mounted in the shipped library", () => {
  assert.equal(existsSync(join(LIB, ".adapter.json")), false);
  for (const row of readdirSync(LIB)) {
    const fn = join(LIB, row, "function.tsx");
    if (!existsSync(fn)) continue;
    assert.doesNotMatch(readFileSync(fn, "utf8"), /adapters\//, `${row} imports an adapter`);
  }
});
