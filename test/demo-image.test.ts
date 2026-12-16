// The image route's judge paths: the one-line demo, the no-key refusal, and
// the keyed vision pass (checked against a local endpoint, never the network).

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const mockup = join(root, "spec/fixtures/design-mockup/mockup.png");
const glass = join(root, "spec/fixtures/dark-designs/owned-glass/glass.png");

function extract(args: string[], env: NodeJS.ProcessEnv) {
  return spawnSync("node", ["--import", "tsx", "scripts/extract-image.ts", ...args], { cwd: root, encoding: "utf8", env });
}

test("extract:image --vision-model without a key exits 2 and writes nothing", () => {
  const slug = `test-nokey-${process.pid}`;
  const dir = join(root, "extractions", slug);
  rmSync(dir, { recursive: true, force: true });
  const res = extract([mockup, slug, "--vision-model", "auto"], { ...process.env, FIREWORKS_API_KEY: "" });
  assert.equal(res.status, 2, `expected exit 2, got ${res.status}: ${res.stderr}`);
  assert.match(res.stderr, /needs YOUR OWN Fireworks API key, set as FIREWORKS_API_KEY/);
  assert.match(res.stderr, /pixel-only route runs without a key/);
  assert.equal(existsSync(dir), false, "a refused run must not leave an extraction folder behind");
});

test("extract:image --vision-model with a key sends the image, checks the claims and marks them inferred", async () => {
  const slug = `test-keyed-${process.pid}`;
  const dir = join(root, "extractions", slug);
  rmSync(dir, { recursive: true, force: true });
  let sawKey = "";
  const reply = {
    fontFamilyGuess: "Inter",
    typeScalePx: { md: 16, xl: 400 },
    radiusPx: { sm: 8, md: 12, lg: 16 },
    spacingPx: { "2": 8, "4": 16 },
    components: [
      { kind: "card", bbox: [40, 38, 320, 194], label: null, state: "default" },
      { kind: "button", bbox: [900, 900, 40, 40], label: "ghost", state: "default" },
    ],
    confidence: 0.78,
  };
  const srv = createServer((req, res) => {
    if (req.method !== "POST" || req.url !== "/v1/messages") { res.writeHead(404); return res.end(); }
    sawKey = String(req.headers["x-fireworks-api-key"] ?? "");
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const sent = JSON.parse(body);
      assert.equal(sent.messages[0].content[0].type, "image");
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ model: "stub-vision", content: [{ type: "text", text: JSON.stringify(reply) }], usage: { input_tokens: 111, output_tokens: 222 } }));
    });
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const port = (srv.address() as { port: number }).port;
  try {
    // Async spawn: the stub server lives in this process, so the event loop
    // must stay free to answer the extraction's request.
    const res = await new Promise<{ status: number | null; stderr: string; stdout: string }>((resolve) => {
      const child = spawn("node", ["--import", "tsx", "scripts/extract-image.ts", mockup, slug, "--vision-model", "auto"], { cwd: root, env: { ...process.env, FIREWORKS_API_KEY: "test-key", FIREWORKS_BASE_URL: `http://127.0.0.1:${port}` } });
      let stdout = "", stderr = "";
      child.stdout.on("data", (d) => (stdout += d));
      child.stderr.on("data", (d) => (stderr += d));
      child.on("close", (status) => resolve({ status, stdout, stderr }));
    });
    assert.equal(res.status, 0, `expected exit 0, got ${res.status}: ${res.stderr}${res.stdout}`);
    assert.equal(sawKey, "test-key");
    const vr = JSON.parse(readFileSync(join(dir, "vision-read.json"), "utf8"));
    assert.equal(vr.served, "stub-vision");
    assert.equal(vr.read.components.length, 1, "the off-image claim is dropped");
    assert.equal(vr.dropped.length, 2, "the off-image bbox and the implausible type size are dropped");
    const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
    assert.ok(meta.stats.inferred > 0, "vision values become inferred tokens");
    assert.match(readFileSync(join(dir, "report.html"), "utf8"), /Vision read \(inferred; checked against the pixels\)/);
  } finally {
    srv.closeAllConnections();
    srv.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("demo:image --record refuses an image outside the repository before running anything", () => {
  const tmp = mkdtempSync(join(tmpdir(), "dex-image-"));
  const outside = join(tmp, "outside.png");
  writeFileSync(outside, "not really a png");
  try {
    const res = spawnSync("node", ["--import", "tsx", "scripts/demo-image.ts", outside, "outside-shot", "--record", join(tmp, "rec")], { cwd: root, encoding: "utf8", env: { ...process.env, FIREWORKS_API_KEY: "" } });
    assert.equal(res.status, 1);
    assert.match(res.stderr, /--record takes only an image inside this repository/);
    assert.equal(existsSync(join(tmp, "rec")), false);
    assert.equal(existsSync(join(root, "extractions", "outside-shot")), false);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("extract:image writes a one-page design sheet with measured and inferred values and crop links", () => {
  const slug = `test-sheet-${process.pid}`;
  const dir = join(root, "extractions", slug);
  rmSync(dir, { recursive: true, force: true });
  try {
    const res = extract([glass, slug, "--label", "Dark glass"], process.env);
    assert.equal(res.status, 0, res.stderr);
    const sheet = readFileSync(join(dir, "design-sheet.html"), "utf8");
    for (const section of ["Background", "Palette", "Type scale", "Radii", "Spacing", "Shadows and soft glows", "Components"]) {
      assert.ok(sheet.includes(`<h2>${section}`), `missing section ${section}`);
    }
    assert.match(sheet, /tag m">measured</);
    assert.match(sheet, /tag i">inferred</);
    assert.match(sheet, /crops\/\d\d-button\.png/);
    assert.match(sheet, /crops\/\d\d-card\.png/);
    assert.match(sheet, /found by its edge/);
    assert.match(readFileSync(join(dir, "report.html"), "utf8"), /href="design-sheet\.html"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
