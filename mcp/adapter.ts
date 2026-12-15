// Dextractor MCP adapter: a thin stdio server that each Claude Code process
// spawns. It holds no state and forwards every tool call to the engine daemon
// on localhost (plan section 3, "Process topology"). Piece 1 exposed `hello`;
// piece 3 adds the thin-slice tools the fixer and the main session use.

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

server.registerTool(
  "run_grid",
  {
    description: "Score the tiles. Piece 3 scores the Button Rest and 200% tiles.",
    inputSchema: { scope: z.enum(["all", "component", "screen"]).optional() },
  },
  async (input) => toToolResult(await callEngine("run_grid", input)),
);

server.registerTool(
  "round",
  {
    description: "Start or end a heal round. start lists the files with failing tiles; end reports accepted and reverted patches.",
    inputSchema: { action: z.enum(["start", "end"]), wave: z.number().int().min(1).max(3).optional() },
  },
  async (input) => toToolResult(await callEngine("round", input)),
);

server.registerTool(
  "get_defects",
  {
    description: "The fixer packet for a file: its source, each defect with tile/rule/measured/expected, every gate rule, the tokens, the slot limits, the fidelity limit and earlier refused patches.",
    inputSchema: { file: z.string() },
  },
  async (input) => toToolResult(await callEngine("get_defects", input)),
);

server.registerTool(
  "submit_patch",
  {
    description: "Send hunks for one look file. The engine applies them through the serial queue and the gate (G1 to G5) and answers accepted, or the reason it was refused.",
    inputSchema: {
      file: z.string(),
      hunks: z.array(z.object({ old: z.string(), new: z.string(), reason: z.string() })),
    },
  },
  async (input) => toToolResult(await callEngine("submit_patch", input)),
);

await server.connect(new StdioServerTransport());
