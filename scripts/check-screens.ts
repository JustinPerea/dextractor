// Static checks for the two screens (piece 6): a screen imports only library
// parts and layout primitives; each screen has exactly one <main>; every
// fixture string is within its manifest slot limit.
//
//   tsx scripts/check-screens.ts

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "../app/src/screens/fixtures.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const manifests = JSON.parse(readFileSync(join(root, "app/src/generated/manifests.json"), "utf8"));

const ALLOWED = [
  /^\.\.\/generated\/library\/[A-Z][A-Za-z]+\/function\.tsx$/,
  /^\.\/layout\.tsx$/,
  /^\.\/fixtures\.ts$/,
  /^\.\/screens\.module\.css$/,
  /^react$/,
];

const findings: string[] = [];

for (const screen of ["Orders", "Settings"]) {
  const src = readFileSync(join(root, `app/src/screens/${screen}.tsx`), "utf8");
  const imports = [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
  for (const spec of imports) {
    if (!ALLOWED.some((re) => re.test(spec))) findings.push(`${screen}: imports "${spec}", which is not a library part or layout primitive`);
  }
  const mains = (src.match(/<main[\s>]/g) ?? []).length;
  if (mains !== 1) findings.push(`${screen}: has ${mains} <main> landmarks, expected 1`);
}

for (const [fixtureName, fixture] of Object.entries(FIXTURES)) {
  for (const { component, slot, text } of fixture.texts) {
    const m = manifests[component];
    if (!m) { findings.push(`fixture ${fixtureName}: unknown component ${component}`); continue; }
    const s = m.slots.find((x: { name: string }) => x.name === slot);
    if (!s) { findings.push(`fixture ${fixtureName}: ${component} has no slot ${slot}`); continue; }
    const len = [...text].length;
    if (s.limit.maxLength !== undefined && len > s.limit.maxLength) findings.push(`fixture ${fixtureName}: ${component}.${slot} "${text}" is ${len}, over maxLength ${s.limit.maxLength}`);
    if (s.limit.minLength !== undefined && len < s.limit.minLength) findings.push(`fixture ${fixtureName}: ${component}.${slot} "${text}" is ${len}, under minLength ${s.limit.minLength}`);
    if (s.limit.enum && !s.limit.enum.includes(text)) findings.push(`fixture ${fixtureName}: ${component}.${slot} "${text}" is not in its enum`);
  }
  // Count slots: Tabs.tab (count.max 5) and Table.row (count.max 8).
  const countCheck = (component: string, slot: string, n: number) => {
    const s = manifests[component]?.slots.find((x: { name: string }) => x.name === slot);
    if (!s?.count) return;
    if (n < s.count.min || n > s.count.max) findings.push(`fixture ${fixtureName}: ${component}.${slot} count ${n} is outside ${s.count.min}..${s.count.max}`);
  };
  countCheck("Tabs", "tab", fixture.orders.tabs.length);
  // Zero rows renders EmptyState instead of Table, so the row count only applies when a table renders.
  if (fixture.orders.rows.length > 0) countCheck("Table", "row", fixture.orders.rows.length);
}

if (findings.length) {
  console.log(`screen checks: ${findings.length} finding(s)`);
  for (const f of findings) console.log("  " + f);
  process.exit(1);
}
console.log("screen checks pass: imports restricted, one <main> each, every fixture within its slot limits");
