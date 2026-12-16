# Improvement queue (working notes, Dec 15-16, 2026 — kept for audit)

Ranked by what raises the Indie criteria most: verified Nexus use, originality, ambition, and a project that works end to end. Each entry says what it costs and how it is checked. The judge path (fresh clone, `npm ci`, `npx playwright install chromium`, `npm run demo:extract`, `engine:full`) must pass after every piece, and main stays shippable.

These are the build's working notes, written round by round and kept in the repository for audit; status lines below describe the moment each entry was written.

## 1. Close the linear.app gap (end to end) — DONE (`e8a0037`)

linear.app stopped at 70 of 85 because our normalizer kept a white-on-white measured button pair. The repair landed (`1526733`) and its first build is 16 red instead of 29, but no heal has run on the repaired code. Re-extract, regenerate and heal it once, so all four known sites reach 85 of 85 and the page's odd row goes away.

- Cost: one extraction, one generation, one heal round (about 6 fixers, 40 to 70 turns).
- Check: 85 of 85, logs updated, page redeployed.
- Raises: works end to end, and removes the one row a judge would stop on.

## 2. Score only the patched component per patch — DROPPED after reading the code (probe cost is per page, the fixer turns are the real cost)

Every patch currently re-scores all 85 tiles before it is accepted. Most of that work cannot change: a Button patch cannot move a Tabs tile except by regression, and regressions are what G4 is for. Score the patched component's tiles plus the tiles it touched last time, and run the full 85 at round end and on any refusal.

- Cost: engine work, no model calls.
- Check: the adversarial suite still refuses what it refused before; a full round on justinperea still reaches 85; median recheck falls.
- Raises: speed (the video's "85 in 56 s" gets better) and Nexus use (fewer fixer turns waiting on the gate).

## 3. Cut fixer turns with a better defect packet (Nexus use) — DONE (`b2ca120`) — DONE (`b2ca120`)

Checkbox took 22 turns on stripe.com and 16 on github.com, mostly rediscovering that a forced disabled state needs a real `:disabled` counterpart. The packet should carry that rule as a worked example, with the accepted selector shape from a healed file.

- Cost: prompt and packet work, no model calls; verified by turn counts on the next heal.
- Check: the next round's fixer turns per file drop, and refusals of the `UNPAIRED_FORCE_STATE` kind stop repeating.
- Raises: Nexus use (turns are the metered resource) and heal speed.

## 4. One command for a judge (works end to end) — DONE (`5b586df`), plus the engine-URL fix the test found (`190d486`)

`npm run demo:extract` runs the pipeline headless, but the grid page needs the engine and the app started by hand. Add `npm run demo` that starts both on their own ports, opens the grid page, and prints the URL, plus a short `JUDGE.md` that says what to look at in 60 seconds.

- Cost: script and docs, no model calls.
- Check: fresh clone, `npm run demo`, page loads and a Run completes.
- Raises: end to end, and the odds a judge sees the product instead of a README.

## 5. PDF brand guide as a source (originality) — DONE

The plan's stretch list has a PDF brand guide: read a brand's guideline PDF, pull colors and type into tokens with the same provenance rules, and run the same grid. It is the most legible originality win left, because every judge has seen a brand guide.

- Cost: pdf.js, a text and color extractor, a bundled sample PDF, tests. No model calls for the extraction itself.
- Check: the sample PDF yields tokens with measured provenance; the grid runs on them; `demo:extract` gains a `--pdf` path or a second demo command.
- Raises: originality and ambition. Risk: scope. Timebox it; ship only if the grid runs on the result.

## 6. Motion tokens from a screen recording (originality, highest risk) — DONE

The plan's video source: measure durations and easing from a recorded interaction and emit motion tokens. Original, but a measurement pipeline of its own, and the grid has no column for motion today.

- Cost: high. Only if 5 lands early and credits allow.
- Raises: ambition. Risk: half-built at the deadline.

## 7. Figma source (skip)

Needs a personal access token, so a judge cannot run it and it cannot go in the repo. The plan already marks it as a source that ships only if it is real. Not worth the risk.

## 8. Dialog and Toast components (skip this week)

Two more components would change the 85-tile grid, the video, and every number on the page. Ambition without enough time to re-prove the whole matrix.

## Status, 2026-12-15

Done: 1, 3, 4, the engine-URL fix, 5 (PDF source) and 6 (motion tokens). Dropped: 2, 7, 8. Next round is below. The judge path (fresh clone, npm ci, demo:extract, engine:full) was re-run and passes after each commit. Nexus at this point: 1,571 requests, 1,457 Fireworks-served; Prime read the dashboard at 10:50 ET: Pro pass 25% used, session window 30%, 8 days left.

## Order of work

1 → 2 → 3 → 4, then 5 if the week allows. Each lands as its own commit with the judge path re-run, and a short report to Prime every two or three pieces (with the Fireworks request count and a still when something visible changed).

## Round 2 (after the first queue emptied)

Ranked the same way. Nothing here re-proves the 85-tile grid unless it has to.

1. **Motion reaches the components, and a check that it does** — DONE (`6913ba8`). The column was dropped for the cheaper, stronger version: the standard easing is always emitted (measured or the CSS ease-out default), the recipes name both motion tokens, and `npm run check:motion` fails on any literal duration or easing in the library. A column would have renumbered the whole grid and every published number days before submission.
2. **Heal quality on the known sites, second pass** — DONE (`docs/runs/2026-12-15/known-sites/second-round.json`). Three of four reached 85 in one round; the second round on linear.app took 7 patches and 4 restores. Run a second round on stripe.com and github.com and count what a second round finds. Cost: two heal rounds. Raises: evidence that the heal converges.
3. **The judge's first five minutes** — DONE (intro card on the grid page, `demo --open`). `npm run demo` prints URLs; add a one-screen "what you are looking at" overlay to the grid page on first load, and a `--open` flag that opens the browser. Cost: small UI work. Raises: end to end.
4. **More source types through the full loop** — DONE (DTCG token JSON route). The PDF route is one; a design-token JSON (W3C DTCG export from Figma or Style Dictionary) is the next cheapest real input and every judge has one. Cost: an adapter and a fixture. Raises: originality, breadth.
5. **The video's story.** The cut is 109 s and its middle is a grid filling in. A second cut that leads with the four-site table and the PDF source would show range in 60 s. Cost: a render, no model calls. Raises: how the work reads to a judge.
6. **Figma (still skip).** Needs a personal token; a judge cannot run it.

## Round 3 (round 2 emptied on Dec 15)

Evidence from round 2 worth keeping: the fixer packet's four worked examples cut the turns per file. Checkbox needed 13 to 22 turns before (stripe.com 22, github.com 16); in this batch it took 3 turns on stripe.com and 4 on github.com, and the only refusals were the first `UNPAIRED_FORCE_STATE` attempts that the example now answers. Total turns per site fell by roughly half.

1. **`npm run check:judge`** — DONE (`npm run check:judge`: 7 of 7 steps in about 80 s). One command that runs the judge path end to end in a scratch clone (npm ci, demo:extract, check:motion, tests) and prints a pass/fail table, so the "judge path passes after every piece" rule is a script instead of a habit. Cost: a script; no model calls.
2. **A second swap pair** — DONE: stripe.com healed (7 patches) then swapped to vercel.com carried 84 of 85; the one that broke (Button@zoom200) took one patch, and the library was 85 of 85 again. The swap has only been shown on justinperea.com to goodmachines.ai. Run stripe.com to vercel.com (both healed) to show the carry-over generalizes beyond one pair. Cost: two heal rounds.
3. **Refusals in the page** — DONE: the engine returns a robots refusal as an answer and the page shows it as a card. When a URL's robots.txt refuses the crawl, the engine returns an error and the page shows it in the phase line; it should show the refusal reason as a card, because that is a feature judges will try (they will type a site that refuses).
4. **The motion column** — NOT DONE, and it stays that way unless the published numbers are re-rendered: 85 tiles to 98 renumbers the video captions, the page and the packet. Deferred twice because it renumbers every published figure. If the stop is still days away when 1 to 3 land, it becomes worth doing properly: 98 tiles, a re-render, and the numbers updated everywhere.

## Round 4 (reranked on Prime's steer: sources first, then what a judge sees, then engineering)

**The rerank, and why.** Justin's original ask was extraction from many sources, and the plan had website and image first. The image route did not exist (the plan's stretch 1) and neither did the merge route (stretch 4), so both moved to the top. What a judge sees comes next: the first screens, the README's first image, and the story in the cuts. The engineering items come last.

1. **Image route (stretch 1)** — DONE (`generator/image.ts`, `npm run extract:image`): pixels only, OKLab clustering by area, colours measured, type/spacing/radii abstain and are marked default. The mood board gives 137 tokens and 15 red of 85 through the full loop.
2. **Merge route (stretch 4)** — DONE (`generator/merge.ts`, `npm run merge:tokens`): the strongest evidence wins per token, ties keep the earlier source, and every token records `chosen_source` and `merged_from`. stripe + mood board merges to 137 tokens (132 stripe, 5 mood board) and scores 14 red of 85, the same range as stripe alone.
3. **What a judge sees** — DONE for the README (a GIF of the heal is the first thing on it) and for the smells list (checked against the grid page and the showcase; nothing to change). The cuts' story is unchanged.
4. **Engineering** — DONE: github.com to linear.app carries 85 of 85 with 0 fixes (the stripe-to-vercel pair carried 84 of 85), the token round trip keeps 97 of 136 values and scores 15 red of 85 against 16 for the original, and `check:judge --remote` clones the public repository instead of the local tree.

### The original round 4 list, kept for reference

1. **The other swap pair.** stripe.com to vercel.com carried 84 of 85. Run github.com to linear.app (both healed) to see whether the same holds on a pair with very different type scales, and report the carried count. Cost: two heal rounds.
2. **A token round trip.** `npm run export` writes `tokens.json`; feed that file back through `extract:tokens` and score it. The library should come out at the same red count, which proves the export and the token route agree. Cost: no model calls.
3. **`check:judge --remote`.** The check clones the local tree; judges clone GitHub. Add a flag that clones `https://github.com/JustinPerea/dextractor` so the check tests what they fetch. Cost: network, about the same time.
4. **The motion column**, only at the stop, when the video, page and packet are being re-rendered anyway: 98 tiles, a new probe that plays the transition with reduced motion off and compares the duration to the token.


## Round 5 (Dec 15, on Prime's steer: the vision pass, then video as a source, then a stranger's read)

1. **The vision pass the plan had for pictures** — DONE. `--vision <file>` on the image route fills the type scale, radii and spacing rhythm as `inferred` tokens at 0.45 confidence, with `method: vision-read`. Measured against stripe.com's computed styles from its own screenshot: 8 of 12 values exact (every radius and every spacing step, plus the two body sizes), the larger type steps 2 to 8 px high. The palette is untouched by the vision pass.
2. **Video as a full source** — DONE. `npm run extract:video` takes colours from six keyframes through the image route and the transition from the clip itself, so one clip gives a whole system (137 tokens, 15 red of 85). The motion reading is exact on the harness fixture (233 ms for 240 ms) and overstates a compressed multi-element clip; the notes say so.
3. **A stranger's read of the README, JUDGE.md and the 60 s cut** — DONE for the README: it now opens with the loop GIF and a results table across six sources, and its Status paragraph was two routes stale (it still said images were not shipped). JUDGE.md gained the video and vision lines. The 60 s cut's story did not change.

The video re-render at the stop should show at least four source kinds: the website run, the mood board with its vision read, the clip with its motion, and the merge.

## Round 6 (Dec 15, reranked by what a judge would notice most)

1. **Palette accuracy on pictures** — DONE: each bucket keeps the true sum of its pixels and a cluster reports the mean, so the mood board's accent comes back as `#d94f30` exactly and the light neutral as `#fffffe` instead of bucket centres. The image route quantizes to 5 bits per channel and reports a bucket's centre, not the mean of the pixels in it, so the mood board's cream `#f3efe6` came back as `#f8f8f8`. A judge comparing the palette to the picture would see it. Fix: weight the cluster by its pixels and report the mean.
2. **Determinism, measured** — DONE (`npm run check:determinism`): two full runs of justinperea.com gave 137 of 137 identical token values and 85 of 85 identical tile scores. The earlier 15 versus 16 on linear.app was not scoring drift. The README and the plan say the grid is deterministic. Two runs of the same site gave 15 and 16 red, which is either extraction drift or a real hole in the claim. Run the same extraction through the grid twice and, separately, two extractions of the same site, and say which part varies and by how much.
3. **Fireworks cost per heal** — MEASURED, NOT TRIMMED: a fixer packet is 15 KB (about 3.8K tokens), of which the token list is 5 KB. Cutting the list to the custom properties the file names would save about 1K tokens a turn, but the Badge fix on every site needed `--ref-color-danger-fg`, which the file did not name. Not worth the capability. The fixer packet carries every token in the file plus five gate rules and four worked examples. Trimming the token list to the custom properties the file actually names should cut input tokens per turn without losing anything a fixer uses. Measure the turns and tokens before and after.
4. **A judge's second look at the demo** — open; the next thing to look at is the showcase at rest and the first ten seconds of the 60 s cut. The showcase at rest, the grid page on a phone, and the first ten seconds of the 60 s cut.

## Round 7 (Dec 15): a fresh-eyes judge pass, then what it found

A subagent that had never seen the work read the showcase screenshots and five frames of the 60 s cut cold. Its verdict, in short: the product reads as a regression harness for design systems and the caption "For design-system teams..." is doing more work than any UI; but the showcase's open dropdown overlapped the next strip, the states were unlabelled so "every variant and every state" was unfalsifiable, the rule badges H1 to H7 were unexplained, the Nexus panel read as leaked build telemetry, and the video's first ten seconds never show the heal.

1. **Showcase states and popup** — DONE: every instance carries its state name under it, and an open popup gets a tall enough tile that it cannot overlap the strip below.
2. **Rule badges and the Nexus panel** — DONE: the grid carries a one-line legend for all twelve rule ids, the Nexus panel is titled "Nexus routing" and says in a sentence that Nexus Auto picks the model for each fixer turn.
3. **The video's first ten seconds** — NOT DONE, and it is a re-cut, which the stop owns. The plan for the Sunday render: open on one red tile with its badge, hold it, cut to the same tile green, with a two-line caption naming the pipeline (site to 10 components to 85 tiles to 15 failed to patched), then the existing opening line. The 60 s cut reorders the same way.
4. **The phone showcase** — an open Select popup can still sit over a neighbouring field at 390 px. Minor; Base UI places it where it fits.

## Round 8 (Dec 15): what a judge sees first

1. **The README quick start, as a check.** `check:judge` covered the headless path but not `npm run demo`, which is the first command the README gives a judge. The check now starts it in the clone, waits for the app and the engine to answer, and stops it: eight steps, all green.
2. **Accuracy on the known sites, re-measured.** The four-site table was measured before the easing token, the contrast repair and the mean-colour change. Re-running pass 1 on all five sites on the current code gives exactly the published numbers: justinperea 15, stripe 14, vercel 15, github 15, linear 16 of 85.
3. **Next**: the showcase phone popup, and anything a second fresh-eyes pass finds in JUDGE.md.


## Round 9 (Dec 15): the queued pair, then a judge tries the repo

1. **The showcase phone popup** — DONE: the Select positioner now takes `collisionBoundary="clipping-ancestors"`, so at 390 px the open popup opens downward inside its own strip instead of flipping over the section above.
2. **A second fresh-eyes read of JUDGE.md** — DONE: the file said "131 tests" and "The image and Figma sources are not shipped" while the image route shipped two rounds earlier; the limits list had turned into a source list. Rewritten: run it, what to look at, other sources you can try, what is measured, the checks with the real count, and a short limits list.

## Round 9, refill: a fresh judge tries the public repo

A subagent cloned the public repo into a scratch folder and did what a judge does: read README and JUDGE.md, ran `npm ci`, `npm run demo:extract`, `npm run demo`, the checks, and looked at the overview page. Its ranked findings and what happened to them:

1. **`npm run explain` crashed on a fresh clone** (it read `extractions/justinperea/tokens.json`, which is gitignored). Fixed: it falls back to `spec/examples/tokens.example.json` and says so.
2. **The engine printed a URL whose root 404s.** Fixed: `GET /` now returns the engine name, version, health path and tool list.
3. **Timings were optimistic.** Fixed in JUDGE.md: `demo:extract` about 80 s, `npm run demo` about 30 s to print its URLs.
4. **The README said the repo carries the demo video.** Fixed: it now says the video is uploaded with the submission and the repo carries the storyboard, the takes and the loop GIF.
5. **JUDGE.md's vision example pointed at a gitignored path and the merge example needed a network extraction.** Fixed: the stripe screenshot and its vision read are fixtures under `spec/fixtures/stripe/`, the merge example uses two offline extractions, and every command in the file was run in a fresh clone.
6. **What the judge could not verify from the repo alone:** the heal numbers, the swaps, the soak, and the 109 s video. Those live in `docs/runs/2026-12-15/` and in the submission; the repo cannot replay a heal without a Claude Code session.

Next round, ranked: a `docs/runs` index page so a judge can find the evidence for each number without knowing the folder layout; a note in the README explaining why `demo:extract` shows 14 red where the table's justinperea row says 15 (different site); and the Sunday re-cut.

## Round 10 (Dec 15)

1. **A run-log index** — DONE: `docs/runs/README.md` maps every published figure to the file it came from (pass 1 per site, the filmed heal's counts and model mix, both swap pairs, the second round, the soak, the gate suite) and says what is not logged.
2. **The 14 versus 15 red** — DONE, by making them agree: `npm run demo:extract` runs on a bundled demo site, which is a different site from justinperea.com. The README table now has a row for the demo site (14 of 85) and says why, rather than a footnote excusing a mismatch.

## Round 10, second judge trial: what it found

A second fresh subagent cloned the public repo and ran everything a judge runs. Its ranked findings:

1. **`npm run demo` failed once after 90 s** — a port picked and released was taken before Vite bound it, and the child's stderr was discarded, so it hung silently. Fixed: the script now tries up to three ports for the app and for the engine, captures stderr, and reports it if all attempts fail.
2. **`known-sites/github.json` and `vercel.json` contradicted the README** — they carried stale partial captures (70 green and 0 green) while the table said 85 of 85. Fixed: both carry the round-one results (85 of 85, 6 and 7 accepted) with a note on where the numbers come from.
3. **The README said every row gets a heal round** while four rows say "not healed". Fixed: the sentence now says the websites get one heal round and the other sources stop at the score.
4. **Not verifiable from the clone: the heal itself.** The heal numbers need a Claude Code session; `check:thin-slice` proves only one synthetic Button patch through the gate. Its suggestion: a no-model replay of the accepted patches through the real gate, so the core claim is runnable rather than only logged.

## Round 11, ranked

1. **`npm run demo:heal`**: replay the accepted patches (the fixpack under `extractions/_fixpack/`) through the real gate on a fresh pass-1 of the bundled demo site, with no model, ending at 85 of 85. A judge could then watch the gate accept the patches themselves. Needs the fixpack checked in as a fixture.
2. **The Sunday re-cut** (queued since round 7): open on one red tile, cut to the same tile green, caption the pipeline, then the approved opening line.
3. The README's "the video is uploaded with the submission" line stays as is until the submission exists.

## Round 11 (Dec 15)

1. **`npm run demo:heal`** — DONE: extract justinperea.com, score pass 1 at 15 red, diff each component's pass-1 look file against the healed file in `spec/fixtures/fixpack/`, and submit those hunks through the engine's `submit_patch` (the real G1 to G5 gate, anti-cheat, Vite build, fidelity diff and tile recheck). Six accepted, 85 of 85 green, no model. Wired into JUDGE.md, the README, `check:judge` (nine steps now) and the overview page.
2. **A bug the wiring caught:** `demo:heal` left the healed fixpack look files in `app/src/generated`, and the commit that added the replay carried them, so `check:motion` failed in a fresh clone (the fixpack predates the motion tokens). The shipped library is regenerated and `demo:heal` now restores what it changed, like `demo:extract`.
3. **What is left for the stop:** the video re-cut (open on one red tile, cut to the same tile green, then the approved opening line) and the packet and tag refresh.

## Round 12 (Dec 15): more sites, and the speed table

1. **Three more public sites through the full loop** — DONE: developer.mozilla.org (docs) 15 red to 85 of 85 with 8 patches accepted and 1 restored; figma.com (design-heavy marketing) 14 to 85 with 6 accepted and 0 restored; caniuse.com (dense app-like) 15 to 85 with 7 accepted and 1 restored. Logs in `docs/runs/2026-12-15/known-sites/`, stills in `footage/stills/known-*`, rows added to the README table and the overview page.
2. **A speed table** — DONE: `docs/runs/speed.md`, linked from `docs/runs/README.md` and the README. Extraction 9.8 to 24.4 s on a website (1.5 to 3.7 s on the file routes), build under a second, generation 13.6 to 14.2 s, scoring about 0.3 s; the filmed heal ran 70 fixer turns across six parallel subagents in 56 s, about 2,400 output tokens per turn on DeepSeek V4.1 Flash on Ultra-fast, with a 900 ms median gate recheck per patch.
3. **A third fresh-clone judge trial** — not run this round; queued for round 13 with the Sunday stop's work.

## Round 13 (Dec 15): where the Fireworks requests went

The usage report's Fireworks-served count stopped at 1,837 while the total rose to 2,218. The gap is a counting gap: Nexus Auto moved fixer turns to a newer DeepSeek build (`deepseek-v4p1-flash-1214-ultrafast`, 246 turns, plus 21 of `-1214`), and `nexus claude usage` has no price row for those IDs, so it marks them `priced:false`, `fireworks:false` and lists them under `unpriced`. Every turn still goes to `https://api.fireworks.ai/inference` (the profile's base URL); the only non-Fireworks turns are the 114 Claude Opus main-session turns. The engine's Nexus meter now attributes every non-Claude model to Fireworks, and `docs/runs/speed.md` records the split: 2,218 requests, 2,104 to Fireworks, 114 to Anthropic.

## Round 13, third judge trial: what it found

1. **`demo:heal` left the clone dirty** because it read the tree after starting the engine, which rewrites the feed on startup. Fixed: it reads the tree before spawning anything and stops the engine before restoring, and prints the result.
2. **The speed table's recheck range was 800 to 950 ms**; the actual later runs print 987 to 1,201 ms. Fixed: 800 to 1,200 ms.
3. **Four source scores and both swap pairs had no log.** Fixed: `known-sites/other-sources.json` and `known-sites/swap-pairs.json`, linked from `docs/runs/README.md`.
4. **The README caption said "85 tiles: ten components and two screens under seven conditions"** and omitted the 13th row. Fixed: it now names the empty-orders case.
5. **`implementation-notes.md` had the demo site's old numbers** (136 tokens, 57/28, 57 carried). Fixed to 137 tokens, 71/14, 71 carried.

## Round 15 (Dec 15): the Ultra-fast question, answered with a measurement

Fireworks selects Ultra-fast by model ID (`accounts/fireworks/routers/...-ultrafast`), not by a header, parameter or account toggle, per its own docs. Direct calls to any model ID from this Nexus account return 403 (the plan allows only the Nexus router and Claude/GPT models), so the comparison had to go through the router: `firerouter` served `deepseek-v4p1-flash-1214` at a median 143 tok/s, `auto` and `nexus` served `deepseek-v4p1-flash-1214-ultrafast` at a median 283 tok/s on identical non-streaming requests (about 2.0x). Every fixer turn was served with an `-ultrafast` model ID, so the turns ran on Ultra-fast; nothing needs turning on. Recorded in `docs/runs/speed.md` and `ultrafast-measurement.json`, and the overview page says the same.

## Round 16 (Dec 15): the 60 s preview, re-cut

`scripts/cut-60.ts` rewritten and rendered to `footage/dextractor-cut-60.mp4` (62.6 s, 11 segments), published for review at https://reviews.justinperea.com/dextractor/preview/. The order: title, one heal before and after (70/85 red, then 85/85 green, each captioned), a pipeline card, the approved opening line, the heal, the eight-site table, six more source kinds, the measured Ultra-fast speed (283 against 143 tok/s), the swap, the approved end card.

A cold watch by a subagent that had never seen the work read the frames and flagged: the source card said "Five" over six rows and the 0-red token export looked like a failed check; the eight-site card read as seeded ("the same six or seven defects on every site"); and the before/after frames carried no labels. All three are fixed in the re-render: "Six more source kinds" with a line saying a clean export passes, the site card saying each site ran its own extraction and heal round, and captions on both halves of the pair.

## Round 17 (Dec 15): a design-systems lead decides whether to adopt it

A fifth fresh subagent, briefed as a design-systems lead at an 80-engineer company, ran the quick start (everything worked first try: demo:extract 61 s, demo:heal 49 s, demo, extract:tokens, extract:image, extract:site) and judged the output as an artifact. Its findings, and what happened to them:

Fixed in the round:
1. **The generated Button CSS had a duplicate `font-weight` declaration** (from the round-14 weight fix). Deduped in the recipe.
2. **The generated header said "Do not edit by hand" while the heal edits the file.** Reworded: "The heal edits this file; npm run generate:library rebuilds it from scratch."
3. **The README never said what running on your own site does and does not do.** Added a "Run it on your own site" section: public pages only, robots.txt respected and shown, one page load, and an explicit list of what is missing (cookies/auth headers, multi-page crawl, robots override for owned domains).

Queued for real-team use, ranked:
1. **Authenticated extraction.** Cookies, auth headers or a storage state, plus an explicit robots override for a domain the team owns, plus a multi-page crawl (start URL and one level of links) so one run covers a site rather than one page. Cost: medium; no model calls.
2. **Bring your own components.** The grid and the heal score ten generated Base UI components. A design-systems team wants them to score their own library: an adapter that mounts the team's components into the same seven columns, and an export that opens patches as a pull request instead of a folder. Cost: large.
3. **CI and patch governance.** A GitHub Action that runs the grid on pull requests and diffs against a baseline; a human approver step before a healed look file is merged; a version and changelog for the exported tokens. Cost: medium.
4. **How much is measured, stated up front.** On justinperea.com 30 of 137 tokens are measured, 77 derived and 30 default; the README says values carry a reason but not the ratio. A line in the README with the measured share per source would set a team's expectations honestly.

## Round 18 (Dec 15): a bounded crawl, and the first slice of the adapter

1. **Bounded crawl** — DONE (`npm run crawl:site -- <url> <slug> --pages 4`, `generator/crawl.ts`, two tests): the start page plus up to three same-origin links that robots.txt allows, each measured with dembrandt, colours and type merged by weight across pages, spacing and radii from the start page, and `crawl.json` listing every page read and its time. On vercel.com: 4 pages in 46.1 s (single page 10.2 s), 137 tokens with 47 measured against 42 for one page, an 18-colour palette and 35 type styles, and the same 15 red of 85.
2. **Adapter, first slice** — DONE (`npm run adapter -- score <dir>` and `pr <owner/repo>`): a team's `Button/look.module.css` is copied into the library and scored by the same grid (2 of 7 tiles failing: Button@zoom200 H2 and Button@rtl RTL), healed through the same gate (3 hunks accepted, recheck 1137 ms), and the healed file opens a pull request on the team's repository. Demonstrated on the private throwaway repo `JustinPerea/dextractor-adapter-demo` (PR #1). What it does not do yet: it scores a team's look file against our part classes and token names; mounting a foreign component library, its own framework and class names, is the next step.
3. **Authenticated extraction** (cookies, auth headers) is left out on purpose this week: handling credentials needs its own design. The README says so.

## Round 19 (Dec 15): a real outside library, and the CI workflow

1. **Mantine (MIT) on the grid.** `app/src/adapters/mantine/Button.tsx` mounts Mantine's Button in place of our Button row; the reference tokens are mapped onto Mantine's CSS variables inline, and `look.module.css` holds the override a heal may patch. `npm run adapter -- mount mantine Button` copies both into the library row. Scored against justinperea.com's tokens, Mantine's Button fails all seven tiles with real findings: label contrast 3.56:1 (white on the accent), no focus indicator, 1px padding off the scale, Mantine's fallback font, and the label protruding 9px at 200% zoom. Mounting it also moves 13 other tiles (34 red in total against 15 for our library), because Mantine's stylesheet and variables touch the page.
2. **One heal through the gate.** A bridge made of custom-property declarations was refused by anti-cheat (AC11 refuses custom-property declarations), so the bridge moved inline and the heal patched a regular declaration: `.root span { white-space: normal; }` was accepted (Button@zoom200 105 to 95, recheck 1130 ms). What works: scoring a real outside library, and healing a regular-property defect through the gate. What does not: a CSS-variable bridge cannot live in the look file, and Mantine's own specificity defeats overrides on the root; only a selector that reaches its label span worked.
3. **CI workflow.** The demo repo `JustinPerea/dextractor-adapter-demo` (private) now has `ci/score.mjs`, `baseline.json` and `.github/workflows/score.yml` (on each PR: score the adapter, diff the 85 tile scores against the baseline, post a comment, fail if a tile got worse). The script was verified locally (34 red, baseline 34, no tile changed). The workflow triggered on PR #2 and GitHub refused to start the job: "recent account payments have failed or your spending limit needs to be increased". That is an account billing matter for Justin, or the demo repo can be made public (Actions are free on public repos). "Automatically delete head branches" is on for the demo repo.

## Round 20 (Dec 15): the adapter limits, and a ten-minute judge

1. **The token bridge now lives in the look file** — with a narrow AC11 exception, not a weakened rule: a custom property is still refused except a `--adapter-*` name whose value is a single `var(--token)` reference, and never one of our `--ref-`, `--semantic-` or `--component-` namespaces. Three adversarial cases pin it (a plain custom property, an adapter bridge with a literal value, an adapter bridge that renames one of our tokens): the gate suite is 54 of 54. Mantine's variables point at the `--adapter-*` bridge inline, and Mantine's root and label get local classes through `classNames`, so the look file styles them directly. Verified: mount, score, and a heal patch `.label { white-space: normal; }` accepted (Button@zoom200 105 to 95, 987 ms) with the bridge in the look file.
2. **What is still open, stated in the README**: a bridge value that Mantine resolves at provider level (the label contrast through `--mantine-primary-color-contrast`) was refused as NO_IMPROVEMENT when tried, so not every bridge change moves a tile; and mounting an outside component moves the 15 screen tiles that embed it (orders 7, settings 7, orders-empty 1; 34 red against 15) because those screens render the Button; no other component tile moved.
3. **A ten-minute hackathon judge** read only the README top, the preview page and ran one command (`demo:extract`). It shortlisted the entry and tripped on three things, all fixed: the headline heal was invisible on the README's first screen (which it read as title, Results, Status) because `npm run demo:heal` sits under "Run it", so the Results section now says "To see the heal itself with no model: `npm run demo:heal`"; "about 60 s" for `demo:extract` read as 89 s in practice, now "about 80 to 90 s" in JUDGE.md; "71 tiles carried over" was ambiguous, so the command now prints "71 of 85 tiles stayed green through the swap"; and the note explaining the 14-versus-15 rows is now a plain statement of which row the demo command scores.

## Round 21 (Dec 15): why other tiles moved, and the mood board healed

1. **The cause, measured.** Mounting Mantine's Button moved exactly 15 non-Button tiles: orders (7), settings (7) and orders-empty (1). No other component tile moved (TextField, Checkbox, Select, Tabs, Badge, Card, Table, EmptyState all identical to the baseline). Those three screens render the Button component, so Mantine's own defects propagate into them. It is the screen cascade, not a global style leak: the earlier note "because its stylesheet touches the page" was wrong, and the README now states the measured cause in one line.
2. **The mood board healed.** The first non-website source through a real heal round: the bundled mood board (image, 15 red at pass 1) reached 85 of 85 with six fixers, 6 patches accepted and 0 restored, median recheck 962 ms. The README Results row now reads "85 of 85 (6 patches accepted, 0 restored)" and `other-sources.json` records it.

## Round 22 (Dec 15): a design-systems engineer with twenty minutes

A seventh fresh subagent, a design-systems engineer evaluating adoption on their own product, read the README, JUDGE.md, the speed table and the preview page, and ran `npm ci` and `npm run demo:heal` (reproduced 15 red to 85 of 85 with 6 accepted patches in 68 s). What it tripped on, all fixed:

1. **The quick starts contradicted each other.** JUDGE.md opened with `npm run demo`, the README's Run it list never mentioned it. The README now lists `npm run demo`, `demo:heal` and `demo:extract` in the same order as JUDGE.md, and JUDGE.md says so.
2. **"about 50 s" for demo:heal** read as 68 s; now "about a minute".
3. **A gate recheck of 6,553 ms** fell outside the stated 800 ms to 1,500 ms range; the speed table now says "800 ms to 1.5 s, with an outlier of 6.5 s on a cold run".
4. **Words used before they were defined** (look file, the gate, dembrandt, Nexus/Ultra-fast). A short "Words this README uses" glossary now sits above the Results table.
5. **The Results note** said only websites get a heal round while the mood board row shows one; corrected.

Queued for later, not done this round: the headline heal is a replay (live fixers need a Claude Code session; a `demo:live` driven by an API key would change the model economics and needs Justin's call); scoring a whole team library rather than one look file; the docs read like an audit dossier; single author and one week old.

3. **The merged source healed.** The next judge-visible row: stripe.com merged with the mood board (14 red at pass 1) reached 85 of 85 in one heal round with six fixers, 6 patches accepted and 1 restored, median recheck 1736 ms. The README row now reads 85 of 85 and other-sources.json records it.

## Round 23 (Dec 15): the Ultra-fast countdown, and two more sources healed

1. **What "Ultra-fast 3h 26m left" is.** The account's Ultra-fast boost window: the Nexus Claude Code mod reads it from the Fireworks gateway (`nexusUltrafastStatus`), and the cached record shows it active from 2026-12-15T03:04:27Z to 2026-12-15T23:59:59Z. Fireworks' promotion gives a share of Pro accounts Ultra-fast for 24 hours each day while it runs; a Fireworks team member's post that day said "To start things off X is 100". After it closes, Auto routes the same turns to the same DeepSeek models at standard speed until the next window; nothing changes for judges (`demo:extract`, `demo:heal`, `npm run demo` make no model calls), and the Sunday re-cut of existing takes is unaffected. `docs/runs/speed.md` records the window and the README points at it.
2. **The mood board clip (video source) healed**: 15 red to 85 of 85, 7 patches accepted, 1 restored, median recheck 1000 ms.
3. **The stripe screenshot with a vision read healed**: 16 red to 85 of 85, 8 patches accepted, 0 restored, median recheck 1098 ms. The README rows and `other-sources.json` record both, and the Results note now says every row showing 85 of 85 got one heal round.

## Round 24 (Dec 15): the last two unhealed rows

Both remaining "not healed" website rows went through one heal round: excalidraw.com (heavy SPA) 15 red to 85 of 85 with 7 patches accepted and 0 restored, median recheck 930 ms; supabase.com 16 red to 85 of 85 with 7 patches accepted and 0 restored, median recheck 833 ms. Every row of the README Results table now shows 85 of 85 except the bundled demo site, which stops at pass 1 by design (it is the command a judge runs without a model). Logs in `2026-12-15/known-sites/robustness.json`.

## Round 24: where the queue stands

Fewer than three judge-visible items are left. Every row of the Results table shows 85 of 85 after one heal round except the bundled demo site, which stops at pass 1 by design; the README, JUDGE.md, speed table and run index are consistent and every claim traces to a log. What would most raise the entry's standing with a judge now, ranked, not started:

1. **Bring your own components, whole library.** Today the adapter scores one team look file against our part classes and token names. A design-systems team would want their own library mounted in the seven columns: an adapter contract for foreign components (their framework, their class names), per-column mounting, and patches opening as reviewable pull requests. Cost: large, about three to four rounds.
2. **CI and patch governance on the entry's own repo.** A GitHub Action that runs the grid on pull requests, diffs against a stored baseline, posts the result and requires a human approval before a healed look file merges; a version and changelog for exported tokens. Cost: medium, one to two rounds; the demo repo's workflow is written but its runs are blocked by the account's Actions billing, which is Justin's to resolve.
3. **Authenticated extraction and a deeper crawl.** Cookies, auth headers or a storage state, an explicit robots override for a domain the team owns, and a deeper crawl than one level. Cost: medium, about two rounds, and it needs a design for handling credentials that Justin should approve first.

One further idea, only with Justin's call because it changes the model economics: a `demo:live` that drives real fixer turns through an API key instead of a Claude Code session, so the live heal runs without one.

## Round 25 (Dec 15): bring your own components, piece 1 of 4

Started the top item. Mantine 9.9.1 (MIT) is mounted in five rows by `npm run adapter -- mount mantine` under an `adapter.json` contract and scored on the grid against justinperea.com: 53 of 85 red against 15 for our library, unmapped rows unchanged (log `adapter/mantine-piece1.json`). Why Mantine and the contract are in `implementation-notes.md`. Also fixed: `main` had been shipping a healed supabase.com library since round 24; it is a fresh justinperea.com pass 1 again, with a test that guards it.

Remaining, in order, one round each: (2) Select, Tabs, Card, Table, EmptyState on Mantine; (3) a heal round on the mounted Mantine rows; (4) the healed library as a pull request on the demo repository. Cut by Sunday 2 PM ET at the last green piece.

## Round 26 (Dec 15): bring your own components, piece 2 of 4

All ten rows on Mantine (Select, Tabs, Card, Table, and a composed EmptyState added), scored against justinperea.com: 85 of 85 red, total 1,073 against 536 for our library (log `adapter/mantine-piece2.json`). Measuring the live page found and fixed seven adapter mistakes, the largest being that the primary colour never reached Mantine: the 3.56:1 "label contrast" from rounds 19 and 25 was Mantine's default blue, and the README now says so. One probe fix (H4 read a native checkbox's value as text); our own grid is unchanged and the gate suite is 54 of 54. Remaining: (3) a heal round on the mounted Mantine rows, (4) the healed library as a pull request on the demo repo.

## Round 27 (Dec 15): bring your own components, piece 3 of 4

Two heal rounds on Mantine in all ten rows: 85 red to 71 of 85 green (total 1,073 to 28), 20 accepted and 11 refused. Nine rows green; Badge and the orders screen stay red because Mantine's 11 px, 700-weight Badge type is its design and G5 freezes type on Rest; the README states it. Screenshots found two adapter gaps the score missed (Select's list white in dark, forced disabled and loading drawn as rest), now fixed; three probe fixes for outside libraries, our own grid unchanged. Queued: add `--ref-font-lineHeight-*` to the defect packet's token list (round-1 fixers missed them). Remaining: (4) the healed library as one pull request on the demo repo.

## Round 28 (Dec 15): the clean-up, and piece 4

Piece 3's flagged patches fixed at their cause (line-height tokens now in the defect packet; Mantine's layered stylesheets so a single class wins; stable labelWrapper and trackLabel hooks) and the library re-healed from scratch through the gate: 71 of 85 green, total 28, 12 accepted patches in the final files, 0 refused, no doubled selectors, literals, generated classes or position selectors. Piece 4: the healed library is pull request #3 on the private demo repo (CI does not run there, billing). Bring-your-own-components is done for Mantine.

Queued: the gate's no-regression check should cover the screens that embed the patched row, not only its own tiles (seen as a transient orders@w320 rise while fixers worked in parallel).

## Round 29 (Dec 15): G4 covers the screens; the Mantine replay

1. **Gate gap closed.** G4's scope now includes every screen that embeds the patched row, derived from the source (`engine/src/containment.ts`); four new adversarial G4 fixtures and two tests. Under it our own heal still passes 6 of 6; Mantine's heal needed 13 accepted and 3 refusals (all `orders@w320` widening: Table's first patch and Checkbox's size change twice), and the same fixes in a different order ended at the same 71 of 85 green. PR #3 updated (`adapter/gate-screens.json`).
2. **Reranked, top item built: `npm run demo:mantine`.** The no-model replay of the Mantine heal (mount, pass 1 at 85 red, 10 patches accepted, 71 of 85 green, tree restored), in `check:judge` (10 steps); both replays now fail on any refusal. It puts the newest claim on the same footing as `demo:heal`.

Left, ranked, not started: (1) a fresh-clone trial by a judge who runs `demo:mantine`; (2) the 98-tile motion column (renumbers every published figure; a Sunday-stop decision); (3) authenticated extraction and a deeper crawl (needs Justin's credential design); (4) the docs read like an audit dossier (rewrite README narrative around adoption); (5) the demo repo's CI runs (needs Justin's billing or a public repo).

## Round 30 (Dec 15): the eighth trial, and the README rewrite

1. **Eighth trial** (15-minute judge wanting the bring-your-own-components story): `demo:mantine` reproduced the numbers and the mounted Mantine was real. Fixed: the private PR link 404s for a judge (README now points at the public copies); the Badge "fixed 0 tiles" line now says why (G5); the README says the adapter is written per library and what a second one needs. Queued: a second library adapter from a written contract (more than one round).
2. **README rewritten**: leads with what Dextractor does for a team and the loop in one picture (GIF plus diagram), numbers traceable to docs/runs, stale round-28 figures corrected (13 accepted / 3 refused; gate suite 58 of 58), declauding pass done (three long sentences split, audit phrasing replaced, no filler words or em-dashes).

Skipped as instructed: the 98-tile motion column, authenticated extraction, the demo repo CI.

## Round 31 (Dec 15): a second outside library, Radix Themes (MIT)

Radix Themes 3.3.0 mounted in nine rows (Button, TextField, Checkbox, Switch, Badge, Tabs, Card, Table, composed EmptyState); Select is not mounted because Radix positions its open list with viewport coordinates outside its tile, and the README says so. Scored against justinperea.com: 79 of 85 red, healed through the gate to 85 of 85 green (total 0), including our own Select's rtl patch. Patch hygiene clean (no doubled selectors, rt- classes, position selectors or line-height: normal; only layout zeroes and 100%). `npm run demo:radix` replays it with no model; `check:judge` runs 11 steps. Log `adapter/radix.json`.

## Round 32 (Dec 15): the ninth trial, the two-library story, the overview page

1. Ninth trial: both replays matched the docs; fixed four stumbles (Results table Log column with working links; gate suite re-run and saved as `gate-suite-58.txt`; Mantine patch counts explained; unused `radix/Select/` folder removed).
2. README Results and adapter section rewritten around the two-library table (Mantine 71 of 85 with the Badge reason; Radix 85 of 85; why Radix Select is not mounted). Overview page updated and deployed (https://reviews.justinperea.com/dextractor/overview/).
3. Rerank of what needs nothing from Justin: (1) a third adapter (Chakra UI, Emotion) from the contract alone, two rounds, risk it fails single-class hygiene; (2) the 98-tile motion column, renumbers every published figure, a Sunday-stop decision. Not started this round (two-round piece, cannot land green in this round's remainder). If no round comes before Sunday 2 PM ET, cut the motion column and the Chakra adapter.

## Round 33 (Dec 15): Chakra UI, third adapter, piece 1 of 2

Chakra UI 3.38.0 (MIT) mounted in all ten rows (Chakra's own EmptyState included) under the same contract. Its Emotion styles are wrapped in cascade layers by default, so single-class look files override them (measured with a probe rule) and the hygiene bar is met; its preflight and variables are scoped to the mounted roots. Unhealed against justinperea.com: 85 of 85 red, total 1,296 (log `adapter/chakra-piece1.json`). Next round: the heal through the gate and a no-model replay.

## Round 34 (Dec 15): Chakra UI healed and replayed (piece 2 of 2)

Chakra UI 3.38.0 (MIT) in all ten rows healed through the strict gate from 85 of 85 red (total 1,296) to 85 of 85 green (total 0): 20 patches accepted, 17 refused; hygiene clean (no doubled selectors, generated class names, position selectors or line-height: normal; only layout resets). `npm run demo:chakra` replays it with no model (10 accepted, 0 refused, 85 of 85), wired into `check:judge` (12 steps). README and Results table now tell the three-library story with every row linked to its log. Log `adapter/chakra.json`.

Short trial of `demo:chakra`: ran clean and matched the logs; fixed stale two-library README leftovers (counts, paths, tables, Run it block, Third-party rows), dropped the misleading per-patch "fixed N tile(s)" count from the replay output, and updated the overview page to three libraries.

## Round 35 (Dec 15): the tenth trial, a skeptical overclaim audit

A fresh skeptical judge found 10 claims it could not trace or that logs contradicted; all fixed or logged: overview numbers reconciled (137 tokens, 71 of 85 demo site, seven known sites, github restored 0, three libraries), JUDGE test count 192, measured shares and crawl and PDF scores logged (`provenance-shares.json`, `crawl-vercel.json`, `other-sources.json`), speed.md extraction times aligned to stage-timings.json, second-round.json explained. Overview redeployed.

Top remaining piece needing nothing from Justin: healed the bundled demo site (the last "not healed" row): 14 red to 85 of 85 in one round, 6 accepted, 1 refused, logged in `other-sources.json`. Every Results row now shows 85 of 85 after one heal round (Mantine 71 of 85 by design).

## Round 36 (Dec 15): a fresh judge's five proposals and the fixer-turn benchmark

Proposals: (1) benchmark the real fixer workload on Fireworks streaming (1 piece); (2) fold demo:heal into the judge path (0.5); (3) public PRs for the healed libraries (out: demo repo stays private); (4) bring-your-own-repo walkthrough (1); (5) a 15-20 s gate-refusal clip (0.5). Ranked by impact and risk, built (1): `npm run bench:nexus` measured a fixer-shaped streaming request — auto served deepseek-v4p1-flash-1214-ultrafast on 4 of 6 at a median 790 tok/s whole-request against glm-5p3's 90 tok/s (8.8x; model plus Ultra-fast, not isolated), firerouter served glm-5p3 on all six; log `2026-12-16/bench-nexus.json`, section in `speed.md`. Also restored the README's commands block that round 32 had swallowed.

## Round 37 (Dec 15): the heal in the judge path, the walkthrough

1. `npm run demo:extract` now heals the bundled demo site before the swap (6 accepted, 85 of 85 green, then 85 of 85 after the swap); fixpack in `spec/fixtures/fixpack-demo/`.
2. `docs/adapter-walkthrough.md` + a worked example on rc-switch 4.1.0 (MIT) in the Switch row (42 at rest to 0, 2 accepted, 4 refused); `npm run check:walkthrough` replays it and is in `check:judge` (13 steps). Log `adapter/rcswitch-walkthrough.json`.

## Round 38 (Dec 15): the gate-refusal clip

Cut a 7 s clip from the filmed heal take (14.5 to 21.5 s) showing one refused patch (Checkbox UNPAIRED_FORCE_STATE) and the Checkbox tiles staying red, one small label, no readout bars; added to the overview heal section and deployed (https://reviews.justinperea.com/dextractor/overview/), recorded in docs/assets/refusal-clip.mp4 and adapter/refusal-clip.json. Rerank: nothing left that needs nothing from Justin before the Sunday stop; the rest is the Sunday stop or out of scope.

## Round 39 (Dec 15): two fresh readers; per-patch model attribution; the turn-count correction

Fireworks engineer: fix:nexus (router hunks through the gate), per-patch model attribution, paired streaming comparison. Design-systems lead: check:tokens regression gate (2), generic Storybook adapter (2-3), policy.json for intentional deviations (1). Ranked by impact and risk; built the top one: `npm run attribute:patches` joins the filmed heal's six fixer transcripts to its 15 gate decisions — 7 accepted, 8 refused, all deepseek-v4p1-flash-1017-ultrafast (log film-heal-A-attribution.json). Found that the 70-turn / 169,631-token figures counted transcript lines: by assistant message it is 29 turns and 63,006 tokens (main session 19, not 32); corrected in speed.md, both logs, the index, README and the overview page, with a note under Justin's approved line. Remaining queue: fix:nexus (2), check:tokens (3), paired comparison (4), policy.json (5), Storybook adapter (6).

## Round 40 (Dec 16): fix:nexus and check:tokens (pieces 2 and 3)

1. `npm run fix:nexus`: the Nexus router heals the Button look file from its real defect packet and the model's own hunks go through the gate — served glm-5p3, one hunk, accepted, red tiles 15 to 13 (log 2026-12-16/fix-nexus.json).
2. `npm run check:tokens -- --base v1.json --head v2.json`: scores 85 tiles under two DTCG token files, prints newly-red tiles with rules and changed tokens, exits nonzero on regression. The bundled pair (pale brand primary) passes: the token route's normalizer absorbs colour and size edits. Log 2026-12-16/check-tokens.txt.
Remaining queue: paired streaming comparison (4), policy.json (5), Storybook adapter (6); out of scope: motion column, signed-in extraction, demo repo CI and public PRs.

## Round 41 (Dec 16): a regressing check:tokens pair; policy.json; paired comparison

1. `check:tokens` now has a regressing bundled pair: `design-tokens.json` → `design-tokens-regressed.json` (body size token 16px → 15px). The token route reads spacing and radius dimension tokens as well as colours and type sizes; the normalizer anchors md to 15px, 16px leaves the scale, and 64 tiles regress (52 newly red T1 off the scale, 12 worse), naming `--ref-font-size-md: 16px → 15px`, exit 1 (log 2026-12-16/check-tokens-regression.txt). The passing pair (pale brand primary) still passes. `check:judge` now runs both pairs as its 14th step.
2. `policy.json` for intentional deviations: a root `policy.json` names a component, rules, optional properties and a written reason; `shared/policy.ts` validates it and decides a tile. The grid shows a tile as accepted (amber, with the rule badge) only when every finding on it is covered, never counts it green, lists the accepted entries with reasons under the matrix, and adds an "Accepted by policy" counter. Bundled entry: Mantine's Badge T1 font-size/font-weight; `demo:mantine` reports 14 tiles accepted by policy (Badge + orders) and fails if the policy stops covering them; log + grid screenshot in `docs/runs/2026-12-16/policy-mantine/`. Shipped justinperea library unaffected (15 red, 0 accepted by policy).
3. Paired streaming comparison: `npm run bench:nexus -- --rounds 8 --out bench-nexus-paired.json` runs the three aliases (`firerouter`, `auto`, `nexus`) back to back in rotating order over 8 rounds (24 requests), reports by served model and by served model × alias, and pairs samples within a round that the same model served via different aliases: `glm-5p3` 93 tok/s (n=18; same-model alias pairs 0.91×–1.05×), `deepseek-v4p1-flash-1214-ultrafast` 968 tok/s (n=6; 10.4×, model plus Ultra-fast variant). Log 2026-12-16/bench-nexus-paired.json; section in speed.md. Also fixed a race in `demo:extract`/`demo:heal` that restored the tree before the engine had stopped, which made `npm test`'s shipped-state check fail intermittently in `check:judge` (the engine's feed timer could write the demo-B feed after the checkout). Round 41 is complete; remaining queue: Storybook adapter (too big for the window before Sunday 2 PM ET); out of scope as before.

## Round 42 (Dec 16): the Storybook adapter

1. Generic Storybook adapter, piece 1: `app/src/adapters/storybook/` mounts a row as a CSF story composed with Storybook's portable stories API (`@storybook/react` 11.0.6); `npm run adapter -- mount storybook` generates each row from `adapter.json`; bundled MIT sample kit with five stories; `npm run check:storybook` scores pass 1 (52 red of 85, unmounted rows untouched). Log 2026-12-16/storybook-pass1.json.
2. Storybook adapter, piece 2: `spec/fixtures/fixpack-storybook/` (five healed look files) replayed through the gate by `npm run demo:storybook`: 5 accepted, 0 refused, pass 1 52 red → 83 of 85 green (five mounted rows and both screens; the two left are our own unmounted Tabs@zoom200 and Select@rtl). Log + grid screenshot in `2026-12-16/storybook-heal/`. Fixed AC10 matching digits inside token names (`translateX(var(--ref-space-3))` was refused); `check:judge` now 16 steps.
3. Storybook adapter, piece 3 (round 43): the remaining five rows (Select, Tabs, Card, Table, EmptyState) are stories in the bundled sample kit; pass 1 is 85 red of 85 and the ten healed look files replay through the gate 10 accepted, 0 refused, to 85 of 85 green (`demo:storybook`, log + screenshot in `2026-12-16/storybook-heal/`). Kit selectors now sit in `:where()` so look files win on specificity, not order.

## Round 44 (Dec 16): overview table, fresh-clone judge walkthrough

1. Overview page: the Bring your own components table lists the Storybook sample kit beside the three hand-written libraries; deployed dextractor/overview only (reviews-site 1f5a3df).
2. Fresh-clone walkthrough of the README (log 2026-12-16/fresh-clone-walkthrough.json): all Run it commands and the main checks pass with times; fixed `adapter -- unmount` without an engine, `npm run demo` restoring the generated library on Ctrl-C, demo:heal/demo:extract restoring generated files even from a dirty tree, and README/JUDGE stale lines (table row, gate suite 59 of 59, timing notes, server requirements). Next pieces ranked: (1) a Replay-heal button on the grid page so `npm run demo` shows the heal in the browser with no CLI; (2) a fast verification mode (check:judge -- --core, about 4 minutes) for judges who will not wait 13; (3) point the Storybook adapter at a team's own stories folder; (4) `npm run policy -- check` for policy.json; (5) `npm run demo --open` documented with a one-line try-this hint.
4. Round 45 (Dec 16): (a) check:judge -- --core fast path (96ce65e); (b) npm run demo:open and the grid page's Try this hint (62e203f); (c) npm run policy -- check (60580d0); (d) Replay heal button on the grid page: POST /replay on the engine submits the six accepted patches through submit_patch, feed carries replay state, grid page shows the Gate log fill and 15 red → 85 of 85 green in 15.2 s, second press a no-op; check:replay in check:judge (core 11 steps), log + screenshot in 2026-12-16/replay-heal/. Next: (e) bring-your-own Storybook folder if time remains before Sunday 2 PM ET.
5. Round 45 (e): bring-your-own Storybook folder: `npm run adapter -- storybook <dir> [--map map.json]` copies a team's stories into app/src/storybook/ and writes adapter.custom.json; `mount storybook` mounts them; `storybook --reset` returns to the bundled kit; `check:storybook-custom` maps a bundled rc-switch story fixture to the Switch row (42 at rest, 12 at 200% zoom, 29 of 85 red, unmounted rows unchanged), log 2026-12-16/storybook-custom.json; check:judge full table 17 steps (core 11). Round 45 complete: all five pieces landed.

## Round 46 (Dec 16): overview page, composed bring-your-own story, ranked next pieces

1. Overview page: Replay heal paragraph + grid screenshot after Replay heal, and bring-your-own Storybook folder paragraph (deployed dextractor/overview, reviews-site 55a3166).
2. Composed story in the bring-your-own fixture: Card.stories.tsx (Card + Pill + Action), mapped with Switch; check:storybook-custom asserts both rows (Switch 42/12; Card 17/87/57; 29 of 85 red) and resets. Overview text updated and redeployed.
3. Ranked next five by judge-visible value (round 46 piece 3): (1) library picker + Replay heal for Mantine/Radix/Chakra/Storybook on the grid page — built: Mantine mounts and ends 71 of 85 with 14 amber policy-accepted tiles, Restore puts our pass-1 grid back; check:replay covers all three phases; screenshot replay-heal/grid-mantine.png; (2) swap reference on the grid page (85 of 85 carried to goodmachines.ai in the browser, 1 piece, medium risk); (3) five-minute guided tour at the top of JUDGE.md (half piece, low risk); (4) heal the bring-your-own Storybook fixture end to end through the gate (1 piece, medium risk); (5) overview page: Mantine-amber screenshot and a swap section (half piece, low risk). Round 46 complete; Sunday 2 PM ET cutoff and 6 PM ET stop unchanged.

## Round 47 (Dec 16): the rest of the ranked list

- Piece 2: Swap reference on the grid page: POST /swap on the engine (extract another source, swap its tokens onto the healed library, rescore), Swap button in the Run bar (to goodmachines.ai and back to justinperea.com), check:swap in check:judge core and full (85 of 85 carried, 0 new failures, ~28 s each way; log swap-grid/).
- Piece 3: five-minute tour at the top of JUDGE.md (050abff).
- Piece 4: bring-your-own Storybook fixture healed end to end: looks/<Row>.css convention, class-based Card story + fixture.css, looks/Switch.css and looks/Card.css submitted through the gate in check:storybook-custom (29 red pass 1 → 2 accepted, 0 refused → rows and settings 0, grid back at shipped 15 red; log storybook-custom.json).
- Piece 5: overview page swap section with screenshot (media/swap-reference.webp), corrected Replay heal timings, bring-your-own heal numbers; deployed dextractor/overview only (reviews-site dee8622 plus timing fix). Round 47 complete: the ranked list is built; Sunday 2 PM ET cutoff and 6 PM ET stop unchanged.

## Round 48 (Dec 16): a fresh-context judge's review, and five fixes

Piece 1: fresh-context judge review (Opus, medium, ten minutes from a fresh clone, given only the repo URL and the buildathon criteria): docs/runs/2026-12-16/judge-review-opus.md; five weakest points recorded.
Piece 2: fixes, one commit each: fix 1 d384921 where the red tiles come from; fix 2 1d061a9 Nexus evidence (redacted fixer transcript excerpt + README/JUDGE section); fix 3 15e55bd end-card turn-count correction stated (film text untouched); fix 4 042842c short version, heal-count and swap-pair consistency, JUDGE timings and test count; fix 5 7801ad6 claims matched to GitHub (video/takes, local playwright binary, private dashboard screenshot, prior-work credit). Not fixed: "no real team or library pain" (no external user to cite; inventing one would be fabrication). Remaining before the Sunday 2 PM ET cutoff: none queued.

## Round 49 (Dec 16): the two findings the docs could not fix

- Piece 1: `npm run heal:live` (your own FIREWORKS_API_KEY; chat completions by default, messages transport for router aliases): fresh fixer round from the real defect packets, every patch through the gate, prints model, tokens and gate decisions; fails cleanly without a key; no-key judge path unchanged. Recorded run: 4 accepted, 1 refused, 1 without hunks, 15 → 9 red, 76 of 85 green, ~$0.044 (log 2026-12-16/heal-live.json).
- Piece 2: red our generator did not make: third-party-red.ts measures unmodified Mantine (58 hard-rule findings), Radix Themes (146 hard), Chakra UI (96 hard) and rc-switch (H7 44x22, H6) against justinperea.com's tokens and replays the heal through the gate: 10/10/10/1 accepted, 0 refused; after 71 of 85 (14 Badge T1 accepted by policy), 85 of 85, 85 of 85, 0 of 7; log 2026-12-16/third-party-red.json; README section added. Round 49 complete.

## Round 50 (Dec 16)

- Piece 1: heal:live loops: refusals and empty replies fed back per row, up to 3 rounds per row, 60,000-token budget, stop on green or budget, per-round summary; small-hunk prompt fixed TextField's no-hunks cap. Recorded run: 5 accepted, 2 refused, 1 without hunks, 8 calls, 15 → 7 red, 78 of 85 green, 35,001 tokens, ~$0.066 (log 2026-12-16/heal-live.json).
- Piece 2: second fresh-context judge review (docs/runs/2026-12-16/judge-review-opus-2.md): all five first-review findings still raised in some form; fixed in repo: end-card answer recorded, video line/submission date noted, queue sanitized, notes marked; heal:live prompt now states the gate pairing and G5 rules → rerun reached 85 of 85 green on its own in 2 rounds (7 accepted, 1 refused then accepted, 8 calls, 39,619 tokens, ~$0.073). Round 50 complete.

## Round 52 (Dec 16): the motion column — impact assessment, not started

Justin said yes to the motion column on Dec 16. This round assessed what it takes and stopped at a clean point without changing the grid, because the renumbering cannot be finished and checked in one piece without leaving the submission's numbers half-changed.

What the column is. A new `motion` grid column: the probe plays each row's transitions with reduced motion off (getAnimations after a hover/focus/state change), compares the duration and easing with the motion tokens (`ref.motion.duration.fast` 150 ms, `normal` 250 ms, `easing.standard`), and replays with `prefers-reduced-motion: reduce` to check they collapse. New rules M1 (duration or easing off the token) and M2 (reduced motion not honoured). 12 rows x 8 columns + orders-empty@rest = 97 tiles (98 if orders-empty also gets a motion tile, which is where the "98" in earlier notes came from).

Why it is a cascade, not a column:
- Our library: transitions only in Switch (2) and Tabs (1) plus the Button spinner animation, all naming the motion tokens (`check:motion` passes), so our 12 motion tiles should pass at pass 1: 97 tiles, 82 green, 15 red (the same 15), healed 97 of 97.
- Third-party libraries carry their own literal transitions: Mantine's styles.css has 16 `transition: background-color 150ms ease` rules and 4 `transition: width var(--progress-transition-duration, 100ms) ease`; Radix Themes has literal 40 ms and 120 ms transitions; Chakra's recipes declare their own. So the motion tiles will fail on mounted Mantine, Radix, Chakra and Storybook rows at pass 1 AND after their current fixpacks: each of those libraries needs new patches (transition overrides using the motion tokens on the mapped parts), new accepted patches in five fixpacks, and re-run heal/replay logs. Mantine would drop below 71 of 97 until healed; Radix and Chakra below 97 of 97.
- The gate recheck gains 12 motion probes per patch, so every recheck time, replay time, swap time, heal:live round and check:judge step time changes.
- Published-number surface: 154 "85" in README.md, 55 in JUDGE.md, 64 in docs/runs/README.md, 140 in the overview page HTML, 11 scripts with hard-coded expectations (demo-extract, demo-heal, check-replay, check-swap, check-storybook, check-tokens, adapter, build-tokens-example, cut, cut-60, run-grid), 7 fixpacks, 5 adapters, and every log and screenshot under docs/runs (replay-heal, swap-grid, storybook, storybook-custom, mantine/radix/chakra, third-party-red, heal-live, image route). All need re-running, not just editing, and the overview page needs a redeploy with old and new numbers side by side.
- The film says 85 tiles and its text cannot change except the Sunday end-card line (70 to 29 turns, Justin's answer), so a 97-tile repo would contradict the film a judge watches.

What a fresh full round (or two) would do, in order: (1) spec + probe + scoring + engine/run-grid motion jobs with our library only, expecting 97 tiles / 82 green / 15 red and 97 of 97 healed; (2) new motion patches for the Mantine, Radix, Chakra, Storybook and rc-switch fixpacks through the gate (live runs, model calls), then re-run every demo and check and save the logs; (3) renumber README, JUDGE, runs index (old and new side by side) and the overview page, redeploy only dextractor/overview; (4) check:judge --remote full table. If that cannot start with a fresh context well before Sunday 2 PM ET, cut the motion column and keep the 85-tile figures, which match the film.

## Round 55 (Dec 16): motion column steps 3-4

- Step 3 finished (ce4eb15): README, JUDGE.md, docs/runs/README.md and the overview page (deployed, reviews-site 5d6f51d) renumbered to 97 tiles with the 85-tile figures side by side; video-recorded-on-85-tiles line in README and JUDGE.md; third-party-red and demo:image re-run at 97 tiles; Image lane wording kept. Step 4: check:judge --remote full.

## Round 56 (Dec 16): third fresh-context judge review

- docs/runs/2026-12-16/judge-review-3.md: all earlier findings still raised in some form, plus one new: the 85-to-97 renumbering left contradictions in README/JUDGE (fixed: video line 83, swap 184, Chakra 212, 6→7 patches 224, 14→16 policy tiles 278/280, JUDGE "seven conditions"/"14 to 16 red"); README's 5,033-char paragraph split; submission-packet internal note removed; planning-session model counts added as evidence for the end-card "32 planning turns" line (planning-session-models.json).

## Round 57 (Dec 16): replay:nexus and a second heal:live run at 97 tiles

- `npm run replay:nexus` (no key): replays the recorded heal:live replies (12 replies, 7 accepted, 3 refused, 2 without hunks) through the gate in order; reproduces the recorded run (96 of 97 green); prints served model, tokens, latency and gate decision per reply and links to heal-live-transcript.json#attempt-n; labelled a replay of recorded model output; in check:judge -- --core (13 steps; full 21).
- heal:live re-run at 97 tiles with the motion rules, 4 rounds: 7 accepted, 3 refused, 2 without hunks, 12 calls, 69,067 tokens, 96 of 97 green (TextField@zoom200 left red); recorded honestly in heal-live.json and heal-live-transcript.json.

## Round 58 (Dec 16): live heal reaches 97 of 97

- heal-live prompt states the FIDELITY_PIXELS rule in plain terms and gains --row-max-tokens; run at 97 tiles: 7 accepted, 3 refused, 3 without hunks, 13 calls in 4 rounds, 97 of 97 green (stopped on grid green), 62,994 tokens, about $0.160 (TextField@zoom200 fixed in round 1). replay:nexus re-recorded from it: 97 of 97 green. Docs and overview updated.
