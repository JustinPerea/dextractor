# Submission packet (nothing submitted)

Every field below is the exact text to paste into the HackerSquad form, plus what goes through the private channel and what stays in the repo. Justin submits.

## 1. Repository

`https://github.com/JustinPerea/dextractor` (public, default branch `main`).

## 2. Overview

**Intended user.** Design-system teams: the people who own a component library and get the bug report when the same button renders wrong at 200% zoom, in Arabic, in dark mode, or with a table full of long data. Nobody has time to check the whole matrix after each token change, so those failures reach users first.

**Problem.** A design system can look right in a demo and still break in the conditions its users meet. Every one of those conditions is a way the same component can break, and the failures are small, real and reported by users.

**Approach.** Dextractor reads a real site's design system with dembrandt (robots.txt first, no model call), writes DTCG tokens where every value carries its reason, generates ten components and two screens from those tokens, and scores 97 tiles: ten components and two screens under eight conditions (rest, 320 px, 200% zoom, long text, RTL, dark, max data, motion), plus the empty-orders case. A gate decides every fix, and fixer subagents under Fireworks Nexus Auto heal what fails. Change the reference and only the tokens change, so the same healed library runs on a different brand.

A fresh clone runs the whole pipeline with no keys and no accounts (`npm run demo:extract`), and the video shows justinperea.com from extraction to 97 of 97 green, with the heal filmed live through the gate on December 16 (the extraction takes are from the first film on December 15; the grid, heal, swap and diff were re-filmed on the 97-tile grid).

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

Also in the README under "Prior work and AI assistance". Paste this. **New wording, needs Justin's yes:** the sentence on the project coordinator session (December 17) in the second paragraph; it is not yet in the README.

> Dextractor was started on December 14, 2026, in a new repository, and every line of its code was written during the buildathon with Claude Code under `nexus claude` (Nexus Auto, open and closed models). Nothing before that date contains code, schemas or fixtures.
>
> Two agents outside Nexus helped as read-only planning and review agents: Prime, my planning agent, wrote the build plan and read results during the week, and Neon, an outside review agent, reviewed the plan, the scoring spec, the gate and the submission. Neither wrote any code in the repository. A project coordinator session joined on December 17 to plan and check the final step; it wrote no code. Any Claude review subagents that read code during the week ran inside the Nexus-connected profile.
>
> It borrows ideas, not code, from my own earlier project design-agent (private, Nov-Dec 2026): the model of a component as a function plus a look; slots with machine-checkable limits; reasons stored in DTCG `$description` and `$extensions`; color roles for contrast pairs; spring tokens and their settle time; and UI lint rules whose thresholds come from WCAG 2.2. The default motion springs are the ones on design.justinperea.com. Plan section 4 has the concept-by-concept table.
>
> Third-party code and tools: dembrandt (MIT), `@google/design.md` (Apache-2.0), Base UI (MIT), Mantine (MIT), Radix Themes (MIT), Chakra UI (MIT), Emotion (MIT), Storybook (`@storybook/react`, `storybook`; MIT), React and react-dom (MIT), Vite and `@vitejs/plugin-react` (MIT), Playwright (Apache-2.0), pdfjs-dist (Apache-2.0), the MCP SDK (MIT), culori (MIT), pixelmatch (ISC), pngjs (MIT), postcss (MIT), ajv and ajv-formats (MIT), yaml (ISC), zod (MIT), tsx (MIT), ffmpeg (LGPL/GPL, called as a binary) and TypeScript (Apache-2.0). The README lists every one with what it does.

## 6. Video

- **File:** `footage/dextractor-final-cut.mp4` (copied from `footage/dextractor-preview-97.mp4`, rendered by `scripts/cut-97.ts`, after Justin's final look), 109.4 s, 21 segments, 1920x1080, H.264, captions burned in, no presenter, English.
- **Sections the form asks for:** the problem and who it is for (0-5 s), the walkthrough and Nexus use (5-41 s), the working demo (41-103.4 s: heal 41-72.5 s, swap 72.5-89.9 s, soak card, diff, export), the favorite feature (103.4-109.4 s).
- **What it shows:** justinperea.com: extraction, ten components, 20 of 97 red, seven fixer subagents, the gate refusing what does not hold (a Checkbox fix with an unpaired disabled state), 97 of 97 green in 30 s with 7 accepted and 4 refused, every fixer turn routed by Nexus Auto to Claude Opus, the token swap to goodmachines.ai (19 red on its own pass-1 library, 0 red on the healed one) and back, the diff and the export. The soak card reports a December 15 result on the 85-tile grid (gov.uk and wikipedia.org, 85 of 85).
- **Closing line (end card):** "My favorite feature about Fireworks Nexus is… The routing. In the heal you just saw, Nexus Auto routed all 25 fixer turns, this run to Claude Opus. My 224 planning messages stayed on Claude Opus. Same Claude Code session."

## 7. Private channel only

- The redacted Nexus dashboard screenshot from Justin's registered account, showing models, usage and spend, and estimated savings.
- The note in section 4.

Nothing else goes through the private channel. The repo and the video contain no credentials, no usage evidence and no personal data.

## 8. Timestamped copy

- A new annotated tag `submission-<date>` (named for the day it is made, after Justin's final look) on the final commit, local only.
- `dextractor-submission-<date>.zip` beside the repo, made with `git archive` from that tag.
- The earlier tag `submission-2026-12-15` and its zip stay as they are; they describe the first cut.

## 9. Before pressing submit

- Push the new tag: `git push origin submission-<date>`.
- Upload the video and paste the repo URL.
- Check the deadline: Monday, December 21, 07:59 UTC (Sunday, December 20, 11:59 PM PST).
