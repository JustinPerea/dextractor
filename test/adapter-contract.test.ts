// The adapter contract for an outside library: every row its adapter.json maps
// has a function.tsx and a look.module.css, exports the same names as our own
// row (so the grid, the screens and the showcase still compile against it),
// marks its root with data-component, and its look file passes AC11's
// custom-property rule (only --adapter-* names, each a single var()).

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const ADAPTERS = join(root, "app/src/adapters");
const LIB = join(root, "app/src/generated/library");

const exportsOf = (code: string) =>
  [...code.matchAll(/export\s+(?:type|function|const)\s+([A-Za-z0-9_]+)/g)].map((m) => m[1]).sort();

for (const lib of readdirSync(ADAPTERS)) {
  const manifestPath = join(ADAPTERS, lib, "adapter.json");
  if (!existsSync(manifestPath)) continue;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { library: string; license: string; rows: Record<string, string> };

  test(`${lib}: adapter.json names a library, a licence and at least one row`, () => {
    assert.ok(manifest.library);
    assert.ok(manifest.license);
    assert.ok(Object.keys(manifest.rows).length > 0);
  });

  for (const row of Object.keys(manifest.rows)) {
    test(`${lib}/${row}: same exports as our row, a data-component root, an AC11-clean bridge`, () => {
      const fn = readFileSync(join(ADAPTERS, lib, row, "function.tsx"), "utf8");
      const ours = readFileSync(join(LIB, row, "function.tsx"), "utf8");
      assert.deepEqual(exportsOf(fn), exportsOf(ours));
      assert.match(fn, new RegExp(`data-component="${row}"|rowMarks\\("${row}"`), `${row}: no data-component on its root`);
      const css = readFileSync(join(ADAPTERS, lib, row, "look.module.css"), "utf8");
      for (const m of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
        assert.match(m[1], /^--adapter-[a-z0-9-]+$/i, `${row}: ${m[1]} is not an --adapter-* name`);
        assert.match(m[2].trim(), /^var\(\s*--[a-z0-9-]+\s*\)$/i, `${row}: ${m[1]} is not a single var()`);
      }
    });
  }
}
