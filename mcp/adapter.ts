// Dextractor MCP adapter: a thin stdio server that each Claude Code process
// spawns. It holds no state and forwards every tool call to the engine daemon
// on localhost (plan section 3, "Process topology"). Piece 1 exposes only the
// `hello` round-trip tool; the eight plan tools are added piece by piece.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { ENGINE_VERSION, engineUrl, type EngineReply, type ToolName } from "../shared/protocol.ts";

async function callEngine(tool: ToolName, input: Record<string, unknown>): Promise<EngineReply> {
  try {
    const res = await fetch(`${engineUrl()}/tool/${tool}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    return (await res.json()) as EngineReply;
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `engine not reachable at ${engineUrl()} (start it with \`npm run engine\`): ${why}` };
  }
}

function toToolResult(reply: EngineReply) {
  const text = reply.ok ? JSON.stringify(reply.result, null, 2) : reply.error;
  return { content: [{ type: "text" as const, text }], isError: !reply.ok };
}

const server = new McpServer({ name: "dextractor", version: ENGINE_VERSION });

server.registerTool(
  "hello",
  {
    description: "Round-trip probe: asks the Dextractor engine daemon to answer, proving adapter-to-engine wiring.",
    inputSchema: { message: z.string().max(200).optional() },
  },
  async ({ message }) => toToolResult(await callEngine("hello", { message, adapterPid: process.pid })),
);

await server.connect(new StdioServerTransport());
