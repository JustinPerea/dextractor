# Speed: wall-clock per stage, and the Fireworks turns

Every figure is measured on the runs of December 15, 2026, on one Mac, against the public sites named. The logs are in this folder; the per-stage timings come from `extractions/<slug>/meta.json` and the engine's own output.

## One extraction to a scored grid, by stage

| Stage | Time | Notes |
| --- | --- | --- |
| Extract, website (robots.txt, dembrandt in Chromium) | 9.8 s to 24.4 s | justinperea 9.8, goodmachines 9.9, MDN 10.1, vercel 10.2, caniuse 13.4, stripe 17.8, linear 21.8, figma 22.7, github 24.4 |
| Extract, PDF brand guide | 1.7 s | pdf.js, no browser |
| Extract, image or mood board | 1.5 s | OKLab clustering |
| Extract, video clip | 3.7 s | six keyframes plus the motion measurement |
| Extract, DTCG token JSON | 1.7 s | |
| Build the system (tokens, DESIGN.md, lint) | 0.2 s to 1.0 s | |
| Generate the library (10 components, 2 screens) | 13.6 s to 14.2 s | |
| Score 85 tiles | about 0.3 s | 22 pages probed |

A website extraction is dominated by the browser: the page load, the computed-style sweep and the screenshot. The other routes read a file and skip the browser entirely.

## The heal on Fireworks through Nexus

Measured from the filmed run on justinperea.com. Two different clocks are in the logs and both are stated here rather than blended.

| Measure | Value | Source |
| --- | --- | --- |
| The take's wall clock, 15 red to 85 of 85 | 56 s | the video's caption; the take runs 64 s and the caption reads 56 s from round start to green |
| The gate's own events, first patch to last | 37.0 s (05:06:57.245Z to 05:07:34.237Z) | `film-heal-A-grid.json`, `events` |
| Fixer turns | 70, across six fixer subagent transcripts in the window | `film-heal-A-model-mix.json` (`turns: 70`) and six `subagents/*.jsonl` files |
| Output tokens across those turns | 169,631 | `film-heal-A-model-mix.json` |
| Output tokens per turn | about 2,400 | 169,631 / 70 |
| Patches accepted | 7 | `film-heal-A-round-end.json` |
| Patches refused by the gate | 8 | `film-heal-A-grid.json` (15 events, 7 accepted) |
| Gate recheck per patch, median | 900 ms | `film-heal-A-grid.json`: 1204, 886, 883, 865, 1051, 933, 900 |
| Gate recheck across later runs | 800 ms to 1,500 ms | `demo:heal` and the known-site heals |

The gate's recheck is the fixed cost per patch: a Vite build, a per-instance pixel diff, the anti-cheat pass and a re-score of all 85 tiles. A fixer turn is the variable cost, and it is the turn Nexus Auto routes to an open Fireworks model.

`npm run demo:heal` replays the accepted patches through the same gate and reproduces the accepted side (six components, 85 of 85); it does not replay the refusals, which were the fixers' own wrong turns.

## After the packet changed

The fixer packet gained four worked examples in round 2 (paired force states, `min-height`, logical padding, fixing contrast on the text side). Turns per file dropped: Checkbox needed 13 to 22 turns before (stripe.com 22, github.com 16) and 3 to 4 after, and a whole site now heals in 6 to 8 accepted patches with no refusals on the common cases.

## What this is not

- Not a benchmark of model latency: no baseline at standard speed or on another model was run, so this table says how long the heal took, not how much faster Ultra-fast made it. The strongest evidence that the turns ran on Fireworks is the serving model ID (`deepseek-v4p1-flash-1017-ultrafast`, later `-1214-ultrafast`); the transcripts' `usage.speed` field reads `standard`, which is Claude Code's own field and says nothing about Fireworks' serving speed.
- Browser extraction and generation (about 35 s together) and the gate rechecks, not model latency, dominate the wall clock of a first build.
- Not measured on another machine. A slower Mac moves the browser stages, not the gate arithmetic.

## Where the fixer turns ran, and how the usage report counts them

Nexus's usage report showed 1,837 Fireworks-served requests and 2,218 in total for this session, and the Fireworks count stopped moving while the total kept climbing. The gap is a counting gap, not a routing change. The snapshot is `2026-12-15/nexus-split.json`.

- **The profile routes through the Fireworks gateway.** Its `ANTHROPIC_BASE_URL` is `https://api.fireworks.ai/inference` with `authMode: customHeader`. Turns Auto assigns to a Fireworks model are billed by Fireworks and counted as Fireworks-served. Turns it assigns to a Claude model (the 114 Claude Opus turns of the main session) are Claude models; the report lists them as not Fireworks-served.
- **What changed is the model name.** Nexus Auto served the filmed run's 70 fixer turns with `deepseek-v4p1-flash-1017-ultrafast`. From round 9 onward Auto served fixer turns with `deepseek-v4p1-flash-1214-ultrafast` (a newer DeepSeek V4.1 Flash build): 246 turns, plus 21 of `deepseek-v4p1-flash-1214`.
- **The report has no price row for the 1214 IDs.** `nexus claude usage` marks those rows `priced: false`, `rates: null`, `fireworks: false` and lists them under `unpriced` (267 rows when this was checked). The engine's Nexus meter attributes every non-Claude model to Fireworks, because the model IDs are Fireworks models and the gateway is Fireworks'.

The split at the last read: 2,298 requests, of which 1,850 were counted as Fireworks-served by the report and 334 more are unpriced DeepSeek rows (1,850 + 334 = 2,184 Fireworks turns), and 114 are Claude Opus.
