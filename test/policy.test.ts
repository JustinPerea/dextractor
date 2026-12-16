// policy.json: intentional deviations a team accepts. A waiver never hides a
// finding: a tile is accepted only when every finding is covered, it is never
// counted green, and anything uncovered stays red.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emptyPolicy, parsePolicy, validatePolicy, verdictOf, type Policy } from "../shared/policy.ts";

const root = new URL("..", import.meta.url).pathname;
const badgeType = { rule: "T1", component: "Badge", property: "font-size", message: "font-size 11px is off the scale" };
const badgeWeight = { rule: "T1", component: "Badge", property: "font-weight", message: "font-weight 700 is off the scale" };

test("the repository policy.json is valid and accepts Mantine's Badge type", () => {
  const policy = parsePolicy(readFileSync(join(root, "policy.json"), "utf8"));
  assert.equal(policy.version, 1);
  assert.ok(policy.accepted.length >= 1);
  const entry = policy.accepted.find((e) => e.component === "Badge");
  assert.ok(entry, "an accepted entry for Badge");
  assert.ok(entry.rules.includes("T1"));
  assert.ok(entry.reason.length > 20, "the reason is written out");
  assert.equal(verdictOf(policy, [badgeType, badgeWeight]).accepted, true);
});

test("the Badge waiver does not cover other rules or other components", () => {
  const policy = parsePolicy(readFileSync(join(root, "policy.json"), "utf8"));
  // The shipped justinperea Badge fails H4 in dark mode, not T1 type.
  assert.equal(verdictOf(policy, [{ rule: "H4", component: "Badge", property: "color" }]).accepted, false);
  // Another component's T1 type finding is not Badge's.
  assert.equal(verdictOf(policy, [{ rule: "T1", component: "TextField", property: "font-size" }]).accepted, false);
  // A Badge T1 finding on a property the entry does not name is not covered.
  assert.equal(verdictOf(policy, [{ rule: "T1", component: "Badge", property: "padding" }]).accepted, false);
});

test("a tile is accepted only when every finding is covered", () => {
  const policy = parsePolicy(readFileSync(join(root, "policy.json"), "utf8"));
  const partial = verdictOf(policy, [badgeType, { rule: "H4", component: "Badge", property: "color" }]);
  assert.equal(partial.accepted, false);
  assert.equal(partial.uncovered.length, 1);
  assert.equal(partial.uncovered[0].rule, "H4");
});

test("an accepted verdict carries the reason; a clean tile is never accepted", () => {
  const policy: Policy = { version: 1, accepted: [{ component: "Badge", rules: ["T1"], reason: "Badge type is the library's design." }] };
  const v = verdictOf(policy, [badgeType, badgeWeight]);
  assert.equal(v.accepted, true);
  if (v.accepted) assert.match(v.reason, /library's design/);
  // No findings means the tile is green; policy has nothing to accept.
  assert.equal(verdictOf(policy, []).accepted, false);
  assert.equal(verdictOf(emptyPolicy(), [badgeType]).accepted, false);
  assert.equal(verdictOf(null, [badgeType]).accepted, false);
});

test("validatePolicy names what is wrong with a malformed policy", () => {
  assert.deepEqual(validatePolicy({ version: 1, accepted: [] }), []);
  assert.ok(validatePolicy(null).length);
  assert.ok(validatePolicy({ version: 2, accepted: [] }).some((m) => /version/.test(m)));
  assert.ok(validatePolicy({ version: 1 }).some((m) => /accepted must be an array/.test(m)));
  const noReason = validatePolicy({ version: 1, accepted: [{ component: "Badge", rules: ["T1"] }] });
  assert.ok(noReason.some((m) => /reason/.test(m)));
  const emptyRules = validatePolicy({ version: 1, accepted: [{ component: "Badge", rules: [], reason: "x" }] });
  assert.ok(emptyRules.some((m) => /rules/.test(m)));
  assert.throws(() => parsePolicy("{ not json"), /not valid JSON/);
  assert.throws(() => parsePolicy(JSON.stringify({ version: 1, accepted: [{ component: "Badge", rules: ["T1"], reason: "" }] })), /invalid/);
});

test("npm run policy -- check validates policy.json and names the accepted entry", () => {
  const r = spawnSync("npx", ["tsx", "scripts/policy.ts", "check"], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Badge · T1 \(font-size, font-weight\)/);
  assert.match(r.stdout, /0 tiles accepted by policy/);
  assert.match(r.stdout, /PASS: policy\.json is valid/);
});

test("policy check exits 1 on an invalid file and lists accepted tiles from a feed", () => {
  const dir = mkdtempSync(join(tmpdir(), "dex-policy-"));
  const bad = join(dir, "bad.json");
  writeFileSync(bad, JSON.stringify({ version: 1, accepted: [{ component: "Badge", rules: ["T1"] }] }));
  const r1 = spawnSync("npx", ["tsx", "scripts/policy.ts", "check", "--file", bad], { cwd: root, encoding: "utf8" });
  assert.equal(r1.status, 1);
  assert.match(`${r1.stdout}${r1.stderr}`, /reason/);
  const feed = join(dir, "feed.json");
  writeFileSync(feed, JSON.stringify({ source: "mantine", tiles: { "Badge@rest": { score: 2, accepted: true }, "Button@rest": { score: 0 } } }));
  const r2 = spawnSync("npx", ["tsx", "scripts/policy.ts", "check", "--feed", feed], { cwd: root, encoding: "utf8" });
  assert.equal(r2.status, 0, r2.stderr);
  assert.match(r2.stdout, /1 tile\(s\) accepted by policy: Badge@rest/);
});
