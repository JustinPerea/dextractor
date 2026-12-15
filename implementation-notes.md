# Implementation notes

Running log of decisions made while building, newest last. The spec is `docs/plan.md`.

## 2026-12-14, piece 1: kickoff checks and scaffold

- Kickoff check answers: `docs/kickoff-checks-2026-12-14.md`. Check 5 is open for Fireworks' Discord; check 4 is deferred to stretch 1.
- TypeScript run directly with `tsx` (no build step) for the engine, adapter and scripts; Vite builds the app. `tsc --noEmit` is the type check (`npm run typecheck`), with `allowImportingTsExtensions` so imports name `.ts` files.
- Engine transport is plain `node:http` on 127.0.0.1 for tool calls. The grid UI's WebSocket feed is added with the grid viewer (piece 7).
- Engine port 4317 by default, `DEXTRACTOR_ENGINE_PORT` to change it. `check:roundtrip` uses a random port so it never collides with a running engine.
- `.mcp.json` runs the adapter with `npx --no-install tsx mcp/adapter.ts` so a judge's clone needs nothing beyond `npm install`.
- The round trip was proven with an MCP SDK client over stdio, the same transport Claude Code uses. Calling `mcp__dextractor__hello` from inside a `nexus claude` session needs a session that started after `.mcp.json` existed; that is the first step of piece 3.
- dembrandt 0.47.0 is installed now for check 6. Its library entry is `dembrandt/extractors` (`extractBranding(url, spinner, browser, options)`); it needs a Playwright `Browser`. It pins `playwright-core` 1.64.0, so the engine pins Playwright 1.64.x when it is added.
- Base UI is `@base-ui/react` (1.x); not installed until piece 5.
