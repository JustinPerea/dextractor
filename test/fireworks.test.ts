// A Fireworks 402 (no credits) is a clear "out of credits" stop, not a crash
// or a silent skip. The server here is local; no Fireworks call is made.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { PNG } from "pngjs";
import { OUT_OF_CREDITS, fireworksHttpError, isOutOfCredits } from "../generator/fireworks.ts";
import { visionRead } from "../generator/vision.ts";

test("a 402 becomes the out-of-credits error; other statuses keep a redacted snippet", () => {
  const e = fireworksHttpError("vision", 402, "{\"error\":\"insufficient credits\"}");
  assert.ok(isOutOfCredits(e));
  assert.equal(e.message, OUT_OF_CREDITS);
  assert.match(e.message, /^Fireworks refused: out of credits \(HTTP 402\)/);
  const other = fireworksHttpError("vision", 500, "boom fw_ABC123secret");
  assert.ok(!isOutOfCredits(other));
  assert.match(other.message, /^vision HTTP 500: boom \[redacted\]$/);
});

test("visionRead stops with the out-of-credits error on a 402, after one request", async () => {
  let requests = 0;
  const srv = createServer((req, res) => { requests++; req.resume(); res.writeHead(402, { "content-type": "application/json" }); res.end("{\"error\":{\"message\":\"Account is out of credits\"}}"); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
  const port = (srv.address() as { port: number }).port;
  try {
    const png = new PNG({ width: 8, height: 8 });
    await assert.rejects(visionRead({ base: `http://127.0.0.1:${port}`, key: "test", model: "auto", png, scale: 1 }), (err: unknown) => isOutOfCredits(err) && (err as Error).message === OUT_OF_CREDITS);
    assert.equal(requests, 1);
  } finally { srv.close(); }
});
