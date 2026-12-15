# Architecture

The full design is `docs/plan.md` section 3. This file records what is built, and is updated with each piece.

```
sources ──► extractors ──► signals (raw, with provenance)
                              │
                              ▼
                         normalizer ──► tokens.json (DTCG) + DESIGN.md + tokens.css
                              │
                              ▼
recipes (fixed) ──► component generator ──► workspace/library/<Component>/{component.json, look.module.css, function.tsx}
                              │
                              ▼
               showcase page + 2 demo screens  (app/, Vite + React, HMR)
                              │
                              ▼
         engine daemon (engine/): persistent Playwright pages, probes, tile scores, gate, grid UI feed
                              ▲
             thin stdio MCP adapter (mcp/) ─── HTTP on 127.0.0.1
                              ▲
     Claude Code under `nexus claude`  +  in-session fixer subagents
```

## Process topology

- **Engine daemon** (`npm run engine`, `engine/src/index.ts`): the one long-lived process. It owns every stateful thing: Playwright, the workspace files and their hashes, scores, the gate and the patch queue. It listens on `127.0.0.1:4317` (`DEXTRACTOR_ENGINE_PORT` overrides). Routes: `GET /health`, `POST /tool/<name>` with a JSON object body, answering `{ok: true, result}` or `{ok: false, error}`.
- **MCP adapter** (`mcp/adapter.ts`, registered in `.mcp.json` as `dextractor`): a stateless stdio server each Claude Code process (main session or fixer subagent) spawns. Every tool call is forwarded to the engine. If the engine is down the tool answers with an error telling the caller to run `npm run engine`.
- **Contract** (`shared/protocol.ts`): the engine host and port, and the tool names. The engine answers 501 for a planned tool that is not built yet.

## Built so far

| Piece | What exists |
|---|---|
| 1 | Engine with `/health` and the `hello` tool; adapter exposing `hello`; `npm run check:roundtrip` proves client → stdio adapter → engine; `npm run dev` serves an app shell; `npm run demo:extract` is a stub |
| 2 | The contract in `spec/` (see `spec/README.md`): the tokens.json schema and its cross-token checks (`generator/contract/tokens.ts`), the manifest schema and its checks (`generator/contract/manifest.ts`), the DESIGN.md mapper (`generator/design-md.ts`), the tokens.css serializer (`generator/tokens-css.ts`), and the scoring spec (`spec/scoring.json` and `.md`) with red and green fixtures for every rule and every anti-cheat rule AC1 to AC11. The pure gate steps G1 and G4 are in `engine/src/gate/decide.ts` (G4 takes a hard/soft breakdown). Fidelity calibration is per instance: `scripts/calibrate-fidelity.ts`. Neon's spec review was triaged in `docs/reviews/neon-triage-2026-12-14.md` |
| 3 | The thin slice through Button: `engine/thin-slice/` (pass-1 tokens.css, `Button/look.module.css`, `Button/function.tsx`, `button-showcase.html`), seeded into the gitignored `workspace/`; two persistent Playwright pages (Rest and 200%); `engine/src/probe.ts` (H1-H7), `engine/src/anticheat.ts` (AC1-AC11), `engine/src/fidelity.ts` (G5 per instance); `run_grid`, `round`, `get_defects`, `submit_patch` with the gate; `.claude/agents/dextractor-fixer.md`; `npm run check:thin-slice` |
| 4 | The website route and normalizer: `generator/robots.ts` (strict robots.txt gate), `scripts/extract-site.ts` (robots-gated dembrandt extraction through Playwright, no sign-in, writing `extractions/<slug>/{tokens.json,tokens.css,DESIGN.md,screenshot.png,meta.json}`), `generator/normalize.ts` (deterministic raw signals -> DTCG tokens with provenance, alias-through semantic roles, a derived dark mode, WCAG 2.2 AA contrast repair, and the same token paths the Button was built against), `scripts/contact-sheet.ts`, and tests for the normalizer and the robots parser. Five candidate sites extracted; `justinperea.com` and `goodmachines.ai` proposed to lock |
| 5 | Ten components: fixed functions in `generator/components/`, look recipes in `generator/recipes.ts`, manifests in `generator/manifests.ts`; `scripts/generate-library.ts` writes `app/src/generated/` (tokens.css + `library/<Component>/{function.tsx,look.module.css,component.json}`); `app/src/showcase/Showcase.tsx` renders every variant and state; `scripts/check-library.ts` proves T2 = 0, H8 = 0, one `<main>`, and popup containment, and writes `docs/assets/piece-5-showcase.png`. Opus design review applied |
| 6 | Two screens and fixtures: `app/src/screens/{Orders,Settings}.tsx` built only from library parts and the `Stack`/`Cluster`/`Grid` primitives in `app/src/screens/layout.tsx`; `app/src/screens/fixtures.ts` (en, de, ar, max, empty); query-string routing in `app/src/main.tsx` (`?page=&fixture=&mode=&dir=`); `scripts/check-screens.ts` proves restricted imports, one `<main>` per screen, and every fixture within its slot limits |
| 7 | Full grid and scorer: `engine/src/probe.ts` (H1-H9 and T1 in-page), `engine/src/css-rules.ts` (T2, RTL, token table), `scripts/run-fixtures.ts` (all 50 rule fixtures), `scripts/run-grid.ts` (85 tiles across 7 columns and 12 rows, determinism, a 20-sample recheck median, `app/public/grid-data.json`, `docs/assets/grid.html`, `docs/assets/piece-7-grid.png`), and the `?page=grid` viewer in `app/src/grid/GridView.tsx` |
