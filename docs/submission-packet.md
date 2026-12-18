# Submission packet (nothing submitted)

Every field below is the exact text to paste into the HackerSquad form, plus what goes through the private channel and what stays in the repo. Justin submits.

## 1. Repository

`https://github.com/JustinPerea/dextractor` (public, default branch `main`).

## 2. Overview

**Intended user.** Design-system teams: the people who own a component library and get the bug report when the same button renders wrong at 200% zoom, in Arabic, in dark mode, or with a table full of long data. Nobody has time to check the whole matrix after each token change, so those failures reach users first.

**Problem.** A design system can look right in a demo and still break in the conditions its users meet. Every one of those conditions is a way the same component can break, and the failures are small, real and reported by users.

**Approach.** Dextractor reads a real site's design system with dembrandt (robots.txt first, no model call), writes DTCG tokens where every value carries its reason, generates ten components and two screens from those tokens, and scores 97 tiles: ten components and two screens under eight conditions (rest, 320 px, 200% zoom, long text, RTL, dark, max data, motion), plus the empty-orders case. A gate decides every fix, and fixer subagents under Fireworks Nexus Auto heal what fails. Change the reference and only the tokens change, so the same healed library runs on a different brand.

A fresh clone runs the whole pipeline with no keys and no accounts (`npm run demo:extract`), and the video, with Justin's voice over the cut, shows justinperea.com from extraction to 97 of 97 green, with the heal filmed live through the gate on December 16 (the extraction takes are from the first film on December 15; the grid, heal, swap and diff were re-filmed on the 97-tile grid; the image route, the Mantine replay and a URL run on the grid page were filmed on December 18, with no model call).

Six source kinds run the same loop: a website, a picture, a brand-guide PDF, a DTCG token export, a screen recording, and a merge of several sources with every token recording where it came from. On the 85-tile grid, before the motion column was added, ten public sites (justinperea.com, stripe.com, vercel.com, github.com, linear.app, developer.mozilla.org, figma.com, caniuse.com, excalidraw.com and supabase.com) went from their first build to 85 of 85 in one heal round; the first attempt on linear.app stopped on a white-on-white measured button pair, which turned out to be our normalizer keeping an unreadable pair, and after the repair the re-run reached 85 of 85. On the 97-tile grid, the adapter mounts three outside MIT libraries and heals them through the same gate (Mantine 80 of 97 green with 16 tiles accepted by policy, Radix Themes 94 of 97, Chakra UI 96 of 97; the tiles left red are each library's own motion), and a bundled Storybook kit goes from 97 red to 97 of 97. A picture takes the same path with `npm run demo:image` (no keys: 97 tiles, 19 red), and its recorded heal through Nexus went from 19 red to 2, which `npm run replay:image` replays through the gate with no model.

## 3. Builders, track, agent, model option

| Field | Text |
| --- | --- |
| Builders | Justin Perea (solo) |
| Track | Indie |
| Coding agent | Claude Code |
| Nexus model option | Nexus Auto, open and closed models |

## 4. How Nexus activity connects to this project (private channel)

Nexus was connected to one Claude Code profile for the whole build, and every `nexus claude` command ran with that profile's `--settings-path` and `--data-dir`. All of the entry's code was written in that session, and the heal loop runs from it: each fixer is a Claude Code subagent whose turns Nexus Auto routes.

In the heal the video shows (re-filmed live on the 97-tile grid, December 16), Nexus Auto routed all 25 fixer turns of the seven fixer subagents to Claude Opus (`claude-opus-5-5`): 11 gate decisions, 7 accepted, 4 refused, 97 of 97 green 29.6 s after the first accepted patch (`docs/runs/2026-12-16/film-heal-97-attribution.json`, with a redacted transcript excerpt beside it). The planning session before the build, 224 assistant messages, stayed on Claude Opus (`docs/runs/2026-12-16/planning-session-models.json`). In the first filmed heal (December 15, 85-tile grid), Nexus Auto routed all 29 fixer messages of six fixers to DeepSeek V4.1 Flash on Ultra-fast (`docs/runs/2026-12-15/film-heal-A-attribution.json`). `docs/runs/README.md` maps every number in the video to its log.

## 5. Prior work and AI disclosure

Also in the README under "Prior work and AI assistance". Paste this. **New wording, still waiting for Justin's yes:** the sentence on the coordinator session (December 17) in the second paragraph; it is not yet in the README.

> Dextractor was started on December 14, 2026, in a new repository, and every line of its code was written during the buildathon with Claude Code under `nexus claude` (Nexus Auto, open and closed models). Nothing before that date contains code, schemas or fixtures.
>
> Two agents outside Nexus helped as read-only planning and review agents: Prime, my planning agent, wrote the build plan and read results during the week, and Neon, an outside review agent, reviewed the plan, the scoring spec, the gate and the submission. Neither wrote any code in the repository. A coordinator session (Claude, on a separate account, not through Nexus) joined on December 17, planned the final step and the re-cut and checked results; it wrote no code and no committed content. Any Claude review subagents that read code during the week ran inside the Nexus-connected profile.
>
> It borrows ideas, not code, from my own earlier project design-agent (private, Nov-Dec 2026): the model of a component as a function plus a look; slots with machine-checkable limits; reasons stored in DTCG `$description` and `$extensions`; color roles for contrast pairs; spring tokens and their settle time; and UI lint rules whose thresholds come from WCAG 2.2. The default motion springs are the ones on design.justinperea.com. Plan section 4 has the concept-by-concept table.
>
> Third-party code and tools: dembrandt (MIT), `@google/design.md` (Apache-2.0), Base UI (MIT), Mantine (MIT), Radix Themes (MIT), Chakra UI (MIT), Emotion (MIT), Storybook (`@storybook/react`, `storybook`; MIT), React and react-dom (MIT), Vite and `@vitejs/plugin-react` (MIT), Playwright (Apache-2.0), pdfjs-dist (Apache-2.0), the MCP SDK (MIT), culori (MIT), pixelmatch (ISC), pngjs (MIT), postcss (MIT), ajv and ajv-formats (MIT), yaml (ISC), zod (MIT), tsx (MIT), ffmpeg (LGPL/GPL, called as a binary) and TypeScript (Apache-2.0). The README lists every one with what it does.

## 6. Video

- **File:** `footage/dextractor-voice-cut.mp4`, rendered by `scripts/cut-voice.ts` (manifest beside it: `footage/dextractor-voice-cut.json`), copied to `footage/dextractor-final-cut.mp4` after Justin's look at the voiced cut. 1920x1080, H.264 with an AAC voice track, captions burned in so it reads with the sound off, English. About 2:15 at nominal beat lengths; the final length and the beat timings come from the manifest at the final assembly, because each beat runs as long as its voice file.
- **Presenter:** Justin, in his own recorded voice over the cut, one audio file per beat (the rules require a human speaker; no AI voice, no music). The voice is levelled to about -16 LUFS. The previous cut (`scripts/cut-97.ts`, `footage/dextractor-preview-97.mp4`, 109.4 s, captions only) stays on disk unchanged as the fallback.
- **Picture rules:** trims, crops and held frames only, nothing sped up; hard cuts; close-ups are animated crops. The live heal plays in real time without a cut. Where a take skips time (the Mantine replay and the URL run), the skipped seconds are shown on screen, and the Mantine take is labelled a replay.
- **The ten beats, in the order the form asks for:** the problem (01 cold open: the grid going from 20 of 97 red to 97 of 97 green; 02 Button at 200% and Badge in dark mode, who it is for); the walkthrough (03 extraction of justinperea.com, tokens with provenance, the ten components; 04 the image route, `npm run demo:image`; 05 how Nexus was used: one Claude Code session under `nexus claude` on Nexus Auto, fixers as subagents with two MCP tools); the working demo with a real input (06 the live heal of December 16 in real time: seven fixers, 7 accepted, 4 refused with the Checkbox refusal shown, 97 of 97 green 30 s after the first accepted patch; 07 the swap to goodmachines.ai, 19 red on a fresh library, 0 red and 0 new fixes on the healed one, and back; 08 unmodified Mantine replayed through the gate from the grid page's Library menu, 97 of 97 red to 80 of 97 green with 16 tiles accepted by policy and Button@motion red, then www.gov.uk typed into Run, 20 of 97 red in 26 s; 09 the diff drawer and the export folder); the favorite feature (10, the end card).
- **Closing line (end card, said aloud by Justin and on the card):** "My favorite feature about Fireworks Nexus is… The routing. In the heal you just saw, Nexus Auto sent all 25 fixer turns to Claude Opus. In the December 15 heal, all 29 fixer messages went to DeepSeek V4.1 Flash on Ultra-fast. Same Claude Code session."
- **Where each number comes from:** `docs/runs/README.md`; the takes filmed on December 18 are under "The voice cut's new takes".

## 7. Private channel only

- Two redacted screenshots from the Nexus web dashboard of Justin's registered account, as the rules ask for usage proof: first Analytics → Usage (models, usage and spend), then Savings (estimated savings).
- The note in section 4.

Nothing else goes through the private channel. The repo and the video contain no credentials, no usage evidence and no personal data.

## 8. Timestamped copy

- A new annotated tag `submission-<date>` (named for the day it is made, after Justin's final look) on the final commit, local only.
- `dextractor-submission-<date>.zip` beside the repo, made with `git archive` from that tag.
- The earlier tag `submission-2026-12-15` and its zip stay as they are; they describe the first cut.

## 9. Before pressing submit

- Push the new tag: `git push origin submission-<date>`.
- Upload the video and paste the repo URL.
- Check the deadline: Sunday, December 20 at 8:59 PM PST (Monday, December 21 at 04:59 UTC), which is Sunday 11:59 PM ET (from the rules page, read December 18).
