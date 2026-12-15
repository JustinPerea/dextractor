# Neon compliance review: triage (2026-12-15)

Review under triage: `docs/reviews/neon-compliance-2026-12-15.md`. Neon filed 3 blockers, 5 major and 4 minor findings. Every finding was checked before any change.

**12 closed** (3 blockers, 5 majors, 1 minor), **1 needs no change**, **3 need Justin or the organizers**.

| # | Sev | Finding | Status | Commit |
|---|---|---|---|---|
| 1 | blocker | `npm run demo:extract` is the stub | fixed: it now serves the bundled demo site, starts the app and the full engine on their own ports, and runs the real pipeline (extract A, build, generate, score, extract B, swap, score), restoring the files it wrote | `6958d55`, `6528562` |
| 2 | blocker | README starts the thin engine | fixed: the README starts `npm run engine:full` and says so; `npm run engine` is listed as the thin piece-3 engine the thin-slice check uses | `6958d55` |
| 3 | blocker | Playwright browser install undocumented | fixed: `npx playwright install chromium` is the second line of "Run it", with why | `6958d55` |
| 4 | major | Prior-work and AI disclosure not in the README | fixed: a "Prior work and AI assistance" section names design-agent, Prime and Neon and the boundary | `6958d55` |
| 5 | major | Third-party list incomplete | fixed: a table of every package and tool the shipped code uses, with licenses read from `node_modules` | `6958d55` |
| 6 | major | Status section stale | fixed: it states the built core, the soak finding and what is not shipped | `6958d55` |
| 7 | major | Video never says who it is for | drafted, not rendered: the line is in `docs/submission-draft.md` and waits for the same render as the end card, as instructed | `853f354` |
| 8 | major | No timestamped copy | fixed: annotated tag `submission-2026-12-15` at the triage commit, and `dextractor-submission-2026-12-15.zip` (616 files) written outside the repo. The tag is local only until Justin says go | tag, not pushed |
| 9 | minor | Nexus usage proof not produced | Justin: dashboard screenshot and the note, private channel | open |
| 10 | minor | "Refused" vs "reverted" wording | no change needed; the review's own note says so | none |
| 11 | minor | Video length, presenter rules, languages pending | organizers: watch for the announcement | open |
| 12 | minor | `references.json` says the sources are unlocked | fixed: it records Justin's Dec 15 lock, and so does the piece 9 note | `853f354` |

## Found while fixing, and fixed

- **`build_system` did not point the next generate at the source just built.** `generate_library` read the slug from the library's `meta.json`, so building a new source and then generating rebuilt the previous one. The demo site surfaced it: the first judge-path run generated justinperea's library and scored 15 red instead of the demo site's own 28. `build_system` now writes the slug it was given. `6528562`.
- **Vite 8 refuses a second dev server for the same project** (`vite:command-lock`), which broke the demo's own app server whenever an editor had one running. The demo passes `--bypass-lock`. `6958d55`.
- **A page navigation right after a library is regenerated can hit `ERR_SOCKET_NOT_CONNECTED`** while Vite restarts. The engine's page startup retries once. `6958d55`.

## The judge path, re-run in a fresh clone of public `main`

`git clone` → `npm ci` (exit 0) → `npx vite build` (exit 0, 190 ms) → `npm run demo:extract` with the three API-key variables unset (exit 0) → `npm run engine:full` on a spare port (health ok, `hello` answered) → tree clean afterwards.

```
demo site    http://127.0.0.1:56003/ (bundled; robots.txt allows all)
app          http://127.0.0.1:56004 (vite)
engine       http://127.0.0.1:56010 (full engine: eight tools, gate, grid feed)
extract A    136 tokens · light · real dembrandt, robots.txt checked
build        tokens.json, tokens.css, DESIGN.md
generate     10 components from the tokens
score A      85 tiles · 57 green · 28 red
extract B    136 tokens · light (tokens only)
swap to B    http://127.0.0.1:56003/index-b.html
score B      85 tiles · 71 green · 14 red · 57 tiles carried over
restored     app/src/generated, app/public/grid-data.json, docs/assets
```
