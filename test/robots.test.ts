// robots.txt gate (piece 4): the website route only fetches allowed paths.

import { test } from "node:test";
import assert from "node:assert/strict";
import { isAllowed, parseRobots, groupFor } from "../generator/robots.ts";

const UA = "DextractorBot/0.1";

test("an empty robots.txt allows everything", () => {
  assert.equal(isAllowed("", UA, "/"), true);
});

test("a disallow for the path refuses it", () => {
  const txt = "User-agent: *\nDisallow: /private\n";
  assert.equal(isAllowed(txt, UA, "/private/page"), false);
  assert.equal(isAllowed(txt, UA, "/public"), true);
});

test("an empty Disallow allows all", () => {
  const txt = "User-agent: *\nDisallow:\n";
  assert.equal(isAllowed(txt, UA, "/anything"), true);
});

test("the most specific user-agent group wins over *", () => {
  const txt = "User-agent: *\nDisallow: /\n\nUser-agent: DextractorBot\nAllow: /\nDisallow: /lab/trends\n";
  assert.equal(isAllowed(txt, UA, "/"), true);
  assert.equal(isAllowed(txt, UA, "/lab/trends"), false);
});

test("longest matching rule wins and Allow wins a tie", () => {
  const txt = "User-agent: *\nDisallow: /a\nAllow: /a/b\nDisallow: /a/b/c\n";
  assert.equal(isAllowed(txt, UA, "/a/x"), false);
  assert.equal(isAllowed(txt, UA, "/a/b/x"), true);
  assert.equal(isAllowed(txt, UA, "/a/b/c/d"), false);
});

test("wildcard rules match", () => {
  const txt = "User-agent: *\nDisallow: /*.pdf$\n";
  assert.equal(isAllowed(txt, UA, "/docs/report.pdf"), false);
  assert.equal(isAllowed(txt, UA, "/docs/report.pdf.html"), true);
});

test("comments and blank lines are ignored", () => {
  const txt = "# hello\n\nUser-agent: * # all\nDisallow: /x # no\n";
  assert.equal(isAllowed(txt, UA, "/x"), false);
  assert.equal(isAllowed(txt, UA, "/y"), true);
});

test("groupFor returns null when no group applies", () => {
  assert.equal(groupFor(parseRobots("Sitemap: /s.xml\n"), UA), null);
});
