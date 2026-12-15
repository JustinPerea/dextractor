// The bounded crawl keeps only same-origin links that robots.txt allows.

import { test } from "node:test";
import assert from "node:assert/strict";
import { sameOriginLinks } from "../generator/crawl.ts";

const html = `
  <a href="/docs">Docs</a>
  <a href="https://vercel.com/pricing">Pricing</a>
  <a href="https://other.example/x">Elsewhere</a>
  <a href="/docs">Docs again</a>
  <a href="/logo.png">Logo</a>
  <a href="/private/page">Private</a>
  <a href="#top">Top</a>
`;

test("same-origin links only, deduplicated, files and private paths dropped", () => {
  const robots = "User-agent: *\nDisallow: /private\n";
  const links = sameOriginLinks(html, "https://vercel.com/", robots, 200);
  assert.deepEqual(links, ["https://vercel.com/docs", "https://vercel.com/pricing"]);
});

test("an unavailable robots.txt allows nothing", () => {
  const links = sameOriginLinks(html, "https://vercel.com/", "", 503);
  assert.deepEqual(links, []);
});
