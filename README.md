# Dextractor

Stress-test a design system until it breaks, then heal it.

Built for the Fireworks Ultra-fast Buildathon (Dec 14-20, 2026) with Fireworks Nexus (`nexus claude`). Work started Dec 14, 2026.

The build plan is in `docs/plan.md` (written before Dec 14 as planning only, no code; disclosed as prior work in its section 4). The pre-week research notes are in `docs/research-2026-12-10.md`. The kickoff check answers are in `docs/kickoff-checks-2026-12-14.md`.

## Status

Scaffold plus the contract and the Button thin slice (pieces 1 to 3). The engine, the gate and the MCP tools for Button work; the showcase, the two screens and the full grid arrive in later pieces.

## Run it

Requires Node 22 or later.

```sh
npm install
npm run engine          # the engine daemon on 127.0.0.1:4317 (DEXTRACTOR_ENGINE_PORT to change)
npm run dev             # the app (showcase, screens, /grid) on 127.0.0.1:5173
npm run demo:extract    # zero keys, zero accounts: extract, generate, score, swap (stub for now)
npm run check:roundtrip # starts the engine and calls the MCP `hello` tool through the stdio adapter
npm run check:thin-slice # starts the engine from a fresh workspace and proves the Button 200% heal loop through the gate
npm test
```

With Claude Code, the checked-in `.mcp.json` registers the `dextractor` MCP server (a thin stdio adapter that forwards to the running engine). Start `npm run engine` first.

## Layout

| Folder | What it holds |
|---|---|
| `engine/` | The engine daemon: Playwright pages, probes, scores, the gate, the grid feed |
| `mcp/` | The stdio MCP adapter each Claude Code process spawns |
| `shared/` | The engine and adapter contract |
| `generator/` | Normalizer, recipes and the component generator |
| `app/` | Vite + React app: showcase, two screens, the grid UI |
| `scripts/` | `demo:extract` and repo checks |
| `workspace/` | Generated tokens and component files, written only by the engine (not committed) |

See `ARCHITECTURE.md` for how the pieces fit.

## Third-party

dembrandt (MIT), `@google/design.md` (Apache-2.0), Base UI (`@base-ui/react`, MIT), React and Vite (MIT), Playwright (Apache-2.0), `@modelcontextprotocol/sdk` (MIT). The full list with licenses is in `docs/plan.md` section 4.
