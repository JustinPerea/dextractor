# Dextractor

Measure a design reference, generate a component library from it, stress-test the library on a 97-tile grid, and heal what breaks through a gate that checks every patch.

Built for the Fireworks Ultra-fast Buildathon (Dec 14-20, 2026) with Fireworks Nexus (`nexus claude`). Work started Dec 14, 2026. The video was recorded on the 85-tile grid, and the motion column was added after.

## The short version

- **Who and what:** a design-systems team adopting a look from a reference — a rebrand, a client's site, a mood board — gets tokens that match at one width in one language and finds the breakage at 320 px, 200% zoom, RTL, dark mode and long copy later, screen by screen.
- **What Dextractor does:** measures the reference into DTCG tokens that each say whether they were measured or derived, generates a ten-component library and two screens, scores 97 tiles, and heals the failing rows through a gate that refuses any patch that worsens a tile or a screen. A healed library keeps its fixes when another brand's tokens are swapped in.
- **What a judge can run in five minutes:** [JUDGE.md](JUDGE.md) opens with the tour; `npm run demo:extract` is the headless judge path (about 75 to 95 s, no keys); `npm run demo:image` takes a picture through the same path (about 40 s, no keys); `npm run replay:nexus` replays the recorded Nexus replies through the gate (no keys); `npm run check:judge -- --core` is the 13-step pass/fail table from a fresh clone.
- **What it does not claim:** see [Where the red tiles come from](#where-the-red-tiles-come-from) and [Limits a judge should know](JUDGE.md#limits-a-judge-should-know).

## What it does for a team

A design-systems team has a brand and a component library, and a long list of conditions nobody has time to check by hand: 320 px screens, 200% zoom, right-to-left, dark mode, long copy, dense data.

Dextractor takes a design reference: a public website, a screenshot, a brand-guide PDF, a DTCG token export, a screen recording, or a merge of several. It turns that into DTCG tokens that each say whether they were measured or derived, and generates a ten-component React library and two demo screens from those tokens. It then scores the library on 97 tiles: ten components and two screens under eight conditions, plus the empty-orders case. Failing tiles go to fixer subagents, and every patch they write passes a gate before a tile may turn green. The healed library keeps its fixes, so a new brand's tokens can be swapped in without new patches. A team can also bring its own component library: three widely used MIT libraries (Mantine, Radix Themes and Chakra UI) mount in the grid rows, are scored and healed by the same grid and gate, and the healed files are what a pull request would carry. A generic Storybook adapter mounts a CSF story per row from a bundled sample kit, with no adapter module at all.

## The loop in one picture

![The stress grid during a heal: 70 of 85 green with the failing tiles red, then 85 of 85 green after the fixers and the gate have run](docs/assets/loop.gif)

*The heal loop, from the run in the demo video, recorded on the 85-tile grid before the motion column: the matrix fills as fixers patch the look files and the gate accepts or refuses each patch. 85 tiles: ten components and two screens under seven conditions, plus the empty-orders case.*

```
reference ──▶ tokens with provenance ──▶ library + screens ──▶ 97 tiles scored
 (site, PDF,                                                          │
  image, clip,                           gate: five checks,     fixers patch
  token file)                            twelve anti-cheat      the failing rows
        ▲                                rules, no screen             │
        │                                may get worse               ▼
   swap the reference ◀── healed library, fixes kept ◀── patch accepted or refused
```

## Where the red tiles come from

Pass 1 is the generated library scored against the reference's own tokens under the eight conditions. The red tiles are what the generator's first-pass recipes produce — not planted faults and not hand-edited files.

- Where dembrandt measures a component (buttons, inputs, links, badges), the generator copies what it measured: a computed height becomes a fixed height, measured padding becomes physical `padding-left`/`padding-right`, and the measured button fill and label are used as measured.
- Where there is no measurement (Switch, Tabs, Select, Table, Card, EmptyState, Checkbox) the recipe uses ordinary single-locale desktop defaults, and `white-space: nowrap` is not added where dembrandt does not measure it.
- Those choices are deliberate and shared by every source: they restore the plan's pass-1 behaviour (plan 3.3 and 3.6), which took justinperea.com from 7 red to 28 at the time (`implementation-notes.md`, "storyboard gap"; later normalizer repairs brought its pass 1 to the 15 in the table above). The same recipes run for every source, which is why every source starts with 14 to 16 red of 85 (19 to 20 of 97 with the motion column): a property of the generator, not a count of each reference's own bugs.
- The outside libraries mounted by the adapter are scored against justinperea.com's tokens, so their red tiles mean "does not follow this brand's tokens and the gate's rules". That is what the adapter is for — retuning the library to the reference — not a claim that the library is broken at 320 px or in RTL.
- What the loop claims is narrow and checkable: the first pass breaks under conditions the reference never faced, the gate decides which patches may fix it, and the healed library keeps its fixes when another brand's tokens are swapped in.

## How Nexus was used, and what a judge can check

The build ran in one Claude Code session under `nexus claude` with Nexus Auto (model option Open + closed). Nexus did the build-time model work; the shipped product and every judge-path command make no model call.

**Start here, no key needed.** Every Nexus claim below is backed by a file in `docs/runs/`, and the attribution can be checked from the repository itself: [film-heal-A-attribution.json](docs/runs/2026-12-15/film-heal-A-attribution.json) with the [redacted six-fixer transcript excerpt](docs/runs/2026-12-15/film-heal-A-fixer-transcript-excerpt.json) (29 assistant messages, all `deepseek-v4p1-flash-1017-ultrafast`, 63,006 output tokens, 15 `submit_patch` calls); [fix-nexus.json](docs/runs/2026-12-16/fix-nexus.json); [bench-nexus.json](docs/runs/2026-12-16/bench-nexus.json) and [bench-nexus-paired.json](docs/runs/2026-12-16/bench-nexus-paired.json); [heal-live.json](docs/runs/2026-12-16/heal-live.json); [image-vision/image-vision.json](docs/runs/2026-12-16/image-vision/image-vision.json). The judge-path commands call no model by design; to watch Nexus work live, run either keyed path below with your own key (both exit 2 without one): `FIREWORKS_API_KEY=<key> npm run heal:live`, or `FIREWORKS_API_KEY=<key> npm run extract:image -- spec/fixtures/design-mockup/mockup.png design-mockup --vision-model auto`.

- **The heal's fixer turns** were subagents in that session. Nexus Auto routed all 29 assistant messages of the six film-heal fixers to `deepseek-v4p1-flash-1017-ultrafast` (7 patches accepted, 8 refused by the gate). The join to the 15 gate decisions is [film-heal-A-attribution.json](docs/runs/2026-12-15/film-heal-A-attribution.json); a redacted excerpt of the six fixer transcripts (message ids, model, token counts, tool names and `submit_patch` reasons; no prompts, patches or credentials) is committed at [film-heal-A-fixer-transcript-excerpt.json](docs/runs/2026-12-15/film-heal-A-fixer-transcript-excerpt.json), so the attribution can be checked from the repository.
- **The router's own hunks** went through the gate too: `npm run fix:nexus` sends the real Button defect packet to the router and submits its reply to the gate (log [fix-nexus.json](docs/runs/2026-12-16/fix-nexus.json): served `glm-5p3`, one hunk, accepted, red tiles 15 → 13).
- **Measured speed** on the router: `npm run bench:nexus` logs ([bench-nexus.json](docs/runs/2026-12-16/bench-nexus.json), [bench-nexus-paired.json](docs/runs/2026-12-16/bench-nexus-paired.json)) and `docs/runs/speed.md`.
- **A live path you can run yourself:** `FIREWORKS_API_KEY=<your key> npm run heal:live` asks a Fireworks model (your key, not ours) to write fresh fixer rounds from the real defect packets and submits every patch to the gate, printing the served model, token counts and each gate decision. It loops the way a real fixer does: a refused patch's gate reason, or a reply with no parsable hunks, is fed back to the model for that row on the next attempt; it stops when the grid is green, after `--rounds` 3 per row, or when `--budget-tokens` 60,000 (input + output) is spent, and prints a summary per round. What it costs you: one Fireworks request per failing row per round — a typical run is a few cents, and a full 60,000-token budget is at most about 30 cents at the DeepSeek V4.1 Flash list prices published at build time; check your account's rates. Without a key it prints what it needs and exits 2 before starting anything. Recorded runs (December 16, 2026, through the Nexus router alias `auto`, logs under docs/runs/2026-12-16/): on the 85-tile grid, round 1 — 6 calls, 5 patches accepted (Button red tiles 15 → 13, TextField 13 → 12, Tabs 12 → 11, Select 11 → 10, Badge 10 → 8), 1 refused (Checkbox: UNPAIRED_FORCE_STATE); round 2 — Checkbox retried with the refusal reason and accepted, then TextField retried and accepted: **85 of 85 green**; 7 accepted, 1 refused, 0 without hunks across 8 calls in 2 rounds, 32,616 input and 7,003 output tokens (39,619 of the 60,000 budget), about $0.073 at list prices. On the 97-tile grid with the motion column (`heal-live.json`, with the redacted transcript of every reply in `heal-live-transcript.json`): pass 1 20 red; 7 patches accepted (Checkbox, Button, TextField, Tabs, Select, Badge and Switch, the last two on a retry), 3 refused (a Badge hunk that did not match the file, a Switch patch with an unpaired force-state selector, a TextField patch that grew every Rest instance 15 px), 2 replies cut off at the 4,000-token cap with no hunks, across 12 calls in 4 rounds, 96 of 97 green (TextField@zoom200 left red), 69,067 tokens, about $0.140. A no-key replay step, `npm run replay:nexus`, submits those recorded replies to the same gate in the order they were received and reproduces the run (7 accepted, 3 refused, 2 without hunks, 96 of 97 green), printing each reply's served model, token counts and latency and linking to its entry in the redacted transcript; it is labelled a replay of recorded model output, not a live call, and it is a step in `check:judge -- --core`. The system prompt states the gate's rules that had caused refusals (a forced-state selector must be paired with the real pseudo-class in the same list; the Rest instance's height, colours, radius and type are frozen, so use min-height), so the retry can comply.
- **What needs the author's session:** a live heal with Claude Code fixer subagents and the Nexus-profile commands (`bench:nexus`, `fix:nexus`). Everything else — `demo:*`, `check:*`, `npm test` — runs with no keys and no model calls, by design: the judge path must not depend on a model being served.
- **Private to the submission:** the redacted Nexus dashboard screenshot (models, usage and spend, estimated savings) goes to the organizers through the submission's private channel, not into the public repo; the rules ask for it private.

## Red our generator did not make

The 20 red tiles of the shipped library are our generator's first pass (previous section). To check that the loop also heals breakage our generator did not produce, the same grid scores unmodified third-party components against justinperea.com's tokens: each library's own published code and CSS, no edits, mounted by the adapter. `npx tsx scripts/third-party-red.ts` measures them fresh and replays each accepted fixpack through the gate (log: [third-party-red.json](docs/runs/2026-12-16/third-party-red.json)):

| Third-party output (MIT, unmodified) | Rows | Pass 1 red tiles (of 97) | Hard-rule findings (H1-H9, motion column included) | Hard findings at rest / 320 px / 200% / long / RTL / dark / max data / motion | Healed through the gate | After |
| --- | --- | --- | --- | --- | --- | --- |
| Mantine 9.9.1 | 10 | 97 of 97 | 65 (H7 40, H6 16, H2 9): a 20 x 20 px checkbox box, focus rings with no indicator, an ellipsised Badge label, a title protruding 6 px | 7 / 12 / 11 / 7 / 7 / 7 / 7 / 7 | 10 accepted, 0 refused | 80 of 97 green; 16 left are Badge's 11 px, 700-weight type (T1, accepted by `policy.json`), and Button@motion stays red (Mantine's loader span transitions inline in its own JS) |
| Radix Themes 3.3.0 | 9 | 90 of 97 | 165 (H4 57, H2 46, H6 40, H1 10, H7 8, H3 4): a label escaping the viewport at 200%, text protruding 38 px beyond its span, focus rings at 1.00:1 | 19 / 25 / 29 / 23 / 19 / 11 / 20 / 19 | 10 accepted, 0 refused | 94 of 97 green; 3 motion tiles stay red (Radix's spinner leaves and its Switch thumb) |
| Chakra UI 3.38.0 | 10 | 97 of 97 | 105 (H2 48, H6 32, H4 14, H1 9, H3 2): focus outlines of 0 px, text overlapping another box by 1,777 px², item text escaping the viewport | 9 / 13 / 22 / 18 / 17 / 7 / 10 / 9 | 10 accepted, 0 refused | 96 of 97 green; Button@motion stays red (Chakra's internal spinner) |
| rc-switch 4.1.0 | 1 (Switch) | 8 of 8 (42 at rest, 12 at 200% zoom, 187 on motion) | H7 a 44 x 22 px track, H6 no focus indicator | 42 at rest and in five columns, 12 at 200% zoom, 187 on motion | 1 accepted, 0 refused | 7 of 8 red → green: 0 red on seven columns; motion stays red (96: rc-switch's inner spans) |

The hard findings are the libraries' own defaults failing the gate's accessibility and responsive checks under the eight conditions — hit targets, focus visibility, contrast, text protruding or escaping at 200% zoom, overlap — not values compared with this brand's scale (those are the soft T1 findings counted separately: 566 for Mantine, 249 for Radix, 385 for Chakra; the motion column adds its own soft M1 and hard M2 findings, counted in the same run). The heal fixes them with the libraries' own markup and classes kept, through the same gate; where a library's design cannot change (Mantine's Badge type, frozen on Rest by G5) the tiles stay red and `policy.json` records the reason.

## Words this README uses

- **look file**: the CSS module that styles one component's parts (for example `Button/look.module.css`); it is the file a heal patches.
- **the gate**: the five checks and twelve anti-cheat rules every patch passes before a tile may turn green.
- **dembrandt**: the MIT extractor that measures a website's colours, type, spacing and control geometry in a real browser.
- **Nexus / Fireworks Ultra-fast**: the Fireworks routing layer this entry was built under; the measured numbers (a short-request comparison and a fixer-shaped streaming benchmark, `npm run bench:nexus`) are in `docs/runs/speed.md`.

## Results

### From 97 tiles to 97 tiles

The motion column (round 53: a transition played and compared with the motion tokens, and a reduced-motion pass) took the grid from 85 tiles to 97 — twelve rows under eight conditions plus the empty-orders case. The video was recorded on the 85-tile grid, and the motion column was added after. Old and new numbers, same runs re-measured:

| What | 85-tile grid (before) | 97-tile grid (after) |
| --- | --- | --- |
| Our library, pass 1 | 15 of 85 red | 20 of 97 red (the same 15, Checkbox@motion on its H7 finding, and four M2 tiles: Switch@motion 80, Tabs@motion 30, orders@motion 10, settings@motion 20) |
| Our library, healed through the gate | 85 of 85 green, 6 accepted, 0 refused | 97 of 97 green, 7 accepted (Switch gains its reduced-motion block), 0 refused |
| Bundled demo site, `demo:extract` | 14 of 85 red at pass 1; 85 of 85 after, 6 accepted | 19 of 97 red at pass 1; 97 of 97 after, 7 accepted; swap to reference B stays 97 of 97 |
| Mantine 9.9.1 (10 rows) | 85 of 85 red; healed 71 of 85 green, 14 accepted by `policy.json` | 97 of 97 red; healed 80 of 97 green, 16 accepted by `policy.json`, 1 red (Button@motion: its loader span transitions inline in Mantine's JS) |
| Radix Themes 3.3.0 (9 rows) | 79 of 85 red; healed 85 of 85 | 90 of 97 red; healed 94 of 97 green, 3 motion tiles red (Radix's spinner leaves; its Switch thumb) |
| Chakra UI 3.38.0 (10 rows) | 85 of 85 red; healed 85 of 85 | 97 of 97 red; healed 96 of 97 green, 1 red (Button@motion: Chakra's internal spinner) |
| Storybook sample kit (10 stories) | 85 of 85 red; healed 85 of 85 | 97 of 97 red; healed 97 of 97 green |
| rc-switch 4.1.0 (Switch row) | 42 at rest; healed 0 of 7 red | 42 at rest, 187 on motion; healed 0 red on seven columns, motion stays red (96: rc-switch's inner spans) |
| `heal:live` recorded run (model through Nexus) | 85 of 85 green, 7 accepted, 1 refused, 8 calls | 96 of 97 green, 7 accepted, 4 refused, 11 calls |
| `demo:image` on the owned mockup | 85 tiles scored, 71 green, 14 red | 97 tiles scored, 78 green, 19 red |
| `check:replay` | 70 of 85 → 85 of 85 (6 accepted) → Mantine 71 of 85, 14 amber → Restore 70 of 85 | 77 of 97 → 97 of 97 (7 accepted) → Mantine 80 of 97, 16 amber, Button@motion red → Restore 77 of 97 |
| `check:swap` | 85 of 85 carried to goodmachines.ai and back | 97 of 97 carried both ways |

The motion tiles that stay red after a fair attempt are listed with their reasons in [docs/runs/2026-12-16/motion-handwritten-patches.md](docs/runs/2026-12-16/motion-handwritten-patches.md); they are reported, not waived.


Each row runs the same pipeline: extract, build the system, generate the library, score the tiles. The table below was recorded on the 85-tile grid before the motion column (the 97-tile re-runs are in the table above). Every row that shows 85 of 85 then got one heal round with fixer subagents. The bundled demo site is the one `npm run demo:extract` scores, heals (the accepted patches replayed through the gate) and swaps; the justinperea.com row is the website. The last three rows are outside component libraries mounted by the adapter against justinperea.com's tokens (see Bring your own components). The last row is the generic Storybook adapter on its bundled sample kit.

Every row links to its log in the last column; `docs/runs/README.md` indexes every other figure. The wall-clock per stage and per fixer turn on Fireworks is in `docs/runs/speed.md`, including the Ultra-fast boost window the speed measurement ran in (it ends 23:59:59 UTC on Dec 15; the judge-path commands make no model calls, so they are unaffected).

| Source | Red at pass 1 | After one heal round | Log |
| --- | --- | --- | --- |
| justinperea.com, a website | 15 of 85 | 85 of 85 | [pass 1](docs/runs/2026-12-15/pass1-justinperea.json), [heal](docs/runs/2026-12-15/film-heal-A-round-end.json) |
| stripe.com, a website | 14 of 85 | 85 of 85 | [known-sites/stripe.json](docs/runs/2026-12-15/known-sites/stripe.json) |
| vercel.com, a website | 15 of 85 | 85 of 85 | [known-sites/vercel.json](docs/runs/2026-12-15/known-sites/vercel.json) |
| github.com, a website | 15 of 85 | 85 of 85 | [known-sites/github.json](docs/runs/2026-12-15/known-sites/github.json) |
| linear.app, a website | 16 of 85 | 85 of 85 | [known-sites/linear-app.json](docs/runs/2026-12-15/known-sites/linear-app.json) |
| developer.mozilla.org, a docs site | 15 of 85 | 85 of 85 | [known-sites/mdn.json](docs/runs/2026-12-15/known-sites/mdn.json) |
| figma.com, a design-heavy marketing site | 14 of 85 | 85 of 85 | [known-sites/figma.json](docs/runs/2026-12-15/known-sites/figma.json) |
| caniuse.com, a dense app-like page | 15 of 85 | 85 of 85 | [known-sites/caniuse.json](docs/runs/2026-12-15/known-sites/caniuse.json) |
| excalidraw.com, a heavy single-page app | 15 of 85 | 85 of 85 (7 patches accepted, 0 restored) | [known-sites/robustness.json](docs/runs/2026-12-15/known-sites/robustness.json) |
| supabase.com, a 450 regular weight | 16 of 85 (79 before the weight fix) | 85 of 85 (7 patches accepted, 0 restored) | [known-sites/robustness.json](docs/runs/2026-12-15/known-sites/robustness.json) |
| a mood board, as a picture | 15 of 85 | 85 of 85 (6 patches accepted, 0 restored) | [known-sites/other-sources.json](docs/runs/2026-12-15/known-sites/other-sources.json) |
| the stripe screenshot with a vision pass | 16 of 85 | 85 of 85 (8 patches accepted, 0 restored) | [known-sites/other-sources.json](docs/runs/2026-12-15/known-sites/other-sources.json) |
| stripe.com merged with the mood board | 14 of 85 | 85 of 85 (6 patches accepted, 1 restored) | [known-sites/other-sources.json](docs/runs/2026-12-15/known-sites/other-sources.json) |
| a mood board clip, as a video | 15 of 85 | 85 of 85 (7 patches accepted, 1 restored) | [known-sites/other-sources.json](docs/runs/2026-12-15/known-sites/other-sources.json) |
| the bundled demo site, from `npm run demo:extract` | 14 of 85 | 85 of 85 (6 patches accepted, 0 restored; replayed by `demo:extract`, and 85 of 85 again after the swap to the second brand) | [other-sources.json](docs/runs/2026-12-15/known-sites/other-sources.json) |
| Mantine 9.9.1 (MIT), an outside library in all ten rows | 85 of 85 | 71 of 85 (Badge not healed: its type is Mantine's and G5 freezes type) | [adapter/gate-screens.json](docs/runs/2026-12-15/adapter/gate-screens.json), [adapter/mantine-cleanup.json](docs/runs/2026-12-15/adapter/mantine-cleanup.json) |
| Radix Themes 3.3.0 (MIT), an outside library in nine rows (our Select keeps the tenth) | 79 of 85 | 85 of 85 | [adapter/radix.json](docs/runs/2026-12-15/adapter/radix.json) |
| Chakra UI 3.38.0 (MIT), an outside library in all ten rows | 85 of 85 | 85 of 85 | [adapter/chakra.json](docs/runs/2026-12-15/adapter/chakra.json) |
| the Storybook sample kit 1.0.0 (MIT, bundled), all ten stories mounted by the generic Storybook adapter | 85 of 85 | 85 of 85 (10 patches accepted, 0 refused) | [storybook-pass1.json](docs/runs/2026-12-16/storybook-pass1.json), [storybook-heal/run.json](docs/runs/2026-12-16/storybook-heal/run.json) |

To see the heal itself with no model, `npm run demo:heal` (about a minute) extracts justinperea.com, scores 20 red, then replays the accepted patches through the same gate to 97 of 97. (The live filmed heal's gate decisions were 7 accepted and 8 refused; the replay submits the seven look files whose final content differs from pass 1, so it shows 7 accepted, 0 refused.) A 7-second clip of one gate refusal, from the filmed take: [docs/assets/refusal-clip.mp4](docs/assets/refusal-clip.mp4) (a Checkbox patch refused with UNPAIRED_FORCE_STATE, the tiles staying red; log [refusal-clip.json](docs/runs/2026-12-15/refusal-clip.json)). Which model wrote each patch: `npm run attribute:patches` joins the filmed heal's 15 gate decisions to the six fixer transcripts; all 15 came from `deepseek-v4p1-flash-1017-ultrafast` ([attribution log](docs/runs/2026-12-15/film-heal-A-attribution.json)). **The film's end card says 70 fixer turns; that counts transcript lines.** By assistant message the six fixers made 29 turns (63,006 output tokens), and the earlier 70-turn figure is corrected in [speed.md](docs/runs/speed.md) with its evidence; Justin answered on December 16, 2026: the end-card line changes from 70 to 29 turns at the Sunday re-render, and all other film text stays untouched (the current cut still says 70 until then). The same end-card line says "My 32 planning turns stayed on Claude Opus": the planning session before the build (1,075 transcript lines, 224 assistant messages, all Claude Opus 5.5; [counts](docs/runs/2026-12-16/planning-session-models.json)) did stay on Claude Opus, and the 32 also counts transcript lines rather than messages.

How much is measured, per source: justinperea.com 30 of 137 tokens measured (77 derived, 30 default), stripe.com 42 measured (69, 26), a brand-guide PDF 21 (67, 48), a token export 19 (69, 49), a mood board 7 (76, 54), counted in [provenance-shares.json](docs/runs/2026-12-15/provenance-shares.json). Every token says which it is; `npm run explain` prints the evidence and the confidence.

Swapping the reference is the other half. The healed library keeps its fixes, so a new brand's tokens run on it with no new patches: on the 85-tile grid, 85 of 85 carried from github.com to linear.app and 84 of 85 from stripe.com to vercel.com; on the 97-tile grid the grid page's Swap to goodmachines.ai carries 97 of 97 from justinperea.com.

The build plan is in `docs/plan.md` (written before Dec 14 as planning only, no code; disclosed as prior work in its section 4). The pre-week research notes are in `docs/research-2026-12-10.md`. The kickoff check answers are in `docs/kickoff-checks-2026-12-14.md`.

## What is built

- the contract and its fixtures, the website extractor, and the normalizer that turns an extraction into DTCG tokens with provenance;
- the ten-component library, its showcase and the two demo screens;
- the 97-tile stress grid with its probes and scoring;
- the engine, the gate (five checks plus twelve anti-cheat rules) and the eight MCP tools;
- the heal loop, one fixer subagent per failing file, and the token swap between references;
- the grid UI, and the adapter that mounts an outside library in the grid;
- the demo video (109 s, with a 60 s cut), uploaded with the submission; the repo carries the storyboard (`docs/plan.md`, section 8), the loop GIF above and a 7-second refusal clip cut from the filmed take (`docs/assets/refusal-clip.mp4`). The video and its full takes are on HackerSquad with the submission; submissions open December 18, so there is no public video link in the repo before then. The video's required closing line — "My favorite feature about Fireworks Nexus is… The routing. In the heal you just saw, all 70 fixer turns went to DeepSeek V4.1 Flash on Ultra-fast. My 32 planning turns stayed on Claude Opus. Same Claude Code session." — is the end card (101.6 to 107.6 s; `docs/submission-draft.md`); at the Sunday re-render 70 becomes 29 (see above).

Six source kinds run the same loop. A website is measured with dembrandt behind a robots.txt gate. A screenshot or mood board is read from its pixels: OKLab colour clusters weighted by area, corner radii, gaps between regions, soft shadows and text-line bands, with crops and an HTML report showing where each token came from; type family and component names abstain unless a Fireworks vision pass through Nexus names them, checked against the pixels and marked inferred, while type sizes and regular/bold weights are inferred from the measured text bands where they separate.

`npm run demo:image` takes the bundled owned mockup (`spec/fixtures/design-mockup/make-mockup.mjs`, MIT) the whole way: 137 tokens (29 measured: radii 8/12/16 px, gaps 28/40/100 px, one soft shadow, button and pill geometry) → ten components → 97 tiles scored, 78 green and 19 red, deterministic ([run log](docs/runs/2026-12-16/image-grid/run.json), [grid](docs/runs/2026-12-16/image-grid/grid.png)). With your own key, `--vision-model auto` adds a vision pass through Nexus (served `deepseek-v4p1-flash-1214-ultrafast`, 129 in / 2,698 out tokens, 3 claims pixel-checked, 0 dropped, 14 inferred tokens; [run log](docs/runs/2026-12-16/image-vision/image-vision.json), [report](docs/runs/2026-12-16/image-mockup/report.html); a live keyed `demo:image` run is recorded in [image-vision-grid](docs/runs/2026-12-16/image-vision-grid/run.json)). Three CC0 real-world designs in `spec/fixtures/real-designs/` (each folder's `SOURCE.md` records creator, source page and license) exercise the route: a letterboxed flat UI screenshot (Wikidata UI mockup, Denny Vrandecic) measures 18 regions — table rows, dropdown rows, tabs, logo bands, radii 3-12 px — and 10 text bands, and a live vision pass there named 6 tabs, the search input and 2 tables, 10 claims pixel-checked, 0 dropped ([run](docs/runs/2026-12-16/image-real-designs/wikidata-ui-mockup/vision/run.json)); two photographs (an app wireframe desk by prduman, a printed business card by Dennis S. Hurd) abstain on geometry rather than inventing regions ([image-real-designs](docs/runs/2026-12-16/image-real-designs/)). A fidelity view renders the generated library's ten components at rest beside the measured crops they came from (Button, Badge, Card) or the source image, in the report and in `fidelity.html` ([example](docs/runs/2026-12-16/image-fidelity/fidelity.html)). Type from pixels: measured text bands become an inferred type scale — ink height to font size at a 0.72 cap-height ratio, stroke thickness to regular or bold where it separates, line spacing measured top-to-top — marked `inferred` (method `pixel-band`), never measured, and a skeleton mockup's solid bars abstain. `extract:image` also writes a one-page design sheet (`design-sheet.html`): palette, type scale, radii, spacing, shadows and soft glows, and components, each value marked measured or inferred with links to its crops ([example](docs/runs/2026-12-16/image-fidelity/design-sheet.html)).

`npm run demo:image` adds a closeness score to the sheet and the report, and says plainly what it measures and what it cannot: given the layout measured from the source (each region's position and size, each text band's box), how well tokens.json reproduces the look — colours, corner radii, type scale, spacing and shadows, rendered at the source's size and compared with the source (0.7 × image similarity: region-weighted colour, luma structure and edges; + 0.3 × token agreement with the source's measurements), with the old generated-Settings-screen score kept as a second number, per-token differences, and a difference heatmap shown with the source and the rebuild side by side. It cannot tell whether the layout was inferred well (the layout is copied from the source's measurements) and is not a judgement of content or legibility (owned mockup: rebuild 0.978, settings 0.64; owned dark glass: rebuild 0.850, settings 0.596; [log](docs/runs/2026-12-16/image-fidelity/run.json)). `npm run sensitivity:closeness -- <image> <slug>` checks the score against deliberately wrong tokens: on the owned mockup a wrong palette now drops it 0.194 (was 0.010 before the scoring change), zeroed radii 0.080 (was 0.000), a type scale off by two steps 0.134 (was 0.000), doubled spacing 0.290 (was 0.000) and a blank page 0.473 (was 0.265); on the owned dark glass 0.069 / 0.075 / 0.110 / 0.248 / 0.574 ([mockup](docs/runs/2026-12-16/closeness-sensitivity/mockup.json), [glass](docs/runs/2026-12-16/closeness-sensitivity/glass.json)). `npm run loop:closeness -- <image> <slug>` uses the rebuild score as a loop: the worst tokens and regions (with their crops) go to a Fireworks model through Nexus, and a proposed token change is applied only if the re-rendered rebuild closeness goes up and every measured value stays within its pixel tolerance (colour ΔE 2, dimensions 1 px), otherwise it is refused the way the gate refuses a patch; a reply with no JSON is retried once asking for JSON only (token cap 16,384) and, if it still has no JSON, recorded as a refusal naming the served model; it stops on no improvement, after 3 rounds or on a token budget ([owned mockup](docs/runs/2026-12-16/closeness-loop/mockup/loop.json): rebuild 0.978 → 0.978, settings 0.64 → 0.64, 0 accepted, 3 refused; [owned dark glass](docs/runs/2026-12-16/closeness-loop/glass/loop.json): rebuild 0.850 → 0.921, settings 0.596 → 0.635, 4 accepted, 8 refused).

Dark and glassy designs measure their gradient or blurred background by its stops, keep card containers with children inside by border coverage, find a glass card whose fill is a blend or blurred photo by its edge (highlight border or step and rounded corners; abstains when the edge is not clear), mark a fill that blends with the background translucent, and measure soft glows around regions ([owned dark glass mockup](spec/fixtures/dark-designs/README.md), drawn by this repository, MIT; [run log](docs/runs/2026-12-16/image-dark-designs/owned-glass/run.json)).

A screen recording gives colours from its keyframes and its transition from the clip itself. A brand-guide PDF is measured with pdf.js. A DTCG token JSON export is read into the same shape. Several sources merge into one system, with every token recording the source it came from. Figma variables are not shipped: they need a personal access token, so a judge could not run them.

## Run it

Requires Node 22 or later, and a Chromium build for Playwright (the extractor, the probes and the screenshots all run in a real browser). [JUDGE.md](JUDGE.md) opens with a five-minute tour: what to click, in what order, and what you should see.

```sh
npm install
npx playwright install chromium   # once per machine; npm install does not fetch it
# if npx is restricted (it fetches from the registry), use the local binary: ./node_modules/.bin/playwright install chromium
```

Then:

```sh
npm run demo            # the app and the full engine on ports of their own; prints the grid URL (15 to 30 s to start); Ctrl-C stops both and restores the generated library
npm run demo:open       # the same, and opens the grid page in the browser (npm run demo -- --open does the same)
npm run demo:heal       # the heal without a model: pass 1 of justinperea.com, then the accepted patches replayed through the real gate to 97 of 97 (about a minute)
npm run replay:nexus    # a replay of recorded model output, no keys: the replies the Fireworks model returned through Nexus in the recorded heal:live run go to the same gate in order (7 accepted, 3 refused, 2 without hunks, 96 of 97 green); each reply prints its served model, tokens and timing and links to its redacted transcript
npm run demo:mantine    # an outside library: Mantine (MIT) mounted in all ten rows, then its accepted patches replayed through the gate to 80 of 97 with 16 tiles accepted by policy.json and Button@motion red (about a minute)
npm run demo:radix      # a second outside library: Radix Themes (MIT) mounted in nine rows, then its accepted patches replayed through the gate to 94 of 97 with three motion tiles red (about a minute)
npm run demo:chakra     # a third outside library: Chakra UI (MIT) mounted in all ten rows, then its accepted patches replayed through the gate to 96 of 97 with Button@motion red (about two and a half minutes: Emotion styles at runtime)
npm run demo:storybook  # the generic Storybook adapter: all ten stories of the bundled sample kit mounted through Storybook's portable stories API, then their accepted patches replayed through the gate to 97 of 97 (about a minute and a half)
npm run demo:extract    # the judge path: no keys, no accounts. Serves the bundled demo site,
                        # starts the full engine and the app, extracts reference A, builds the
                        # system, generates the library, scores 97 tiles (19 red), replays the
                        # accepted heal patches through the gate (97 green), swaps the tokens to
                        # reference B and scores again (97 green). About 80 s; restores the files it wrote.
npm run demo:image      # an image through the same path: the owned mockup -> 137 tokens ->
                        # 10 components -> 97 tiles scored (78 green, 19 red); about 45 s,
                        # no keys; restores the files it wrote
npm run engine:full     # the engine daemon on 127.0.0.1:4317 (DEXTRACTOR_ENGINE_PORT to change):
                        # eight MCP tools, the gate, the heal rounds and the grid feed
npm run dev             # the app (showcase, screens, /grid) on 127.0.0.1:5173
npm run check:judge -- --core  # the fast judge path from a fresh clone in a scratch folder: install, build,
                        # demo:extract, replay:nexus, tests, check:storybook, npm run demo (13 steps, about five minutes plus npm install)
```

On the grid page, **Run** scores any public URL, and **Replay heal** replays the accepted patches for the library picked in the Library menu through the gate, in the browser, with no CLI and no Claude session: our library turns 20 red tiles to 97 of 97 green in about 15 s (7 accepted, 0 refused; a second press replays the same seven); Mantine mounts and ends at 80 of 97 with its 16 policy-accepted Badge and orders tiles amber, Button@motion red, and the policy reason listed under the matrix (10 accepted, 0 refused, about 50 s); Radix Themes, Chakra UI and the Storybook sample kit are in the same menu; **Restore** puts our pass-1 grid back. **Swap to goodmachines.ai** extracts goodmachines.ai and swaps its tokens onto the current library, which keeps its healed look files: the grid stays 97 of 97 green with 97 of 97 carried and 0 new failures in about 30 s, and the button then reads Swap to justinperea.com to swap back the same way. Every patch goes through `submit_patch` — the gate is the only path a patch takes.

With Claude Code, the checked-in `.mcp.json` registers the `dextractor` MCP server (a thin stdio adapter that forwards to the running engine). Start `npm run engine:full` first, then open `/?page=grid`: the Source field runs a whole pipeline from the page, and the fixer subagents heal what it finds.

## Run it on your own site

Type any public `http(s)` URL into the grid page after `npm run demo`, or run `npm run extract:site -- <url> <slug>`. The extractor checks robots.txt first and refuses when the file disallows the crawler; the grid page shows that refusal as a card. It measures one page load per source, not a crawl.

What it does not do yet: no login cookies, auth headers or browser session, so a site behind SSO or on a staging domain is refused, and no robots override for a domain you own; handling a team's credentials needs its own design.

`npm run crawl:site -- <url> <slug> --pages 4` reads the start page plus a few same-origin links that robots.txt allows, merges colours and type across pages by weight and writes `crawl.json` with each page it read. On vercel.com four pages took 46 s in all (44 s of page time) against 10 s for one, gave 47 measured tokens against 42, and scored the same 15 red of 85 on the 85-tile grid ([crawl-vercel.json](docs/runs/2026-12-15/known-sites/crawl-vercel.json), [other-sources.json](docs/runs/2026-12-15/known-sites/other-sources.json)).

`npm run check:tokens -- --base tokens.v1.json --head tokens.v2.json [--rows Button,Table]` is the token-regression gate for a team's token pipeline: it loads both DTCG files as the reference through the token-file route (colours, type sizes, spacing and corner-radius tokens), builds and scores the 97 tiles under each, prints every tile that regressed with its failed rules and the changed tokens behind it (the ones the row's look file references, or every token that changed when the tile fails on one its look file never names), and exits 1 on a regression. Two pairs ship under `spec/fixtures/tokens-source/`. The passing pair (`design-tokens.json` to `design-tokens-v2.json`, a pale brand primary) shows what the normalizer absorbs: it derives a readable label for the pale fill and only anchors measured neutrals within 0.04 OKLCH of a ramp step, so 15 red at both and exit 0 ([sample run](docs/runs/2026-12-16/check-tokens.txt)). The regressing pair (`design-tokens.json` to `design-tokens-regressed.json`, the body size token nudged from 16px to 15px) is a change a team could ship by accident: the normalizer anchors the md step to 15px, 16px leaves the scale, and every element inheriting the browser default 16px is flagged T1 off the scale — 64 tiles regress (52 newly red, 12 worse), `--ref-font-size-md: 16px → 15px` is named, and the gate exits 1 ([regression run](docs/runs/2026-12-16/check-tokens-regression.txt)).

## Bring your own components

Three widely used MIT component libraries are mounted in the grid rows under one adapter contract and healed against justinperea.com's tokens. Each keeps its own markup, classes and behaviour; the grid and the gate do the rest. A fourth row is the generic Storybook adapter on a bundled MIT sample kit: no adapter module, a CSF story per row (described below the bullets).

| Library | Rows | Red at pass 1 | After one heal round |
| --- | --- | --- | --- |
| Mantine 9.9.1 (MIT) | 10 of 10 | 97 of 97 | 80 of 97: nine rows green; Badge's 11 px, 700-weight type is Mantine's design and the gate freezes a component's type on the rest column (G5). `policy.json` accepts that deviation, so the grid shows those 16 tiles (their motion tiles included) as accepted, not red; Button@motion stays red (Mantine's loader span transitions inline in its own JS) |
| Radix Themes 3.3.0 (MIT) | 9 of 10 | 90 of 97 | 94 of 97, including our own Select's rtl patch; three motion tiles stay red (Radix's spinner leaves; its Switch thumb) |
| Chakra UI 3.38.0 (MIT) | 10 of 10 | 97 of 97 | 96 of 97 (20 patches accepted, 17 refused along the way; Button@motion stays red: Chakra's internal spinner) |
| Storybook sample kit 1.0.0 (MIT, bundled) | 10 of 10 | 97 of 97 | 97 of 97 (generic Storybook adapter: a CSF story per row, no adapter module; 10 patches accepted, 0 refused) |

- **Mantine** (`npm run adapter -- mount mantine`): all ten rows (Button, TextField, Checkbox, Switch, Badge, Select, Tabs, Card, Table, and an EmptyState composed from Mantine's Stack, Title and Text). The heal was 13 accepted patches and 3 refused, all three for widening the orders screen at 320 px; the no-model replay submits the 10 changed look files, one hunk each, and earlier heal rounds (rounds 27 and 28, 20 and 12 accepted) are listed in `docs/runs/README.md`. Logs: `docs/runs/2026-12-15/adapter/gate-screens.json` and `mantine-cleanup.json`; healed files in `docs/runs/2026-12-15/adapter/mantine-healed/` and `spec/fixtures/fixpack-mantine/`.
- **Radix Themes** (`npm run adapter -- mount radix`): nine rows (the same list, with an EmptyState composed from Flex, Heading and Text). Radix styles differently from Mantine: one theme wrapper and CSS variables, variants in `:where()`, every rule scoped to the wrapper or an `.rt-*` class, so its stylesheets load as is and a single local class overrides them. Logs: `docs/runs/2026-12-15/adapter/radix.json`; healed files in `docs/runs/2026-12-15/adapter/radix-healed/` and `spec/fixtures/fixpack-radix/`.
- **Why Radix's Select is not mounted:** Radix positions its open list with floating-ui viewport coordinates (a fixed wrapper with inline transforms), so the list leaves its tile in the grid. A look file cannot override inline positioning within the anti-cheat rules, so our own Base UI Select keeps that row.
- **Chakra UI** (`npm run adapter -- mount chakra`): all ten rows, Chakra's own EmptyState included. Chakra styles through Emotion at runtime, wrapped in cascade layers by default, so an unlayered rule in a look file still wins with a single local class; its preflight is scoped to the adapter's wrapper and its variables are emitted on each mounted root. One round through the gate took it from 85 of 85 red (total 1,296) to 85 of 85 green (total 0) on the 85-tile grid; on the 97-tile grid the replay accepts 10 patches and ends at 96 of 97 (Button@motion red). 20 patches were accepted and 17 refused along the way (a tone repaint frozen by the fidelity rule, an anti-cheat refusal on `-webkit-line-clamp: none`, no-improvement and tile-worse refusals). The healed look files pass the same hygiene checks (no doubled selectors, no Chakra generated class names, no position-based selectors, no `line-height: normal`; only layout resets such as `min-width: 0`). Logs: `docs/runs/2026-12-15/adapter/chakra.json` and `chakra-piece1.json`; healed files in `docs/runs/2026-12-15/adapter/chakra-healed/` and `spec/fixtures/fixpack-chakra/`, the adapter in `app/src/adapters/chakra/`. `npm run demo:chakra` replays it with no model: 10 accepted, 0 refused, 96 of 97 green.

`npm run adapter -- unmount` puts our rows back; it needs no engine running (it regenerates the library from the extraction, or restores the committed library when there is none). `npm run demo:mantine` (10 accepted, 0 refused, 80 of 97 green, 16 accepted by `policy.json`, Button@motion red), `npm run demo:radix` (10 accepted, 0 refused, 94 of 97 green, three motion tiles red), `npm run demo:chakra` (10 accepted, 0 refused, 96 of 97 green, Button@motion red) and `npm run demo:storybook` (10 accepted, 0 refused, 97 of 97: all ten mounted rows and both screens green) replay the healed libraries through the gate with no model.

How a row is mounted: the reference's tokens reach the library through an `--adapter-*` bridge in each look file (each a single `var()` of one of our tokens, the only custom-property shape the gate's AC11 allows), mapped onto the library's variables. Mantine's `classNames` and `attributes` props, and Radix's `className`, carry our part names onto the library's inner elements. Every healed look file is a single local class with reference tokens only: no doubled selectors, no library-generated class names, no position-based selectors. The healed Mantine library is [pull request #3](https://github.com/JustinPerea/dextractor-adapter-demo/pull/3) on the public demo repository [JustinPerea/dextractor-adapter-demo](https://github.com/JustinPerea/dextractor-adapter-demo) — made public on December 16 with the author's approval after a full-history scan found no secrets or private data — and its CI scores every pull request against the locked baseline. The same files are public under `docs/runs/2026-12-15/adapter/mantine-healed/`.

A further library needs its own adapter module written against the same contract (`adapter.json`, one `function.tsx` and `look.module.css` per row, a shared module with the provider and variable mapping). Three libraries are written: Mantine, Radix Themes and Chakra UI. The step-by-step guide is [docs/adapter-walkthrough.md](docs/adapter-walkthrough.md), worked through on a small public sample (rc-switch, MIT, in the Switch row): `npm run check:walkthrough` mounts it, scores the row at 42, submits the healed look file through the gate and checks the row at 0 from a fresh clone (log: [adapter/rcswitch-walkthrough.json](docs/runs/2026-12-15/adapter/rcswitch-walkthrough.json)).

**The generic Storybook adapter** (`app/src/adapters/storybook/`): a row can be a Storybook story instead of a hand-written wrapper. `adapter.json` maps each row to a CSF story file and export; `npm run adapter -- mount storybook` generates the row's `function.tsx` from that map, and one shared `StoryRow` composes the story with Storybook's portable stories API (`composeStories` from `@storybook/react`) and renders it with the row's props as args. The look file's classes reach the library through the same args: `className` is `.root`, `classNames` holds the part classes, and the row's marks (`data-component`, `data-variant`, `data-force-state`) ride in the args onto the library's own root element. The bundled sample kit (`app/src/adapters/storybook/kit/`, MIT, plain CSS with literal values, every selector in `:where()` so a look file's single local class wins) has stories for all ten rows: Button, Badge, TextField, Checkbox, Switch, Select, Tabs, Card, Table and EmptyState. `npm run check:storybook` mounts all ten stories and scores pass 1 at 97 red of 97 (the kit's literals are off the scale, its small buttons and controls are under the 24 px hit target, its focus rings are missing, its help and description text is 3.09:1, and in dark mode its literal text colours sit on the dark tile; log: [storybook-pass1.json](docs/runs/2026-12-16/storybook-pass1.json)). A team's own stories folder is mapped with `npm run adapter -- storybook <storiesDir>`: it copies the folder into `app/src/storybook/`, maps `<Row>.stories.tsx` exporting `Rest` to that row (or takes `--map map.json` with `{ "Row": { "file": "X.stories.tsx", "export": "Rest" } }`), takes a `looks/<Row>.css` in the folder as the row's look file, and writes `adapter.custom.json`; `npm run adapter -- mount storybook` then mounts those stories with no adapter module, and `npm run adapter -- storybook --reset` returns to the bundled kit. `npm run check:storybook-custom` runs it end to end on a bundled fixture of two stories: a real rc-switch 4.1.0 story for the Switch row (42 at rest, 12 at 200% zoom) and a composed Card row built from three local components in one story file — Card, a Pill and an Action button (17 at rest, 87 at 200% zoom, 57 in dark mode). Pass 1 is 34 of 97 red (the shipped pass-1 20 and the tiles of each mounted row; at 85 tiles it was 29 of 85); the fixture's `looks/Switch.css` and `looks/Card.css` are then submitted through the gate (2 accepted, 0 refused), both rows and the settings screen go to 0, and the grid returns to the shipped pass-1 15 red, the unmounted rows unchanged (log: [storybook-custom.json](docs/runs/2026-12-16/storybook-custom.json)). Ten healed look files (`spec/fixtures/fixpack-storybook/`) then go through the same gate: `npm run demo:storybook` mounts the stories, scores pass 1, replays the 10 accepted patches (0 refused) and checks all ten rows and both screens at 0 — 97 of 97 green ([log](docs/runs/2026-12-16/storybook-heal/run.json), [grid screenshot](docs/runs/2026-12-16/storybook-heal/grid.png)). G5 freezes the kit's Rest colours, type and radius, so the Badge keeps its pill colours, the Card keeps its outline surface, and the heal fixes their padding and gaps; the Card's dark-mode rule moves its title and body onto semantic tokens because its surface is the page's own.

`npm run adapter -- score <repoDir>` copies a team component's `look.module.css` into the library so the grid scores it, and `npm run adapter -- pr <owner/repo> --branch <name> --title <title>` opens a pull request with the healed file. That path scores a team's look file against our part classes; the whole-library path is above.

**The gate's no-regression rule** (G4) covers every screen that embeds a patched row, derived from the source: a patch that improves its row but worsens the orders or settings screen is refused. Under it our own heal's 7 patches are all still accepted, and Mantine's heal needed the order Table before Checkbox. Three probe fixes came out of the Mantine work, each a case where an outside library was read wrongly (text inside a transparent wrapper, a part that is not drawn, the label of a disabled control under WCAG 1.4.3). Our own library scores as before, and the gate suite is 59 of 59 ([gate-suite-59.txt](docs/runs/2026-12-16/gate-suite-59.txt)).

The rest of the commands:

```sh
npm run extract:site -- <url> <slug>   # website route: robots-gated dembrandt extraction -> tokens.json, tokens.css, DESIGN.md, screenshot
npm run extract:pdf -- <file.pdf> <slug>  # PDF route: a brand guide measured with pdf.js -> the same four artifacts
npm run extract:tokens -- <file.json> <slug>  # token-file route: a DTCG export (Figma variables, Style Dictionary)
npm run extract:image -- <image> <slug>  # image route: colours, corner radii, gaps, shadows and text-line bands measured from the pixels (--scale for a retina shot); type family/weight and component names abstain, or come from a vision pass (--vision-model auto, marked inferred); writes crops and an HTML report showing where each token came from
npm run demo:image -- [<image> <slug>]  # the image route end to end: extract:image -> generate:library -> run-grid, scored on the 97-tile grid (--record <dir> keeps run.json, grid.png, grid.html)
npm run merge:tokens -- <slug> <a> <b>  # merge route: several sources into one system, each token traced to its source
npm run crawl:site -- <url> <slug> --pages 4  # bounded crawl: the start page plus up to three same-origin links robots.txt allows
npm run make:brand-guide # rebuild the bundled sample brand guide PDF from its HTML source
npm run record:motion  # record the motion harness: one click, one animation, 60 fps
npm run extract:motion -- <video.mp4> <slug>   # measure duration and easing -> extractions/<slug>/motion.json
# then pass --motion extractions/<slug>/motion.json to extract:site or extract:pdf
npm run contact-sheet   # HTML/Markdown sheet of every extraction under extractions/
npm run grid            # score all 97 tiles, check determinism and recheck, write the grid data and screenshot (needs npm run dev running on 127.0.0.1:5173)
npm run check:fixtures  # every red rule fixture fails and every green one passes
npm run check:screens   # the two screens import only library parts; one main each; fixtures within slot limits
npm run check:motion    # every transition names the motion tokens, never a literal
npm run check:judge     # the judge path end to end in a scratch clone, as a pass/fail table (--remote clones GitHub); 21 steps
npm run check:judge -- --core  # the fast path: the 13 steps above that fit in about five minutes plus npm install (add --remote to clone GitHub)
npm run check:determinism # extract the same site twice and compare tokens and tiles (needs npm run engine:full and npm run dev running)
npm run check:roundtrip # starts the engine and calls the MCP `hello` tool through the stdio adapter
npm run check:thin-slice # starts the engine from a fresh workspace and proves the Button 200% heal loop through the gate
npm run check:walkthrough # the bring-your-own-repo walkthrough on a small public sample (rc-switch, MIT): mount, score, heal through the gate
npm run check:storybook # the generic Storybook adapter on the bundled sample kit: mount ten CSF stories, score pass 1, restore
npm run check:storybook-custom # a team's own stories folder (fixture: one rc-switch story, Switch row): map, mount, score, reset
npm run check:replay    # the Replay heal controls on the grid page: our library 20 red to 97 of 97 green (7 accepted), Mantine 80 of 97 with 16 amber policy-accepted tiles and Button@motion red (10 accepted), Restore back to 77 of 97
npm run check:swap      # Swap reference on the grid page: heal, swap to goodmachines.ai (97 of 97 carried, 0 new failures), swap back to justinperea.com
npm run policy -- check  # validate policy.json, print the accepted entries with reasons, list the tiles the current grid feed accepts
npm run check:tokens -- --base <v1.json> --head <v2.json>   # token-regression gate: score 97 tiles under two DTCG token files, exit 1 on a regression (bundled passing and regressing pairs under spec/fixtures/tokens-source/)
npm run bench:nexus     # the Nexus router on a fixer-shaped streaming request: firerouter, auto and nexus in paired rounds, by served model
npm run fix:nexus      # the Nexus router heals one look file from its real defect packet; the model's own hunks go through the gate (needs the Nexus profile key)
FIREWORKS_API_KEY=<your key> npm run heal:live  # optional live heal: a Fireworks model writes fresh fixer rounds from the real defect packets, refused patches and empty replies fed back to it, every patch through the gate (your own key; up to 3 rounds per row, 60k-token budget, at most about 30 cents; fails cleanly without a key)
npm run engine          # the thin piece-3 engine (Button only); kept for the thin-slice check
npm test
```

## Defect policy

A value the extractor did not measure is labelled `derived`, never `measured`. `npm run explain -- component.button.fill.primary` shows the reason_kind and provenance of any token, and the grid marks derived fills. A contrast failure on a derived fill belongs to the derivation, not to the reference site. Where dembrandt gives no button background (as on all four soak sites), the fill is the measured accent and the label is derived from that fill, so the pair is never reported as a defect of the site.

**Intentional deviations: `policy.json`.** A team can mark a known design choice as accepted instead of red. The file at the repo root names a component, the rules and properties accepted, and a written reason:

```json
{ "version": 1, "accepted": [
  { "component": "Badge", "rules": ["T1"], "properties": ["font-size", "font-weight"],
    "reason": "Mantine's Badge is 11px at weight 700 by design; the reference scale has neither, and the gate freezes Rest type, so a fixer cannot change it.",
    "decidedBy": "design systems", "decidedOn": "2026-12-16" }
] }
```

`npm run policy -- check` validates the file, prints each accepted entry with its reason, and lists the tiles in the current grid feed that the policy accepts (0 on the shipped feed; 16 — Badge and orders, their motion tiles included — after `npm run demo:mantine`). It exits 1 on an invalid file.

A waiver never hides a finding. The gate's score for the tile is unchanged; a tile is shown as **accepted** (amber, with the rule badge) only when every finding on it is covered, it is never counted green, and a tile with even one uncovered finding stays red. The grid lists each accepted entry with its reason under the matrix, adds an "Accepted by policy" counter when any tile is accepted, and re-reads the file on every feed write; a malformed file waives nothing and its error is shown on the grid. The bundled entry is Mantine's Badge: `npm run demo:mantine` reports 16 tiles accepted by `policy.json` (Badge and the orders screen that renders it, 2 T1 findings each, including their motion tiles) and exits nonzero if the policy stops covering them ([log](docs/runs/2026-12-16/policy-mantine/run.json), [grid screenshot](docs/runs/2026-12-16/policy-mantine/grid.png)). The shipped justinperea.com library has no tile matching the entry (its Badge fails H4 in dark mode, not T1 type), so it is unaffected: 15 red, 0 accepted by policy.

## Layout

| Folder | What it holds |
|---|---|
| `engine/` | The engine daemon: Playwright pages, probes, scores, the gate, the grid feed |
| `mcp/` | The stdio MCP adapter each Claude Code process spawns |
| `shared/` | The engine and adapter contract, and the `policy.json` matcher |
| `generator/` | Normalizer, website route (robots gate), recipes and the component generator |
| `app/` | Vite + React app: showcase, two screens, the grid UI |
| `app/src/adapters/` | The adapter for outside libraries (Mantine, Radix Themes, Chakra UI): the contract, the token bridge and one folder per row |
| `scripts/` | `demo:extract` (the judge path: extract, score, heal, swap), `demo:image` (image -> tokens -> library -> grid), `demo:heal`, `demo:mantine`, `demo:radix`, `demo:chakra`, `extract:site`, `extract:image`, `adapter`, `contact-sheet`, `bench:nexus` and repo checks |
| `extractions/` | Per-source extraction output (website, image, PDF, tokens, video; gitignored) |
| `workspace/` | Generated tokens and component files, written only by the engine (not committed) |

See `ARCHITECTURE.md` for how the pieces fit.

## Prior work and AI assistance

Dextractor was started on December 14, 2026, in a new repository, and every line of its code was written during the buildathon with Claude Code under `nexus claude` (Nexus Auto, open and closed models). Nothing before that date contains code, schemas or fixtures. The build plan in `docs/plan.md` was written before Dec 14 as planning only.

Two agents outside Nexus helped as read-only planners and reviewers: Prime wrote the build plan and read results during the week, and Neon reviewed the plan, the scoring spec, the gate and the submission (`docs/reviews/`). Neither wrote code in the repository; all code, fixtures, run logs and video were produced during the buildathon under `nexus claude`, and any review subagents that read code ran inside the Nexus-connected profile.

It borrows ideas, not code, from my own earlier project design-agent (private, Nov-Dec 2026), a brand and design layer for agents. The ideas are: the model of a component as a function plus a look made of visible pieces; slots with machine-checkable limits that the product sets itself; reasons stored in DTCG `$description` and `$extensions`; color roles that name the roles they sit on, for contrast pairs; spring tokens and how their settle time is measured; and a set of UI lint rules whose thresholds come from WCAG 2.2. The default motion springs are the ones on design.justinperea.com. The image route follows the measure-or-abstain rule from my earlier screenshot-token prototype, ui-lab. Plan section 4 has the full statement and the concept-by-concept table.

## Third-party

What the shipped code imports or calls, with its license:

| Package or tool | License | Used for |
|---|---|---|
| dembrandt | MIT | Website measurement: colors, type, spacing, component geometry |
| `@google/design.md` | Apache-2.0 | The DESIGN.md format and its lint |
| Base UI (`@base-ui/react`) | MIT | Component behavior (Select, Checkbox, Switch, Tabs, Field, Input) |
| Mantine (`@mantine/core`, `@mantine/hooks`) | MIT | An outside library the adapter mounts in all ten grid rows (bring your own components) |
| Radix Themes (`@radix-ui/themes`) | MIT | An outside library the adapter mounts in nine grid rows |
| Chakra UI (`@chakra-ui/react`) | MIT | An outside library the adapter mounts in all ten grid rows |
| Emotion (`@emotion/react`) | MIT | Chakra UI's runtime style engine (a peer dependency) |
| `@storybook/react`, `storybook` | MIT | Storybook's portable stories API (`composeStories`), which the generic Storybook adapter uses to render a story outside Storybook |
| React, `react-dom` | MIT | The app |
| Vite, `@vitejs/plugin-react` | MIT | Dev server and build |
| Playwright | Apache-2.0 | Extraction, probes, screenshots, video capture |
| pdfjs-dist (pdf.js) | Apache-2.0 | The PDF brand-guide route |
| `@modelcontextprotocol/sdk` | MIT | The MCP adapter and server |
| culori | MIT | OKLCH, WCAG contrast, ΔE2000 |
| pixelmatch | ISC | Per-instance pixel diff in the gate |
| pngjs | MIT | Reading and writing PNGs for that diff |
| postcss | MIT | Anti-cheat: parsing every changed declaration |
| ajv, ajv-formats | MIT | Schema validation for tokens, manifests and fixtures |
| yaml | ISC | Front-matter and fixture parsing |
| zod | MIT | Tool input schemas in the MCP adapter |
| tsx | MIT | Running TypeScript without a build step |
| ffmpeg | LGPL/GPL, called as a binary | Assembling the video |
| TypeScript | Apache-2.0 | Types and typechecking |

The plan's section 4 lists the same set with the reasoning for each.
