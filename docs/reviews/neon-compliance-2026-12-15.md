# Neon compliance review: the submission (2026-12-15)

Reviewed against the official rules and the "What to submit" page, both fetched 2026-12-15, and against plan §11's own checklist. Read-only: this review changes nothing. Checked at `8a3194a` (public `main`), plus a fresh clone of `github.com/JustinPerea/dextractor` and the final cut `footage/dextractor-cut.mp4`.

What was run for this review: a fresh `git clone`, `npm ci`, `npm run demo:extract` with the three API-key variables unset, `npx vite build`, and `npm run engine` on a spare port; the cut was sampled frame by frame; the gate log of the filmed heal was recounted from `docs/runs/2026-12-15/film-heal-A-grid.json`.

Summary: **3 blockers, 5 major, 4 minor**, plus a verified list and the submission-form checklist. None of the blockers is a rules violation in the repo's content; all three are ways a judge following the README gets a product that does not run.

---

## Part 1: Blockers

### 1. `npm run demo:extract` is still the scaffold stub (plan §11 done-when, rules §6 judge path)
- **Severity:** blocker
- **Location:** `scripts/demo-extract.ts`; README "Run it"
- **What is wrong:** plan §11's own acceptance line is "a fresh clone runs `npm run demo:extract` with no keys". It runs and exits 0, but prints `extractor demo:extract (scaffold stub)` and five lines of `not built yet`, then `Nothing ran.` The command is the zero-keys path a judge without Nexus will try first, and it demonstrates nothing.
- **Fix:** wire it to the real pipeline (extract from a fixture site → normalize → generate → score → swap), or replace it with a one-command path that starts the full engine and the app on a fixture source. If it stays a stub, the README must stop listing it among the run commands.

### 2. The README starts the wrong engine for the demo (rules §3 "what happens when you run it")
- **Severity:** blocker
- **Location:** README "Run it" (`npm run engine`); `package.json` (`engine` = `engine/src/index.ts`, `engine:full` = `engine/src/full.ts`)
- **What is wrong:** `npm run engine` boots the thin piece-3 engine. The grid page's Run button posts to `/run`, the eight MCP tools and the grid feed all live in the full engine, and `engine:full` appears nowhere in the README. A judge who follows the README gets a grid page whose Run button fails and a heal loop that has no gate behind it.
- **Fix:** make `npm run engine` start the full engine (or rename), and document it as the one the demo uses.

### 3. The browser install step is undocumented (rules §3)
- **Severity:** blocker
- **Location:** README "Run it"
- **What is wrong:** extraction, probing, screenshots and the card renders all need a Playwright Chromium build. On this Mac it is already in the global cache, so the fresh-clone check passed here; on a judge's machine `npm install` does not fetch it and the first engine start fails.
- **Fix:** add `npx playwright install chromium` to "Run it" and to the fresh-clone check.

---

## Part 2: Major

### 4. The prior-work and AI disclosure is not in the README (rules §4)
- **Severity:** major
- **Location:** `README.md`; the statement drafted in plan §4
- **What is wrong:** rule §4 requires the entry to "identify substantial prior work and credit third-party contributions" and to "disclose material AI assistance". The README points at plan §4, which carries a draft statement naming design-agent, Prime and Neon, but the statement itself, written to go "in the README and the HackerSquad form", is not in the README. A judge reading the repo sees no disclosure without opening an 80 KB plan.
- **Fix:** put the statement in the README verbatim (Justin's edit) and link it from the top.

### 5. The README's third-party list is incomplete (rules §4)
- **Severity:** major
- **Location:** README "Third-party"
- **What is wrong:** the list has dembrandt, `@google/design.md`, Base UI, React, Vite, Playwright and the MCP SDK. It omits culori (MIT), pixelmatch (ISC), pngjs (MIT), postcss (MIT), ajv (MIT), yaml (ISC), zod (MIT), tsx (MIT) and ffmpeg (LGPL/GPL, called as a binary), all of which the shipped code uses. Plan §4 has the fuller list; the README is what judges read.
- **Fix:** complete the README list from `package.json`.

### 6. The README's Status section is two pieces stale (rules §3)
- **Severity:** major
- **Location:** README "Status"
- **What is wrong:** it says the work covers "pieces 1 to 7" and that "the heal loop over all ten components arrives in piece 8". The heal loop, the swap, the soak, the grid UI and the video all shipped after that text was written. A judge reading it underrates the entry.
- **Fix:** rewrite Status to the current state.

### 7. The video never says who the product is for (rules, "What to submit" section 1)
- **Severity:** major
- **Location:** `footage/dextractor-cut.mp4`, first 10 s
- **What is wrong:** the submission page asks the video to cover "Who you're building for, and the task they struggle with today". The cut opens on justinperea.com and "15 of 85 tiles fail". The task is shown; the person is not named.
- **Fix:** one caption in the opening, e.g. "For the people who keep a design system honest across 320 px, 200% zoom, RTL and dark." Same sentence goes in the form's overview.

### 8. No timestamped copy of the entry yet (rules §5)
- **Severity:** major
- **Location:** repository
- **What is wrong:** rule §5 asks the builder to "keep a timestamped copy of your entry". There is no tag and no zip.
- **Fix:** `git tag submission-YYYY-MM-DD`, `git archive` to a zip, store it outside the repo.

---

## Part 3: Minor

### 9. Usage proof is not produced yet (rules §6, §8)
- **Severity:** minor (it belongs in the private channel, not the repo, so nothing is wrong here yet)
- **What is wrong:** the rules want a redacted Nexus dashboard screenshot from the builder's registered account showing models, usage/spend and estimated savings, plus a short note connecting that activity to the project. Nothing exists yet.
- **Fix:** take it from the web Nexus Analytics dashboard, redact, and send it through the designated private channel only.

### 10. "Refused" and "reverted" are different numbers in the same run
- **Severity:** minor
- **Location:** cut caption ("7 patches accepted, 8 refused") vs `film-heal-A-round-end.json` (`reverted: 3`)
- **What is wrong:** nothing is inaccurate: `film-heal-A-grid.json` holds 15 gate decisions, 7 accepted and 8 refused, and 3 files were reverted. But the two numbers sit one click apart and a judge who checks will wonder.
- **Fix:** none needed; if a line is added, say "8 refused, 3 files restored".

### 11. Video length, presenter rules, languages and captions are still "pending" (rules §6)
- **Severity:** minor (a risk, not a defect)
- **What is wrong:** the rules page says those specifics are pending. The cut is silent with burned-in captions and no presenter.
- **Fix:** watch for the announcement; if a presenter is required, Justin records over the same cut.

### 12. `references.json` still says the sources are unlocked
- **Severity:** minor
- **Location:** `references.json`, `implementation-notes.md` piece 9
- **What is wrong:** Justin locked justinperea.com and goodmachines.ai on Dec 15; the notes still say "Justin has not locked them".
- **Fix:** update the note.

---

## Part 4: Verified correct

- **Public repo** at `github.com/JustinPerea/dextractor`, `main` at `8a3194a`, secret scanning and push protection on.
- **No secrets, no private paths, no real email addresses** in any commit or in the working tree; the only email is the fixture `ada@example.com`; the committed `.claude/settings.json` holds only an MCP allowlist.
- **Fresh clone builds:** `npm ci` exit 0, `npx vite build` exit 0 in 184 ms, `npm run engine` boots on a spare port.
- **`npm run demo:extract` needs no keys** (it is a stub, finding 1, but it does not ask for credentials).
- **A real run is on screen** with a real input (justinperea.com), and the numbers on screen match the logs: 15 red at pass 1, 85/85 green, 7 accepted, 8 refused, 56 s.
- **The favorite-feature section exists** and matches the submission page's wording ("Say 'My favorite feature about Fireworks Nexus is…' and finish with an example from your build"): the end card uses the Auto routing fact with the filmed run's own counts, 70 fixer turns on DeepSeek V4.1 Flash on Ultra-fast and 32 main-session turns on Claude Opus.
- **Nexus use is demonstrated** (rules §3): the "Built in Claude Code under Fireworks Nexus" card, the Nexus meter on the grid, and the end card.
- **No credentials, prompts or payment details appear in the video** (rules §8); the video shows the app only.
- **AI assistance is disclosed in plan §4**, and the read-only outside agents (Prime, Neon) are named there.

---

## Part 5: What the submission form needs

| Field (rules §6) | Status | Owner |
|---|---|---|
| Public GitHub repo URL | ready: `https://github.com/JustinPerea/dextractor` | Justin |
| Overview: intended user, problem, approach | drafted in plan; needs the "who it's for" sentence | Justin |
| Demo video on HackerSquad | ready: `footage/dextractor-cut.mp4`, 107.6 s, 1920x1080 | Justin uploads |
| Builders who contributed | solo, Justin Perea | Justin |
| Track (Indie or Startup) | not chosen | Justin |
| Coding agent | Claude Code | ready |
| Nexus model option | Nexus Auto with open and closed models (DeepSeek V4.1 Flash open, Claude Opus closed) | Justin states it |
| Redacted Nexus dashboard screenshot, models and spend, estimated savings | not produced | Justin, private channel |
| Note connecting Nexus activity to the project | not written | Justin |
| Prior-work and AI disclosure | drafted in plan §4, must also go in the README and the form | Justin |
| Timestamped copy (tag + zip) | not made | Justin |
| Registration approved, eligibility confirmed | assumed from the kickoff checks | Justin |

Deadline: **Monday, December 21, 07:59 UTC** (Sunday, December 20, 11:59 PM PST). Judges plan to score on December 21. Keep the submitted links live through judging.
