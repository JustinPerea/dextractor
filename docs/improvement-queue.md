# Improvement queue (Dec 15, after Justin said "not ready to submit")

Ranked by what raises the Indie criteria most: verified Nexus use, originality, ambition, and a project that works end to end. Each entry says what it costs and how it is checked. The judge path (fresh clone, `npm ci`, `npx playwright install chromium`, `npm run demo:extract`, `engine:full`) must pass after every piece, and main stays shippable.

Credit watch: the Pro balance lives on the Fireworks dashboard; this repo can only count what it spent. Session so far: 1,511 requests, 1,392 of them Fireworks-served (`nexus claude usage --session <this session> --json`). Each report carries the number. Stop new work when the Fireworks count gets close to the cap, keeping enough for one final heal run on camera.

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

## 6. Motion tokens from a screen recording (originality, highest risk)

The plan's video source: measure durations and easing from a recorded interaction and emit motion tokens. Original, but a measurement pipeline of its own, and the grid has no column for motion today.

- Cost: high. Only if 5 lands early and credits allow.
- Raises: ambition. Risk: half-built at the deadline.

## 7. Figma source (skip)

Needs a personal access token, so a judge cannot run it and it cannot go in the repo. The plan already marks it as a source that ships only if it is real. Not worth the risk.

## 8. Dialog and Toast components (skip this week)

Two more components would change the 85-tile grid, the video, and every number on the page. Ambition without enough time to re-prove the whole matrix.

## Status, 2026-12-15

Done: 1, 3, 4, the engine-URL fix and 5 (PDF source). Dropped: 2. Next: 6 (motion tokens), if it can be done inside a day; otherwise the queue is empty and the remaining work is the final re-render and tag. The judge path (fresh clone, npm ci, demo:extract, engine:full) was re-run and passes after each commit. Nexus at this point: 1,571 requests, 1,457 Fireworks-served; Prime read the dashboard at 10:50 ET: Pro pass 25% used, session window 30%, 8 days left.

## Order of work

1 → 2 → 3 → 4, then 5 if the week allows. Each lands as its own commit with the judge path re-run, and a short report to Prime every two or three pieces (with the Fireworks request count and a still when something visible changed).
