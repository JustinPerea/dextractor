// G4's scope is derived from the source: every composite and screen that
// imports a row, transitively. Round 29 added the screens after a Mantine
// Checkbox patch was accepted while the orders screen, which embeds Checkbox
// through Table, rose from 34 to 43.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deriveContainedBy } from "../engine/src/containment.ts";

const root = new URL("..", import.meta.url).pathname;

test("the shipped library and screens: Checkbox is contained by Table and both screens", () => {
  const m = deriveContainedBy(join(root, "app/src/generated/library"), join(root, "app/src/screens"));
  assert.deepEqual(m.Checkbox, ["Table", "orders", "settings"]);
  assert.deepEqual(m.Badge, ["Table", "orders"]);
  assert.deepEqual(m.Button, ["EmptyState", "orders", "settings"]);
  for (const row of ["Card", "Select", "Switch", "Tabs", "TextField", "Table", "EmptyState"]) {
    assert.ok(m[row].some((c) => c === "orders" || c === "settings"), `${row} is embedded by a screen`);
  }
});

test("containment is transitive and follows a mounted row's own imports", () => {
  const dir = mkdtempSync(join(tmpdir(), "containment-"));
  const lib = join(dir, "library");
  const screens = join(dir, "screens");
  const row = (name: string, code: string) => { mkdirSync(join(lib, name), { recursive: true }); writeFileSync(join(lib, name, "function.tsx"), code); };
  mkdirSync(screens, { recursive: true });
  row("Leaf", "export function Leaf() { return null; }");
  row("Mid", 'import { Leaf } from "../Leaf/function.tsx";');
  row("Top", 'import { Mid } from "../Mid/function";');
  writeFileSync(join(screens, "Orders.tsx"), 'import { Top } from "../generated/library/Top/function";');
  const m = deriveContainedBy(lib, screens);
  assert.deepEqual(m.Leaf, ["Mid", "Top", "orders"]);
  assert.deepEqual(m.Mid, ["Top", "orders"]);
  assert.deepEqual(m.Top, ["orders"]);
});
