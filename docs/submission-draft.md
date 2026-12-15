# Submission draft (for Justin to edit)

Everything here is a draft. Nothing has been submitted.

## Overview: intended user, problem, approach

**Who it is for.** Design-system teams: the people who own a component library and are the last line of defence when it renders at 320 px, at 200% zoom, in German, in Arabic RTL, in dark mode, or with a table full of maximum-length data.

**The problem.** A design system is easy to demo and hard to keep honest. Every one of those conditions is a way the same Button can break, and nobody has time to check the matrix by hand after each token change. The failures are small, real, and found by users first: a fixed 25 px height that clips a wrapped label at 200%, a badge label at 1.43:1 on its own measured fill in dark mode, physical padding that does not mirror in RTL.

**The approach.** Dextractor extracts a real site's design system with dembrandt (robots.txt first, no model call), writes DTCG tokens where every value carries its reason (measured, derived or inferred), generates ten components and two screens from those tokens, and scores 85 tiles: 10 components and 2 screens under 7 conditions. A gate decides every fix, and fixer subagents under Fireworks Nexus Auto heal what fails. Swap the reference and only the tokens change, so the same healed library runs on a different brand.

## The "who it's for" line for the video

The submission page asks the video to say who you are building for and the task they struggle with today. The cut shows the task but never names the person. One caption on the existing opening shot (`01-extract`, 0.3-3.5 s) closes that gap. Draft, to go in the same render as the end card:

- **Caption:** For design-system teams: one component has to hold at 320 px, 200% zoom, RTL and dark.
- **Sub:** Nobody checks all of that by hand after every token change. This does.

If that reads too long on screen, the shorter form is: "For the people who keep a design system working at 320 px, 200% zoom, RTL and dark."

## Fields the form asks for

| Field | Draft |
| --- | --- |
| Public repo | https://github.com/JustinPerea/dextractor |
| Builders | Justin Perea (solo) |
| Track | **Justin decides: Indie or Startup** |
| Coding agent | Claude Code |
| Nexus model option | Nexus Auto, open and closed models (DeepSeek V4.1 Flash open, Claude Opus closed) |
| Prior work and AI disclosure | README "Prior work and AI assistance", plan section 4 |
| Nexus usage proof | Justin: redacted dashboard screenshot (models, spend, estimated savings) plus a note tying the activity to this repo, private channel only |

## Video sections the submission page asks for

| Section | Where it is in the cut |
| --- | --- |
| The problem: who, and the task | 0-10 s, plus the new caption line above |
| Your walkthrough: what you built and how you used Nexus | 10-22 s cards, the heal at 40-70 s, the end card |
| A working demo: real input, what it does, the result | 22-40 s extraction and scoring, 40-70 s heal, 70-92 s swap, 92-101 s diff and export |
| Favorite feature | 101.6-107.6 s end card |
