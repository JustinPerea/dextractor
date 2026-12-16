// The adapter contract for an outside library: every row its adapter.json maps
// has a function.tsx and a look.module.css, exports the same names as our own
// row (so the grid, the screens and the showcase still compile against it),
// marks its root with data-component, and its look file passes AC11's
// custom-property rule (only --adapter-* names, each a single var()).

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { storybookRowSource, type StorybookManifest } from "../shared/storybook.ts";

const root = new URL("..", import.meta.url).pathname;
const ADAPTERS = join(root, "app/src/adapters");
const LIB = join(root, "app/src/generated/library");

const exportsOf = (code: string) =>
  [...code.matchAll(/export\s+(?:type|function|const)\s+([A-Za-z0-9_]+)/g)].map((m) => m[1]).sort();

for (const lib of readdirSync(ADAPTERS)) {
  const manifestPath = join(ADAPTERS, lib, "adapter.json");
  if (!existsSync(manifestPath)) continue;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as StorybookManifest & { library: string; license: string; rows: Record<string, string> };

  test(`${lib}: adapter.json names a library, a licence and at least one row`, () => {
    assert.ok(manifest.library);
    assert.ok(manifest.license);
    assert.ok(Object.keys(manifest.rows).length > 0);
  });

  if (manifest.storybook) {
    test(`${lib}: every mapped row is a Storybook story, and the shared StoryRow marks the root`, () => {
      const shared = readFileSync(join(ADAPTERS, lib, "shared.tsx"), "utf8");
      assert.match(shared, /data-component=\{row\}|"data-component":\s*row/, "StoryRow does not mark its root with data-component");
      assert.match(shared, /composeStories\(/, "StoryRow does not use Storybook's portable stories API");
      assert.deepEqual(Object.keys(manifest.stories ?? {}).sort(), Object.keys(manifest.rows).sort(), "every mapped row needs a stories entry");
      for (const [row, cfg] of Object.entries(manifest.stories ?? {})) {
        const storyPath = join(ADAPTERS, lib, cfg.file);
        assert.ok(existsSync(storyPath), `${row}: story file ${cfg.file} is missing`);
        const story = readFileSync(storyPath, "utf8");
        assert.match(story, new RegExp(`export\\s+const\\s+${cfg.export}\\b`), `${row}: ${cfg.file} does not export ${cfg.export}`);
      }
    });
  }

  for (const row of Object.keys(manifest.rows)) {
    test(`${lib}/${row}: same exports as our row, a data-component root, an AC11-clean bridge`, () => {
      // A Storybook row has no hand-written wrapper: adapter -- mount generates
      // its function.tsx from adapter.json's stories entry.
      const fn = manifest.storybook
        ? storybookRowSource(row, manifest)
        : readFileSync(join(ADAPTERS, lib, row, "function.tsx"), "utf8");
      const ours = readFileSync(join(LIB, row, "function.tsx"), "utf8");
      assert.deepEqual(exportsOf(fn), exportsOf(ours));
      assert.match(fn, new RegExp(`data-component="${row}"|rowMarks\\("${row}"|row="${row}"`), `${row}: no data-component on its root`);
      const css = readFileSync(join(ADAPTERS, lib, row, "look.module.css"), "utf8");
      for (const m of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
        assert.match(m[1], /^--adapter-[a-z0-9-]+$/i, `${row}: ${m[1]} is not an --adapter-* name`);
        assert.match(m[2].trim(), /^var\(\s*--[a-z0-9-]+\s*\)$/i, `${row}: ${m[1]} is not a single var()`);
      }
    });
  }
}

test("storybook: the custom stories manifest is empty until a folder is mapped, and the fixture exports Rest", () => {
  const custom = JSON.parse(readFileSync(join(ADAPTERS, "storybook", "adapter.custom.json"), "utf8")) as { rows?: Record<string, string>; stories?: Record<string, unknown> };
  assert.deepEqual(Object.keys(custom.rows ?? {}), []);
  assert.deepEqual(Object.keys(custom.stories ?? {}), []);
  const fixture = readFileSync(join(root, "spec/fixtures/storybook-custom/Switch.stories.tsx"), "utf8");
  assert.match(fixture, /export\s+const\s+Rest\b/);
  assert.match(fixture, /from "rc-switch"/);
});
