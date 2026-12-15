// Piece 1 check: start the engine, connect an MCP client to the stdio adapter
// exactly as Claude Code does from .mcp.json, call `hello`, and confirm the
// answer came from the engine process. Exits non-zero on any failure.

import { spawn } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const port = String(43170 + Math.floor(Math.random() * 500));
const env = { ...process.env, DEXTRACTOR_ENGINE_PORT: port } as Record<string, string>;

const engine = spawn("npx", ["--no-install", "tsx", "engine/src/index.ts"], { env, stdio: ["ignore", "pipe", "inherit"] });

async function waitForEngine(): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("engine did not start within 15 s");
}

let failed = false;
try {
  await waitForEngine();
  const transport = new StdioClientTransport({ command: "npx", args: ["--no-install", "tsx", "mcp/adapter.ts"], env });
  const client = new Client({ name: "dextractor-roundtrip-check", version: "0.0.1" });
  await client.connect(transport);
  const tools = await client.listTools();
  const names = tools.tools.map((t) => t.name);
  if (!names.includes("hello")) throw new Error(`adapter does not list hello: ${names.join(", ")}`);

  const t0 = performance.now();
  const result = await client.callTool({ name: "hello", arguments: { message: "round trip" } });
  const ms = Math.round(performance.now() - t0);
  const content = result.content as Array<{ type: string; text: string }>;
  if (result.isError) throw new Error(`hello returned an error: ${content[0]?.text}`);
  const body = JSON.parse(content[0].text) as { echo: string; enginePid: number };
  if (body.echo !== "round trip") throw new Error("engine did not echo the message");
  if (typeof body.enginePid !== "number" || body.enginePid === process.pid) throw new Error("answer did not come from the engine");
  console.log(`PASS hello round trip: client -> stdio adapter -> engine (pid ${body.enginePid}) in ${ms} ms`);
  await client.close();
} catch (err) {
  failed = true;
  console.error(`FAIL ${err instanceof Error ? err.message : String(err)}`);
} finally {
  engine.kill("SIGTERM");
}
process.exit(failed ? 1 : 0);
