// Contract shared by the engine daemon and the MCP adapter.

export const ENGINE_VERSION = "0.0.1";
export const ENGINE_HOST = "127.0.0.1";
export const DEFAULT_ENGINE_PORT = 4317;

export function enginePort(): number {
  const raw = process.env.DEXTRACTOR_ENGINE_PORT;
  const port = raw ? Number(raw) : DEFAULT_ENGINE_PORT;
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`DEXTRACTOR_ENGINE_PORT must be a port number, got ${raw}`);
  }
  return port;
}

export function engineUrl(): string {
  return `http://${ENGINE_HOST}:${enginePort()}`;
}

// `hello` is the piece 1 round-trip probe. The other eight are the plan's
// MCP tools (section 3.9); the engine answers 501 until each piece lands.
export const TOOL_NAMES = [
  "hello",
  "extract_source",
  "build_system",
  "generate_library",
  "run_grid",
  "round",
  "get_defects",
  "submit_patch",
  "swap_reference",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export type EngineReply = { ok: true; result: unknown } | { ok: false; error: string };
