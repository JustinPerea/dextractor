// Dextractor engine daemon (piece 1 stub).
//
// The engine is the one long-lived owner of Playwright pages, the workspace
// files, scores, the gate and the grid UI feed (plan section 3, "Process
// topology"). Every MCP adapter process forwards tool calls here over
// localhost HTTP. Piece 1 ships only the transport and a `hello` tool so the
// path Claude Code -> stdio adapter -> engine can be proven end to end.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { ENGINE_HOST, enginePort, ENGINE_VERSION, TOOL_NAMES, type ToolName } from "../../shared/protocol.ts";

const startedAt = Date.now();

type Handler = (input: Record<string, unknown>) => Promise<unknown> | unknown;

const handlers: Partial<Record<ToolName, Handler>> = {
  hello: (input) => ({
    reply: "hello from the dextractor engine",
    echo: typeof input.message === "string" ? input.message : null,
    engineVersion: ENGINE_VERSION,
    enginePid: process.pid,
    uptimeMs: Date.now() - startedAt,
  }),
};

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return {};
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("request body must be a JSON object");
  }
  return parsed as Record<string, unknown>;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${ENGINE_HOST}`);
    if (req.method === "GET" && url.pathname === "/health") {
      return send(res, 200, { ok: true, engineVersion: ENGINE_VERSION, pid: process.pid });
    }
    const match = /^\/tool\/([a-z_]+)$/.exec(url.pathname);
    if (req.method === "POST" && match) {
      const name = match[1] as ToolName;
      if (!TOOL_NAMES.includes(name)) return send(res, 404, { ok: false, error: `unknown tool ${name}` });
      const handler = handlers[name];
      if (!handler) return send(res, 501, { ok: false, error: `${name} is not implemented yet` });
      const result = await handler(await readJson(req));
      return send(res, 200, { ok: true, result });
    }
    return send(res, 404, { ok: false, error: "not found" });
  } catch (err) {
    return send(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

const port = enginePort();
server.listen(port, ENGINE_HOST, () => {
  console.log(`dextractor engine ${ENGINE_VERSION} listening on http://${ENGINE_HOST}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
