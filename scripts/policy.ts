// policy.json check: validate the intentional-deviations file, print each
// accepted entry with its reason, and list the tiles the current grid feed
// shows as accepted by it. Exits 1 when the file is invalid.
//
//   npm run policy -- check [--file policy.json] [--feed app/public/grid-data.json]
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parsePolicy, type Policy } from "../shared/policy.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const cmd = args[0];
const opt = (name: string): string | undefined => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
if (cmd !== "check") {
  console.error("usage: npm run policy -- check [--file policy.json] [--feed app/public/grid-data.json]");
  process.exit(2);
}
const fileLabel = opt("--file") ?? "policy.json";
const file = resolve(opt("--file") ?? join(root, "policy.json"));
if (!existsSync(file)) { console.error(`policy check: no such file: ${file}`); process.exit(2); }
let policy: Policy;
try {
  policy = parsePolicy(readFileSync(file, "utf8"));
} catch (err) {
  console.error(`policy check · ${fileLabel}\n\n  FAIL: ${(err as Error).message}`);
  process.exit(1);
}

console.log(`policy check · ${fileLabel}\n`);
console.log(`  version ${policy.version} · ${policy.accepted.length} accepted entr${policy.accepted.length === 1 ? "y" : "ies"}`);
for (const e of policy.accepted) {
  console.log(`  ${e.component} · ${e.rules.join(", ")}${e.properties?.length ? ` (${e.properties.join(", ")})` : ""} — ${e.reason}${e.decidedBy ? ` (${e.decidedBy}${e.decidedOn ? `, ${e.decidedOn}` : ""})` : ""}`);
}

const feedLabel = opt("--feed") ?? "app/public/grid-data.json";
const feedPath = resolve(opt("--feed") ?? join(root, "app/public/grid-data.json"));
let feedNote = "no grid feed yet (run npm run demo or npm run demo:mantine to see tiles accepted)";
if (existsSync(feedPath)) {
  try {
    const feed = JSON.parse(readFileSync(feedPath, "utf8")) as { source?: string; tiles?: Record<string, { score?: number; accepted?: boolean }> };
    const tiles = Object.entries(feed.tiles ?? {});
    const accepted = tiles.filter(([, t]) => t.accepted).map(([id]) => id);
    const red = tiles.filter(([, t]) => (t.score ?? 0) > 0).length;
    feedNote = `grid feed ${feedLabel} (source ${feed.source ?? "?"}, ${red} red): ${accepted.length ? `${accepted.length} tile(s) accepted by policy: ${accepted.join(", ")}` : "0 tiles accepted by policy"}`;
  } catch (err) {
    feedNote = `grid feed ${feedLabel} could not be read: ${(err as Error).message}`;
  }
}
console.log(`  ${feedNote}`);
console.log("\n  PASS: policy.json is valid.");
