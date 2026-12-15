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

## 2026-12-14, piece 2: the contract

- Privacy pass: the email address, private filesystem paths, the private design-agent repo slug, the names of personal helper scripts, and the vault reference were removed from the docs. On Dec 14, before anything was pushed, the history was rewritten with git filter-repo so that no commit contains them; the separate cleanup commit became empty and was dropped.
- `tokens.json` follows a stricter profile of DTCG 2025.10. Every token states its `$type` and carries a `$description` and provenance. Colors are oklch with a hex fallback, and the hex must agree with the oklch value to within 1.5/255 per channel. JSON Schema covers the shape. `generator/contract/tokens.ts` covers what the schema cannot: the semantic role set in both modes, aliases (they must resolve, have no cycles, and match types), `reason_kind` against the provenance methods (a vision guess is never "measured"), springs, and the required ref tokens. dembrandt's own DTCG validator also accepts the example.
- The example tokens come from `scripts/build-tokens-example.ts`. The values are hand-picked; only the oklch conversion is computed. The script refuses to write the file if any base contrast pair fails.
- The manifest uses design-agent's model. Look-file classes are the part names, and slot elements carry `data-slot` and `data-truncate`. Bindings use mode-relative semantic paths (`semantic.accent.primary`) and resolve in both modes.
- The DESIGN.md linter rejects `linear()` easings, so springs map to a settle time plus a fitted `cubic-bezier`. The fit error is under 0.025 for the three default springs.
- tokens.css naming and the hex output were fixed here (`generator/tokens-css.ts`), because T2, the anti-cheat and the fixtures all depend on the custom property names.
- Fidelity calibration (`spec/fidelity-calibration.json`, Chromium 156, DSF 1): the limit is 5%. One fixture conflicts at every value in the plan's 3% to 5% range (every button 2 px taller, 5.20%); it is left open for Neon. pixelmatch at threshold 0.15 sees 0% change for a fill shifted by ΔE2000 6.9, so the token invariants carry color fidelity.
- Gate steps G1 (hunks) and G4 (tile decision) are pure functions in `engine/src/gate/decide.ts`, so their fixtures run now. G2 (anti-cheat) and G5 (fidelity) run in piece 8; the CSS checks for G2 are not written yet.
- The page fixtures (H1 to H9, T1) are complete HTML pages that have not been scored yet. Piece 7's scorer must make every red one fail and every green one pass.

## 2026-12-14, piece 2 revision: Neon's spec review triaged

- Neon reviewed 5307b32 (same tree as ad6ca3a) and filed 27 findings: 9 blockers, 13 major, 5 minor. Every finding was confirmed at its file and line; none were rejected. The triage is `docs/reviews/neon-triage-2026-12-14.md`; the review is `docs/reviews/neon-spec-review-2026-12-14.md`.
- Scoring spec: H2 now measures text `Range` rects against ancestor boxes (inline slots and fixed-height flex items were invisible to the old scrollWidth check). H4 composites foreground alpha and hides the text for its bitmap sample (glyph antialiasing false-failed every hover/pressed Button). H5 covers state graphics and all four border sides. H6's computed fast path now needs a real rest-versus-focus change and SC 2.4.11 obscuration is checked. H7's spacing exception is off on showcase tiles. H1 attributes overflow in RTL and checks containment. SC 1.4.12 is stated out of scope rather than silently dropped.
- Anti-cheat: G2 normalizes the AST first (rejects CSS escapes, strips comments, expands `font`/`all`); AC1-AC8 are widened; AC10 (out of flow / off the tile) and AC11 (scope escape) are new, with red and green fixtures. AC9 canonicalizes the patch path. G2 also pairs `[data-force-state]` selectors with their real pseudo-classes.
- Gate: `tileGate` takes a hard/soft breakdown and refuses any hard-rule increase even when the total score falls, refuses missing expected tiles, and normalizes `orders-empty` to `orders`. `applyHunks` refuses empty patches. The engine sha256-checks the workspace synchronously before each probe (spec; piece 3 starts using it).
- Fidelity: the open conflict is closed by fixing `green-grow-2px` (it grew 4 px with an off-scale `9px`) and measuring per instance. Calibrated in Chromium 156: greens reach 9.9% per instance, pixel-only reds start at 16.6%, so the limit is 15% per instance plus `|Δheight| <= 2 px` and `|Δwidth| <= 4 px`. The invariants now run on every instance, all four sides and corners, with font-size and font-weight added, and in the stress columns.
- Contract: `accent.primary` is now `use: text` (a ghost button's label binds to it), `accent.on-primary` lists `status.danger.fg` in `on`, and semantic roles must be opaque. `slot.part` is required, `strokeStyle` is a token type (for `border-style`), `ref.font.family.sans` is a required ref token, the DESIGN.md prose says `cubic-bezier()`, and `tokensToCss` throws on a dot/hyphen name collision.
