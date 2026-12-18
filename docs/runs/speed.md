# Speed: wall-clock per stage, and the Fireworks turns

Every figure is measured on the runs of December 15, 2026, on one Mac, against the public sites named. The logs are in this folder; the per-stage timings come from `extractions/<slug>/meta.json` and the engine's own output.

## One extraction to a scored grid, by stage

| Stage | Time | Notes |
| --- | --- | --- |
| Extract, website (robots.txt, dembrandt in Chromium) | 9.3 s to 24.4 s | stage-timings.json: justinperea 10.0, goodmachines 9.9, MDN 10.1, vercel 10.2, caniuse 10.5, stripe 17.8, figma 20.0, linear 21.8, github 24.4, supabase 10.8, excalidraw 9.3 |
| Extract, PDF brand guide | 1.7 s | pdf.js, no browser |
| Extract, image or mood board | 1.5 s | OKLab clustering |
| Extract, video clip | 3.7 s | six keyframes plus the motion measurement |
| Extract, DTCG token JSON | 1.7 s | |
| Build the system (tokens, DESIGN.md, lint) | 0.2 s to 1.0 s | |
| Generate the library (10 components, 2 screens) | 13.6 s to 14.2 s | |
| Score 85 tiles | about 0.3 s | 22 pages probed |

A website extraction is dominated by the browser: the page load, the computed-style sweep and the screenshot. The other routes read a file and skip the browser entirely.

## The heal on Fireworks through Nexus

Measured from the heal the video shows: the live re-film on the 97-tile grid, December 16 (`2026-12-16/film-heal-97-attribution.json`). The voice cut (`scripts/cut-voice.ts`) plays this take in real time from its start to 97 of 97 without a cut (beats 05 and 06); the earlier captions-only cut skipped 4 s of it, shown on screen.

| Measure | Value | Source |
| --- | --- | --- |
| First accepted patch to 97 of 97 | 29.6 s (16:21:00.574Z to 16:21:30.171Z) | `film-heal-97-attribution.json`, `captions`; the video says 30 s |
| Fixer turns | 25 assistant messages across seven fixer subagent transcripts, all `claude-opus-5-5` | `film-heal-97-attribution.json` (`transcriptTotals`) |
| Output tokens across those turns | 12,551 | `film-heal-97-attribution.json` (`transcriptTotals`) |
| Patches accepted / refused | 7 / 4 | `film-heal-97-attribution.json` (`summary`, and `gate.roundResult`) |
| Gate recheck per patch, median | 1,785 ms | `film-heal-97-attribution.json`: 2204, 1672, 1691, 1732, 1785, 2065, 1816 |

Measured from the first filmed heal on justinperea.com (December 15, 85-tile grid, the first cut). Two different clocks are in the logs and both are stated here rather than blended.

| Measure | Value | Source |
| --- | --- | --- |
| The take's wall clock, 15 red to 85 of 85 | 56 s | the first cut's caption; the take runs 64 s and the caption reads 56 s from round start to green |
| The gate's own events, first patch to last | 37.0 s (05:06:57.245Z to 05:07:34.237Z) | `film-heal-A-grid.json`, `events` |
| Fixer turns | 29 assistant messages across six fixer subagent transcripts in the window (70 transcript lines: a message is written once per content block, each line repeating its usage; the earlier model-mix log counted lines) | six `subagents/*.jsonl` files, joined in `film-heal-A-attribution.json` (`transcriptTotals`) |
| Output tokens across those turns | 63,006 (169,631 summed per transcript line, which repeats each message's usage) | `film-heal-A-attribution.json` (`transcriptTotals`) |
| Output tokens per assistant message | about 2,170 | 63,006 / 29 |
| Patches accepted | 7 | `film-heal-A-round-end.json` |
| Patches refused by the gate | 8 | `film-heal-A-grid.json` (15 events, 7 accepted) |
| Gate recheck per patch, median | 900 ms | `film-heal-A-grid.json`: 1204, 886, 883, 865, 1051, 933, 900 |
| Gate recheck across later runs | 800 ms to 1.5 s, with an outlier of 6.5 s on a cold run | `demo:heal` and the known-site heals |

The gate's recheck is the fixed cost per patch: a Vite build, a per-instance pixel diff, the anti-cheat pass and a re-score of all 85 tiles. A fixer turn is the variable cost, and it is the turn Nexus Auto routes to an open Fireworks model on the Ultra-fast variant (measured below).

`npm run demo:heal` replays the accepted patches through the same gate and reproduces the accepted side (six components, 85 of 85); it does not replay the refusals, which were the fixers' own wrong turns.

## After the packet changed

The fixer packet gained four worked examples in round 2 (paired force states, `min-height`, logical padding, fixing contrast on the text side). Turns per file dropped: Checkbox needed 13 to 22 turns before (stripe.com 22, github.com 16) and 3 to 4 after, and a whole site now heals in 6 to 8 accepted patches with no refusals on the common cases.

## Measuring Ultra-fast through Nexus

Fireworks' own docs say how Ultra-fast is chosen: it is a model ID, not a header, parameter or account toggle. "To use Ultra-fast, change the `model` ID as listed below": `accounts/fireworks/routers/deepseek-v4p1-flash-1017-ultrafast` against the standard `accounts/fireworks/models/deepseek-v4p1-flash-1017` (docs.fireworks.ai/serverless/serverless-modes; fireworks.ai/blog/ultra-fast-now-generally-available). A request reports no speed field; the model ID in the response is the evidence.

**Direct calls to a model ID are refused on this account.** Asking `/v1/chat/completions` for any of the four DeepSeek IDs directly returns 403: "Your Nexus plan includes the Nexus router (firerouter, nexus or auto) and Claude and GPT models. Model ... is not included." So the entry cannot pick standard or ultra-fast itself; only the router can.

**Through the router, measured.** Same prompt, `max_tokens: 400`, non-streaming, wall time from request to response, run on December 15, 2026 against `https://api.fireworks.ai/inference/v1/messages` with the profile's key:

| Router alias | Served model | Requests | Tokens per second | Median |
| --- | --- | --- | --- | --- |
| `firerouter` | `deepseek-v4p1-flash-1214` (standard) | 6 | 128 to 166 | 143 |
| `auto` or `nexus` | `deepseek-v4p1-flash-1214-ultrafast` | 12 | 186 to 366 | 283 |

Every `auto` and `nexus` request was served by the `-ultrafast` model; every `firerouter` request by the standard one. The median is about 2.0 times higher for the Ultra-fast variant on these short, non-streaming requests. The numbers are well below the 1,200 tokens per second Fireworks quotes for streaming: this is a 400-token response measured end to end including the first token, and the server reports no per-request speed field (`usage.speed` is absent from the API response; the `standard` in Claude Code's transcript is Claude Code's own field).

**A fixer-shaped streaming request, measured December 16, 2026** (`npm run bench:nexus`, log `2026-12-16/bench-nexus.json`). The request is the shape of a real fixer turn: the Button pass-1 defect packet and look file from the justinperea.com run in, the fixer instruction as the system prompt, `max_tokens` 3000, streaming, six rounds per alias. The router picks the model per request, so the table groups by the model that served it (from the response's `model` field):

| Served model | Requests | Via | Tokens per second, whole request | Median time | Median output tokens | First byte |
| --- | --- | --- | --- | --- | --- | --- |
| `deepseek-v4p1-flash-1214-ultrafast` | 4 | `auto` | 790 (median; 743 to 831) | 3.7 s | 3,000 (two hit `max_tokens`) | 744 ms |
| `glm-5p3` | 8 | `firerouter` (6) and `auto` (2) | 90 (median; 74 to 97) | 6.1 s | 520 | 1,414 ms |

On this prompt `firerouter` chose `glm-5p3` on all six requests; `auto` chose the DeepSeek Ultra-fast variant on four of six. When Ultra-fast served the request it ran at a median 790 tokens per second over the whole request (streaming, including the first byte), 8.8 times the 90 tokens per second `glm-5p3` gave on the same prompt, and wrote three times as many output tokens in a shorter time. That difference is the routed model plus the Ultra-fast variant, not Ultra-fast alone: the same-model comparison on this account is the short non-streaming table above (143 against 283 tokens per second), because direct calls to a model ID are refused. The stream arrives in buffered bursts, so tokens per second is output tokens over the whole request time, not a per-chunk rate.

**The paired streaming comparison, measured December 16, 2026** (`npm run bench:nexus -- --rounds 8 --out bench-nexus-paired.json`, log `2026-12-16/bench-nexus-paired.json`). The same fixer-shaped request as above (Button pass-1 defect packet and look file in, fixer instruction, `max_tokens` 3000, streaming), over the three router aliases this plan includes (`firerouter`, `auto`, `nexus`), eight rounds each, the three requests of a round back to back in a rotating order so no alias always runs first. 24 requests, all answered.

| Served model | Requests | Via | Tokens per second, whole request | Median time | Median output tokens | First byte |
| --- | --- | --- | --- | --- | --- | --- |
| `deepseek-v4p1-flash-1214-ultrafast` | 6 | `auto` (3), `nexus` (3) | 968 (median; 756 to 1,030) | 2.9 s | 2,949 (two hit `max_tokens`) | 638 ms |
| `glm-5p3` | 18 | `firerouter` (8), `auto` (5), `nexus` (5) | 93 (median; 80 to 103) | 4.8 s | 456 | 1,088 ms |

Paired within a round, same served model: `glm-5p3` came back through all three aliases, so those pairs isolate the alias. `firerouter` against `auto`: 92 against 96 tok/s (median ratio 1.05×, 5 pairs); `firerouter` against `nexus`: 97 against 91 (0.96×, 5 pairs); `auto` against `nexus`: 96 against 84 (0.91×, 3 pairs). The alias made no material difference when the model was the same. `auto` and `nexus` each served the Ultra-fast variant on three of eight rounds and only round 1 had both on it (one pair: 980 against 772 tok/s); `firerouter` chose `glm-5p3` on all eight. On this prompt the Ultra-fast variant ran at a median 968 tokens per second against `glm-5p3`'s 93 (10.4×), writing about six times as many output tokens in a shorter time; as above, that difference is the routed model plus the Ultra-fast variant, not Ultra-fast alone. The boost window was active for this run: the Ultra-fast variant was served under its `-ultrafast` model ID at 06:12 UTC on December 16.

**Which model wrote each patch.** `npm run attribute:patches` joins the six fixer subagent transcripts to the 15 gate decisions of the first filmed heal (Dec 15) by component and by the `submit_patch` call that precedes each event (log `film-heal-A-attribution.json`). All 15 decisions were written by `deepseek-v4p1-flash-1017-ultrafast`: 7 accepted and 8 refused, 23 assistant turns and 61,691 output tokens in the turns that led to a submit (the six transcripts as a whole: 29 assistant messages, 63,006 output tokens). The model, turns, output tokens and gate time are on every event, so the routing claim is attached to the patches themselves, not only to the session. The join also corrected the turn count: the earlier model-mix log counted transcript lines (70) rather than assistant messages (29), and summed each message's output tokens once per line.

**The router's own hunks through the gate.** `npm run fix:nexus` sends the real Button defect packet and look file (13,010 bytes, 3 defects) to the Nexus router (`auto`, streaming, `max_tokens` 4000), parses the hunks from the model's reply and submits them to the engine's gate, no Claude Code session and no fixer subagent. One run on December 16, 2026 (`2026-12-16/fix-nexus.json`): served `glm-5p3`, 174 output tokens, first byte 1,582 ms, one hunk (min-height with the same token for the 200% zoom clip, logical padding for RTL), **accepted** by the gate, recheck 1,485 ms, red tiles 15 → 13. The reply is nondeterministic; the log records one run.

**The boost window.** The Ultra-fast speed measured here ran inside an account-level boost window: the Nexus Claude Code mod reads it from the Fireworks gateway (`nexusUltrafastStatus`) and the cached record shows it active from 2026-12-15T03:04:27Z to 2026-12-15T23:59:59Z, which is what the "Ultra-fast 3h 26m left" in the status line counts down. Fireworks' promotion gives a share of Pro accounts Ultra-fast for 24 hours each day while it runs; a Fireworks team member's post on the day said "To start things off X is 100", so all Pro accounts had it that day. When the window closes, Nexus Auto still routes the same turns to the same DeepSeek models, at standard speed, until the next window opens. None of the judge-path commands are affected: `demo:extract`, `demo:heal` and `npm run demo` make no model calls, and the heal replay goes through the gate. Only a live heal with fixer subagents would run at standard speed outside a window.

**What this means for the entry.** Nexus Auto served every fixer turn with a `-ultrafast` model ID, which is Fireworks' selection mechanism for Ultra-fast, and a router request through this account runs about twice as fast on the Ultra-fast variant as on the standard one. Nothing in the profile needs changing; nothing only Justin can turn on was missing. A head-to-head measurement of the two model IDs directly would need an account whose plan allows direct model calls.

## What this is not

- Not a benchmark of model latency: the heal table says how long the heal took. The Ultra-fast evidence is separate and is in the section above: the serving model ID, and a router measurement of 283 against 143 tokens per second.
- Browser extraction and generation (about 35 s together) and the gate rechecks, not model latency, dominate the wall clock of a first build.
- Not measured on another machine. A slower Mac moves the browser stages, not the gate arithmetic.

## Where the fixer turns ran, and how the usage report counts them

Nexus's usage report showed 1,837 Fireworks-served requests and 2,218 in total for this session, and the Fireworks count stopped moving while the total kept climbing. The gap is a counting gap, not a routing change. The snapshot is `2026-12-15/nexus-split.json`.

- **The profile routes through the Fireworks gateway.** Its `ANTHROPIC_BASE_URL` is `https://api.fireworks.ai/inference` with `authMode: customHeader`. Turns Auto assigns to a Fireworks model are billed by Fireworks and counted as Fireworks-served. Turns it assigns to a Claude model (the 114 Claude Opus turns of the main session) are Claude models; the report lists them as not Fireworks-served.
- **What changed is the model name.** Nexus Auto served the first filmed heal's 29 fixer turns (70 transcript lines) with `deepseek-v4p1-flash-1017-ultrafast`. From round 9 onward Auto served fixer turns with `deepseek-v4p1-flash-1214-ultrafast` (a newer DeepSeek V4.1 Flash build): 246 turns, plus 21 of `deepseek-v4p1-flash-1214`.
- **The report has no price row for the 1214 IDs.** `nexus claude usage` marks those rows `priced: false`, `rates: null`, `fireworks: false` and lists them under `unpriced` (267 rows when this was checked). The engine's Nexus meter attributes every non-Claude model to Fireworks, because the model IDs are Fireworks models and the gateway is Fireworks'.

The split at the last read: 2,298 requests, of which 1,850 were counted as Fireworks-served by the report and 334 more are unpriced DeepSeek rows (1,850 + 334 = 2,184 Fireworks turns), and 114 are Claude Opus.
