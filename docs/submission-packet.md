# Submission packet (nothing submitted)

Every field below is the exact text to paste into the HackerSquad form, plus what goes through the private channel and what stays in the repo. Justin submits.

## 1. Repository

`https://github.com/JustinPerea/dextractor` (public, default branch `main`).

## 2. Overview

**Intended user.** Design-system teams: the people who own a component library and get the bug report when the same button renders wrong at 200% zoom, in Arabic, in dark mode, or with a table full of long data. Nobody has time to check the whole matrix after each token change, so those failures reach users first.

**Problem.** A design system can look right in a demo and still break in the conditions its users meet. Every one of those conditions is a way the same component can break, and the failures are small, real and reported by users.

**Approach.** Dextractor reads a real site's design system with dembrandt (robots.txt first, no model call), writes DTCG tokens where every value carries its reason, generates ten components and two screens from those tokens, and scores 85 tiles: ten components and two screens under seven conditions. A gate decides every fix, and fixer subagents under Fireworks Nexus Auto heal what fails. Change the reference and only the tokens change, so the same healed library runs on a different brand.

A fresh clone runs the whole pipeline with no keys and no accounts (`npm run demo:extract`), and the video shows a real run from extraction to 85 of 85 green.

The same pipeline ran on four public sites after the video was cut: linear.app, stripe.com, vercel.com and github.com. All four went from their first build to 85 of 85 in one heal round. The first attempt on linear.app stopped on a white-on-white measured button pair, which turned out to be our normalizer keeping an unreadable pair; it is repaired, and the re-run reached 85 of 85.

## 3. Builders, track, agent, model option

| Field | Text |
| --- | --- |
| Builders | Justin Perea (solo) |
| Track | Indie |
| Coding agent | Claude Code |
| Nexus model option | Nexus Auto, open and closed models |

## 4. How Nexus activity connects to this project (private channel)

Nexus was connected to one Claude Code profile for the whole build, and every `nexus claude` command ran with that profile's `--settings-path` and `--data-dir`. All of the entry's code was written in that session, and the heal loop runs from it: each fixer is a Claude Code subagent whose turns Nexus Auto routes.

In the filmed run, 70 fixer turns went to DeepSeek V4.1 Flash on Ultra-fast while 32 planning turns stayed on Claude Opus in the same session (`docs/runs/2026-12-15/film-heal-A-model-mix.json` and `film-heal-A-main-session.json`). The rest of that folder holds the per-run logs behind every number in the video.

## 5. Prior work and AI disclosure

Also in the README under "Prior work and AI assistance". Paste this:

> Dextractor was started on December 14, 2026, in a new repository, and every line of its code was written during the buildathon with Claude Code under `nexus claude` (Nexus Auto, open and closed models). Nothing before that date contains code, schemas or fixtures.
>
> Two agents outside Nexus helped as read-only planning and review agents: Prime, my planning agent, wrote the build plan and read results during the week, and Neon, an outside review agent, reviewed the plan, the scoring spec, the gate and the submission. Neither wrote any code in the repository. Any Claude review subagents that read code during the week ran inside the Nexus-connected profile.
>
> It borrows ideas, not code, from my own earlier project design-agent (private, Nov-Dec 2026): the model of a component as a function plus a look; slots with machine-checkable limits; reasons stored in DTCG `$description` and `$extensions`; color roles for contrast pairs; spring tokens and their settle time; and UI lint rules whose thresholds come from WCAG 2.2. The default motion springs are the ones on design.justinperea.com. Plan section 4 has the concept-by-concept table.
>
> Third-party code and tools: dembrandt (MIT), `@google/design.md` (Apache-2.0), Base UI (MIT), React, Vite, Playwright (Apache-2.0), the MCP SDK, culori (MIT), pixelmatch (ISC), pngjs (MIT), postcss (MIT), ajv (MIT), yaml (ISC), zod (MIT), tsx (MIT), ffmpeg (LGPL/GPL, called as a binary) and TypeScript (Apache-2.0). The README lists every one with what it does.

## 6. Video

- **File:** `footage/dextractor-final-cut.mp4`, 109.4 s, 1920x1080, H.264, captions burned in, no presenter, English.
- **Sections the form asks for:** the problem and who it is for (0-5 s), the walkthrough and Nexus use (5-43 s), the working demo (43-103 s: heal, swap, diff, export), the favorite feature (103-109 s).
- **What it shows:** one real run on justinperea.com: extraction, ten components, 15 of 85 red, six fixer subagents, the gate refusing what does not hold, 85 of 85 green, the token swap to goodmachines.ai, and the export.

## 7. Private channel only

- The redacted Nexus dashboard screenshot from Justin's registered account (Prime attached it to item 334), showing models, usage and spend, and estimated savings.
- The note in section 4.

Nothing else goes through the private channel. The repo and the video contain no credentials, no usage evidence and no personal data.

## 8. Timestamped copy

- Annotated tag `submission-2026-12-15` on the final commit, local only.
- `dextractor-submission-2026-12-15.zip` beside the repo, made with `git archive` from that tag.

## 9. Before pressing submit

- Push the tag: `git push origin submission-2026-12-15`.
- Upload the video and paste the repo URL.
- Check the deadline: Monday, December 21, 07:59 UTC (Sunday, December 20, 11:59 PM PST).
