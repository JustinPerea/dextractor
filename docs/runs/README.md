# Run logs: where every number comes from

Each figure in the README and the overview page traces to a file here or is printed by a command; the gaps are listed under What is not logged here. The logs are the engine's own output, written during the runs on December 15, 2026.

## Pass 1: the first build of each site, before any heal

| Site | Red of 85 | File |
| --- | --- | --- |
| justinperea.com | 15 | `2026-12-15/pass1-justinperea.json` |
| goodmachines.ai | 14 | `2026-12-15/pass1-goodmachines.json` |
| gov.uk | 15 | `2026-12-15/pass1-govuk.json` |
| wikipedia.org | 15 | `2026-12-15/pass1-wikipedia.json` |
| linear.app | 16 | `2026-12-15/known-sites/linear-app.json` |
| stripe.com | 14 | `2026-12-15/known-sites/stripe.json` |
| vercel.com | 15 | `2026-12-15/known-sites/vercel.json` |
| github.com | 15 | `2026-12-15/known-sites/github.json` |
| developer.mozilla.org | 15 | `2026-12-15/known-sites/mdn.json` |
| figma.com | 14 | `2026-12-15/known-sites/figma.json` |
| caniuse.com | 15 | `2026-12-15/known-sites/caniuse.json` |
| excalidraw.com | 15 | `2026-12-15/known-sites/robustness.json` |
| supabase.com | 16 after the weight fix (79 before) | `2026-12-15/known-sites/robustness.json` |

The bundled demo site that `npm run demo:extract` scores shows 14 red of 85 at pass 1 and 85 of 85 after the heal it replays (6 patches accepted) and again after the swap; it is a different site from any row above, its output is printed by the command itself, and its heal is recorded in `2026-12-15/known-sites/other-sources.json` (`demoSite`).

The other sources (picture, vision read, merge, clip, token file, brand-guide PDF) are scored in `2026-12-15/known-sites/other-sources.json`, the bounded crawl of vercel.com in `2026-12-15/known-sites/crawl-vercel.json` (with its score in `other-sources.json`), and the swap pairs are in `2026-12-15/known-sites/swap-pairs.json`.

The measured, derived and default shares per source are counted from the extraction artifacts in `2026-12-15/provenance-shares.json`. The first four known-site logs (linear.app, stripe.com, vercel.com, github.com) record 136 tokens, the count when those heals ran; one weight token was added afterwards, so the current extraction yields 137 (`2026-12-15/stage-timings.json`).

The fixer-shaped streaming benchmark of the Nexus router (`npm run bench:nexus`) is `2026-12-16/bench-nexus.json` (round 36: `firerouter` and `auto`, six rounds) and `2026-12-16/bench-nexus-paired.json` (round 41: `firerouter`, `auto` and `nexus`, eight rounds in rotating order, paired within each round by served model: `glm-5p3` 93 tok/s over 18 requests, `deepseek-v4p1-flash-1214-ultrafast` 968 tok/s over 6). The router's own hunks through the gate (`npm run fix:nexus`: served `glm-5p3`, one hunk, accepted, red tiles 15 → 13) is `2026-12-16/fix-nexus.json`. Speed (wall-clock per stage, and the Fireworks fixer turns) is in `speed.md`; the per-stage timings behind it are `2026-12-15/stage-timings.json`, the Nexus usage snapshot is `2026-12-15/nexus-split.json`, and the Ultra-fast tokens-per-second measurement is `2026-12-15/ultrafast-measurement.json`.

## The heal on justinperea.com (the run in the video)

| Number | Value | File |
| --- | --- | --- |
| Tiles green at the end | 85 of 85 | `2026-12-15/film-heal-A-grid.json` (`summary`) |
| Patches accepted | 7 | `2026-12-15/film-heal-A-round-end.json` |
| Patches refused | 8 | `2026-12-15/film-heal-A-grid.json` (events with `accepted: false`) |
| Files restored | 3 | `2026-12-15/film-heal-A-round-end.json` (`reverted`) |
| Fixer turns, by model | 29 assistant messages (70 transcript lines), all `deepseek-v4p1-flash-1017-ultrafast` | `2026-12-15/film-heal-A-attribution.json` (`transcriptTotals`), `film-heal-A-model-mix.json` (with its correction) |
| Main-session turns during the same window | 19 assistant messages (32 transcript lines), all `claude-opus-5-5` | `2026-12-15/film-heal-A-main-session.json` (with its correction) |
| Each gate decision and the model that wrote it | 15 decisions: 7 accepted, 8 refused, all `deepseek-v4p1-flash-1017-ultrafast` | `2026-12-15/film-heal-A-attribution.json` (`npm run attribute:patches`) |
| Median recheck | 900 ms | `2026-12-15/film-heal-A-grid.json` (`summary.medianRecheckMs`) |

The 56 seconds from 15 red to 85 green is the span the video states; the round-end log carries the before and after counts.

## Swaps

| Run | Result | File |
| --- | --- | --- |
| justinperea to goodmachines | 85 of 85 carried, 0 new failures, 0 fixes | `2026-12-15/swap-A-to-B.json` |
| goodmachines back to justinperea | 85 of 85, 0 new failures | `2026-12-15/swap-B-to-A.json` |
| the same pair, filmed | same numbers | `2026-12-15/film-swap-A-to-B.json`, `film-swap-B-to-A.json` |
| github.com to linear.app | 85 of 85 carried, 0 fixes | `2026-12-15/known-sites/` (github heal) and the overview page |
| stripe.com to vercel.com | 84 of 85 carried, one patch to 85 | `2026-12-15/known-sites/` |
| Mantine on the grid, five rows (round 25) | 53 of 85 red against 15; unmapped rows unchanged (its label-contrast finding was Mantine's default blue, corrected in round 26) | `2026-12-15/adapter/mantine-piece1.json` |
| Mantine on the grid, all ten rows (round 26) | 85 of 85 red, total 1,073 against 536; remaining hard findings are Mantine's design | `2026-12-15/adapter/mantine-piece2.json` |
| Mantine healed (round 27) | 85 red to 71 of 85 green, total 28; 20 accepted, 11 refused (an earlier run, superseded by rounds 28 and 29); Badge not healed (Mantine's type, G5) | `2026-12-15/adapter/mantine-piece3.json` |
| Radix Themes (MIT) mounted in nine rows and healed (round 31) | 79 of 85 red to 85 of 85 green; Select not mounted (Radix positions its list outside its tile); `demo:radix` replays it | `2026-12-15/adapter/radix.json`, `adapter/radix-healed/` |
| Chakra UI (MIT) mounted in all ten rows (round 33, piece 1) | 85 of 85 red unhealed, total 1,296; Emotion styles are layered, so a single local class overrides them | `2026-12-15/adapter/chakra-piece1.json` |
| The bring-your-own-repo walkthrough on rc-switch (MIT), Switch row (round 37) | mounted: 7 of 7 tiles red, rest 42; heal accepted (2 accepted, 4 refused); row 0 of 7 tiles red; `npm run check:walkthrough` replays it from a fresh clone | `2026-12-15/adapter/rcswitch-walkthrough.json` |
| Token-regression gate on the bundled token pair (round 40) | 15 red at base, 15 at head, no tile regressed (the normalizer absorbs a pale brand primary) | `2026-12-16/check-tokens.txt` |
| Token-regression gate on the regressing pair (round 41) | body size token 16px → 15px: 15 red at base, 67 at head, 64 tiles regressed (52 newly red, 12 worse), `--ref-font-size-md: 16px → 15px` named, exit 1 | `2026-12-16/check-tokens-regression.txt` |
| Generic Storybook adapter, pass 1 on the bundled sample kit, all ten rows (round 43, piece 1; supersedes the 5-row round-42 run) | 10 CSF stories mounted via Storybook's portable stories API: 85 red of 85 (Button 44, Badge 2, TextField 23, Checkbox 64, Switch 45, Select 13, Tabs 13, Card 2, Table 35, EmptyState 4 at rest) | `2026-12-16/storybook-pass1.json` |
| Generic Storybook adapter, heal replay on the sample kit, all ten rows (round 43, piece 1; supersedes the 5-row round-42 run) | pass 1 85 red → 10 patches accepted, 0 refused → 85 of 85 green | `2026-12-16/storybook-heal/run.json`, `storybook-heal/grid.png` |
| Bring-your-own Storybook folder (round 45 piece e; composed story round 46 piece 2; healed through the gate round 47 piece 4) | spec/fixtures/storybook-custom: Switch.stories.tsx (rc-switch 4.1.0 MIT) and Card.stories.tsx (composed Card + Pill + Action, fixture.css), looks/Switch.css and looks/Card.css travel with the folder; mapped, mounted, pass 1 29 of 85 red (Switch 42/12; Card 17/87/57), then 2 patches accepted, 0 refused: Switch and Card rows and the settings screen 0, grid back at the shipped pass-1 15 red | `2026-12-16/storybook-custom.json` |
| Red our generator did not make (round 49, piece 2) | unmodified Mantine 9.9.1 (85 of 85 red, 58 hard-rule findings), Radix Themes 3.3.0 (79 of 85, 146 hard), Chakra UI 3.38.0 (85 of 85, 96 hard) and rc-switch 4.1.0 (Switch row 42 at rest, H7 44x22 + H6) scored against justinperea.com's tokens; healed through the gate: 10/10/10 and 1 accepted, 0 refused; after 71 of 85 (14 Badge T1 accepted by policy), 85 of 85, 85 of 85, 0 of 7 | `2026-12-16/third-party-red.json` |
| extract:image on the owned mockup, pixels only (round 51, piece 1a) | colours, corner radii 8/12/16 px, gaps 28/40/100 px, one soft shadow and the button (49 px tall, 20x24 padding, fill #2456d6, label #ffffff) and pill (radius 16, fill #e6efff) measured from pixels; 137 tokens, 29 measured; crops + HTML report | `2026-12-16/image-extract.json`, `2026-12-16/image-mockup/` |
| extract:image --vision-model auto on the owned mockup (round 51, piece 1b) | a Fireworks vision model through Nexus (served deepseek-v4p1-flash-1214-ultrafast, 129 in / 2,698 out tokens, 4.7 s) named the card, badge and button with near-exact bboxes: 3 claims pixel-checked, 0 dropped; type scale, radii and spacing became 14 inferred tokens; 29 measured | `2026-12-16/image-vision/` |
| `demo:image` on the owned mockup: image -> tokens -> generated library -> grid | one command, no keys: `extract:image` measures 137 tokens (29 measured) from the mockup's pixels, `generate:library` writes ten components and two screens, `run-grid` scores 85 tiles in Chromium: 71 green, 14 red (Checkbox 7 tiles H7; TextField and Tabs at 200% zoom; Button, TextField and Select in RTL; Badge and orders in dark mode), deterministic, median recheck 524 ms, 40 s; tree restored | `2026-12-16/image-grid/run.json`, `image-grid/grid.png`, `image-grid/grid.html` |
| `demo:image --vision-model auto` live on the owned mockup (round 53, piece 3) | keyed through the Nexus profile's Fireworks route (the key is never printed or logged): served deepseek-v4p1-flash-1214-ultrafast, 495 in / 987 out tokens, 7.3 s; 3 claims pixel-checked, 0 dropped; 14 inferred tokens beside 29 measured; ten components; 97 tiles scored: 77 green, 20 red (Card@zoom200 red on the inferred radii), deterministic, median recheck 575 ms, 51 s; tree restored | `2026-12-16/image-vision-grid/` (`run.json`, `vision-read.json`, `report.html`, `grid.png`, `grid.html`) |
| `demo:image` on three CC0 real-world designs (round 53, piece 4) | `spec/fixtures/real-designs/` (each folder's `SOURCE.md` records creator, source page and license): Wikidata UI mockup by Denny Vrandecic, CC0 1.0, a letterboxed flat UI screenshot: 18 measured, 22 regions (grey table rows, dropdown rows, tabs, logo bands; radii 3-9 px), 11 text bands, 8 gaps; app-design photo by prduman, CC0 1.0: 8 measured, 5 small solid patches, none named card, button or pill; Business Card photo by Dennis S. Hurd, CC0 1.0: 9 measured, 0 regions (abstains on geometry); each 137 tokens -> ten components -> 97 tiles scored: 77 green, 20 red, deterministic, 43-45 s, tree restored. Fixes these runs found: the region background is the modal colour of the top and bottom rows (a letterboxed screenshot no longer turns the whole page into one region that hides every element), edge-to-edge bars are not regions, and patches filling less than 60% of their bounding box (photograph texture) are not regions | `2026-12-16/image-real-designs/wikidata-ui-mockup/`, `image-real-designs/app-design/`, `image-real-designs/business-card/` |
| `demo:image --vision-model auto` live on the Wikidata UI mockup (round 53, piece 4) | served deepseek-v4p1-flash-1214-ultrafast, 129 in / 3,689 out tokens, 5.8 s: 10 claims pixel-checked, 0 dropped (6 tabs, the search input, 2 tables and the title; family guess Arial; type scale 12-36 px; radii 2/4/6 px; spacing 4-40 px), 17 inferred tokens beside 18 measured; 97 tiles scored: 78 green, 19 red, deterministic, 49 s. The first attempt hit max_tokens at 4096 inside the model's thinking block with no text reply; the request now allows 16,384 | `2026-12-16/image-real-designs/wikidata-ui-mockup/vision/` (`run.json`, `vision-read.json`, `report.html`, `grid.png`, `grid.html`) |
| `demo:image` on the owned mockup with the fidelity view and design sheet (rounds 54-55) | 137 tokens (29 measured; flat background, 0 glows; the skeleton mockup's solid bars are not glyphs, so type abstains); the design sheet puts palette, type scale, radii, spacing, shadows and glows and components on one page, each value marked measured or inferred with links to its crops; the fidelity view renders all 10 generated components at rest beside the measured crops they came from (Button, Badge, Card) and the source thumbnail; 97 tiles scored: 78 green, 19 red, deterministic, tree restored | `2026-12-16/image-fidelity/` (`run.json`, `design-sheet.html`, `report.html`, `fidelity.html`, `fidelity/`, `crops/`, `grid.png`, `grid.html`) |
| `demo:image` on the owned dark glass mockup (round 55; replaces three third-party dark screenshots removed for license reasons) | `spec/fixtures/dark-designs/owned-glass/` — drawn by this repository (`make-glass.mjs`, MIT; `SOURCE.md` records it): dark vertical gradient background measured (top #0e1620, bottom #1b2b3b, luma 31 -> dark), 4 regions: the translucent glass card 419x303 r=8 found by its edge (2 px highlight border and rounded corners; its fill is a blend over the gradient and glow blob, so no flat fill), its dark inset panel and green pill kept inside, and the green button with a measured soft glow `0 0 12px rgba(26, 99, 65, 0.38)`; type abstains on the solid bars; 137 tokens (14 measured) -> ten components -> 97 tiles scored: 64 green, 33 red (Badge and orders H4 contrast from this dark source's accent), deterministic, design sheet and fidelity view written, tree restored. The three removed screenshots (VisionOS app and App Store, Uniswap) were CC0-tagged on Wikimedia Commons as "own work" but show Apple's and Uniswap's designs, which those companies did not license; their fixtures, runs and any picture of them were removed. Fixes: glass cards are segmented by their edge (long straight steps on four sides of a rounded rectangle, highlight border or brightness step, interior texture limit, abstains when the edge is not clear); background band drop now checks contrast so crisp blocks that match a stop stay | `2026-12-16/image-dark-designs/owned-glass/` (`run.json`, `design-sheet.html`, `report.html`, `fidelity.html`, `crops/`, `grid.png`) |
| Live heal, looping rounds, one recorded run (round 50, piece 1; prompt with the gate's pairing and G5 rules in piece 2) | `npm run heal:live` with the author's own key through the Nexus router alias `auto`, up to 3 rounds per row, 60,000-token budget: round 1 6 calls, 5 accepted (Button 15 → 13, TextField 13 → 12, Tabs 12 → 11, Select 11 → 10, Badge 10 → 8), 1 refused (Checkbox UNPAIRED_FORCE_STATE), grid 77 green 8 red; round 2 Checkbox retried with the refusal reason and accepted (8 → 1), TextField retried and accepted (1 → 0): 85 of 85 green, stopped on grid green; 7 accepted, 1 refused, 0 without hunks, 8 calls, 32,616 in / 7,003 out tokens (39,619 of 60,000), about $0.073 | `2026-12-16/heal-live.json` |
| A second fresh-context judge's review (round 50, piece 2) | Opus at medium effort, same ten-minute brief and fresh clone, not told what changed or shown the first review: five weakest points (Nexus not visible to a judge; generator-sourced defects; model-driven heals not reaching green and the end-card number; video and favorite-feature line not checkable from the repo; docs overwhelming and internal files public); all five of the first review's findings still raised in some form | `2026-12-16/judge-review-opus-2.md` |
| A fresh-context judge's review (round 48, piece 1) | Opus at medium effort, given only the public repo URL, the buildathon criteria and ten minutes from a fresh clone: five weakest points with where it saw each (generator-sourced defects; Nexus not visible to a judge; the end-card turn count; long and contradictory docs; claims not matched on GitHub) | `2026-12-16/judge-review-opus.md` |
| Swap reference on the grid page (round 47, piece 2) | browser: Replay heal 85 of 85 (6 accepted, 12.2 s); Swap to goodmachines.ai 85 of 85 carried, 0 new failures, 28.2 s, reference goodmachines; Swap back to justinperea.com 85 of 85 carried, 28.1 s | `2026-12-16/swap-grid/run.json`, `swap-grid/grid-swap.png` |
| Replay heal on the grid page (round 45 piece d; library picker in round 46 piece 3) | browser: our library 15 red → 6 accepted, 0 refused, 85 of 85 green in ~11 s, second press replays the same six; Mantine mounts and 10 accepted, 0 refused → 71 of 85 green, 14 tiles amber accepted by policy.json (policy panel lists Badge T1), ~36 s; Restore → 70 of 85 green, 15 red, adapter gone | `2026-12-16/replay-heal/run.json`, `replay-heal/grid.png`, `replay-heal/grid-mantine.png` |
| Fresh-clone judge walkthrough of the README (round 44, piece 2) | every Run it command and the main rest-of-commands run from a fresh clone with times (demo 15 s to the grid URL, grid Run 27.7 s, demo:heal 53 s, demo:mantine 83 s, demo:radix 81 s, demo:chakra 149 s, demo:storybook 76 s, demo:extract 71 s, extract:site 13 s, npm test 9 s, grid 37 s, check:tokens 48/49 s); stalls found: unmount needed the engine, a dirty tree broke later demos' restore | `2026-12-16/fresh-clone-walkthrough.json` |
| policy.json on the Mantine grid (round 41) | 71 green, 14 red tiles all accepted by policy (Badge and orders, 2 T1 findings each); grid shows them amber with the reason; shipped justinperea feed unaffected (15 red, 0 accepted) | `2026-12-16/policy-mantine/run.json`, `policy-mantine/grid.png` |
| Paired streaming comparison of the Nexus router (round 41) | 8 rounds × 3 aliases, 24 requests; by served model `glm-5p3` 93 tok/s (n=18) and `deepseek-v4p1-flash-1214-ultrafast` 968 tok/s (n=6); same-model alias pairs 0.91× to 1.05× | `2026-12-16/bench-nexus-paired.json` |
| Chakra UI healed through the gate (round 34) | 85 of 85 red to 85 of 85 green (total 0); 20 accepted, 17 refused; hygiene clean; `demo:chakra` replays it | `2026-12-15/adapter/chakra.json`, `adapter/chakra-healed/` |
| G4 scopes the screens; Mantine re-healed under it (round 29, the run behind the README's Mantine row) | 13 accepted, 3 refused (orders@w320), 71 of 85 green; the replay submits the 10 changed look files; our heal 6 of 6 | `2026-12-15/adapter/gate-screens.json` |
| Mantine re-healed with clean patches (round 28) | 85 red to 71 of 85 green, total 28; 12 accepted patches in the final files, 0 refused; no doubled selectors, literals or generated class names; PR #3 on the demo repo | `2026-12-15/adapter/mantine-cleanup.json`, `adapter/mantine-healed/` |

## Known sites, second round

`2026-12-15/known-sites/second-round.json`: a later from-scratch re-heal of stripe.com and github.com (7 and 6 accepted, 0 restored), separate from the first runs in `known-sites/stripe.json` and `github.json`; after each reached 85 of 85 in round one, a second round returned an empty file list on both.

## The soak

`2026-12-15/soak/`: ten replays each on justinperea.com (`soak_jp_1..10.txt`) and goodmachines.ai (`soak_gm_1..10.txt`), then three each on gov.uk (`soak3_govuk_*`) and wikipedia.org (`soak3_wikipedia_*`) after the Card fix those two sites exposed. Every replay is 85 of 85.

The 7-second refusal clip on the overview page (`docs/assets/refusal-clip.mp4`) is `2026-12-15/refusal-clip.json` (source take, timecodes, the refusal event it shows).

## The gate

`2026-12-16/gate-suite-59.txt`: the adversarial suite, 59 cases (the anti-cheat cases, the G4 screen-scope fixtures, the live tool checks, and the AC10 token-name case); 59 of 59 pass. `2026-12-15/gate-suite-58.txt` is the earlier 58-case run. `2026-12-15/gate-suite-51.txt` is the earlier 51-case run from before the adapter and G4 additions.

## What is not logged here

- The heals of the known sites are summarised in `2026-12-15/known-sites/*.json` (red before and after, accepted, restored), not stored as full event logs.
- A picture's pass-1 score is logged by `npm run demo:image` (`2026-12-16/image-grid/run.json`); a clip, a PDF and a token file produce tokens only, and their scores are printed by the commands that run them.
- The vision read of the stripe screenshot is `spec/fixtures/stripe/vision.json`; its comparison with stripe.com's computed styles is in `implementation-notes.md` under round 5.
