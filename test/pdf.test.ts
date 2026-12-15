// PDF route: the bundled brand guide measures to the same shape the website
// route produces, so the rest of the pipeline runs unchanged.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { extractPdfBranding } from "../generator/pdf.ts";

const guide = fileURLToPath(new URL("../spec/fixtures/brand-guide/brand-guide.pdf", import.meta.url));

test("the brand guide's brand blue is in the measured palette", async () => {
  const r = await extractPdfBranding(guide);
  const hexes = r.colors.palette.map((c) => c.normalized);
  assert.ok(hexes.includes("#2f6bff"), `brand blue missing from ${hexes.join(", ")}`);
});

test("the page's own background is the largest painted area", async () => {
  const r = await extractPdfBranding(guide);
  assert.equal(r.meta.dominant, "#ffffff");
});

test("type sizes are measured from the text runs", async () => {
  const r = await extractPdfBranding(guide);
  const sizes = r.typography.styles.map((s) => parseFloat(s.size));
  assert.ok(sizes.length >= 3, "expected several type sizes");
  assert.ok(sizes.some((n) => n >= 30), "expected the display size");
  assert.ok(sizes.some((n) => n <= 14), "expected the caption size");
});

test("a PDF carries no spacing or radii, and says so", async () => {
  const r = await extractPdfBranding(guide);
  assert.deepEqual(r.spacing.commonValues, []);
  assert.deepEqual(r.borderRadius.values, []);
});
