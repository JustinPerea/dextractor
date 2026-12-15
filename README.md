# Dextractor

Stress-test a design system until it breaks, then heal it.

Built for the Fireworks Ultra-fast Buildathon (Dec 14-20, 2026) with Fireworks Nexus (`nexus claude`). Work started Dec 14, 2026.

The build plan is in `docs/plan.md` (written before Dec 14 as planning only, no code; disclosed as prior work in its section 4). The pre-week research notes are in `docs/research-2026-12-10.md`. The kickoff check answers are in `docs/kickoff-checks-2026-12-14.md`.

## Status

Scaffold, the contract, the Button thin slice, the website route, the ten-component library with its showcase, the two demo screens and the full stress grid (pieces 1 to 7). The engine, the gate and the MCP tools for Button work; the normalizer turns a real extraction into tokens; `npm run dev` renders the showcase and the two screens; `npm run grid` scores all 85 tiles and writes the grid data and screenshot. The heal loop over all ten components arrives in piece 8.

## Run it

Requires Node 22 or later.

```sh
npm install
npm run engine          # the engine daemon on 127.0.0.1:4317 (DEXTRACTOR_ENGINE_PORT to change)
npm run dev             # the app (showcase, screens, /grid) on 127.0.0.1:5173
npm run demo:extract    # zero keys, zero accounts: extract, generate, score, swap (stub for now)
npm run extract:site -- <url> <slug>   # website route: robots-gated dembrandt extraction -> tokens.json, tokens.css, DESIGN.md, screenshot
npm run contact-sheet   # HTML/Markdown sheet of every extraction under extractions/
npm run grid            # score all 85 tiles, check determinism and recheck, write the grid data and screenshot
npm run check:fixtures  # every red rule fixture fails and every green one passes
npm run check:screens   # the two screens import only library parts; one main each; fixtures within slot limits
npm run check:roundtrip # starts the engine and calls the MCP `hello` tool through the stdio adapter
npm run check:thin-slice # starts the engine from a fresh workspace and proves the Button 200% heal loop through the gate
npm test
```

With Claude Code, the checked-in `.mcp.json` registers the `dextractor` MCP server (a thin stdio adapter that forwards to the running engine). Start `npm run engine` first.

## Defect policy

A value the extractor did not measure is labelled `derived`, never `measured`; `npm run explain -- component.button.fill.primary` shows the reason_kind and provenance of any token, and the grid marks derived fills. A contrast failure on a derived fill is the derivation's, not the reference site's defect: where dembrandt gives no button background (as on all four soak sites), the fill is the measured accent and the label is derived from that fill, so the pair is never presented as a defect of the site.

## Layout

| Folder | What it holds |
|---|---|
| `engine/` | The engine daemon: Playwright pages, probes, scores, the gate, the grid feed |
| `mcp/` | The stdio MCP adapter each Claude Code process spawns |
| `shared/` | The engine and adapter contract |
| `generator/` | Normalizer, website route (robots gate), recipes and the component generator |
| `app/` | Vite + React app: showcase, two screens, the grid UI |
| `scripts/` | `demo:extract`, `extract:site`, `contact-sheet` and repo checks |
| `extractions/` | Per-site extraction output from the website route (gitignored) |
| `workspace/` | Generated tokens and component files, written only by the engine (not committed) |

See `ARCHITECTURE.md` for how the pieces fit.

## Third-party

dembrandt (MIT), `@google/design.md` (Apache-2.0), Base UI (`@base-ui/react`, MIT), React and Vite (MIT), Playwright (Apache-2.0), `@modelcontextprotocol/sdk` (MIT). The full list with licenses is in `docs/plan.md` section 4.
