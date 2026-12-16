# A third fresh-context judge's review, December 16, 2026 (round 56)

**How this was produced.** A third subagent with no prior context (Opus, medium effort) was asked to play a buildathon judge with about ten minutes of judge time, with the same brief as the first two reviews and no knowledge of what had changed since them or of either earlier review. It was given only the public repository URL (https://github.com/JustinPerea/dextractor), the buildathon's judging criteria as recorded from its pages, and instructions to work from its own fresh clone, not to read or modify the author's working copy, not to fix anything, and not to use keys or accounts. Its report is reproduced below as returned. It deleted its clone afterwards.

**Which of the earlier findings it still raises.** All of them in some form. Its #1 is the first review's #2 and the second review's #1 (Nexus does no work in anything a judge can run: every judge-path command makes no model call and the Nexus evidence is committed logs). Its #2 is the first review's #3 and the second review's #3 (the end card's 70 turns against the repo's correction to 29; the video was recorded on the 85-tile grid; the "32 planning turns on Claude Opus" line has no evidence in the repo; no video link before submissions open) plus the first review's #4 (the required video cannot be checked from the repo). Its #3 is new and is the one this round fixes: the 85-to-97 renumbering left contradictions in README.md and JUDGE.md. Its #4 repeats the first review's #1 and the second review's #2 (the defects the loop heals come from the generator's first-pass recipes; the heal a judge sees is a replay; the recorded live heal ends at 96 of 97). Its #5 repeats the first review's #4/#5 and the second review's #5 (the docs are long and unfocused; internal process material is public, including the earlier simulated-judge reviews, the improvement queue, and internal names in the submission packet).

---

I judged it from a fresh clone. The headless judge path works as advertised. Its weakest point is that a judge cannot watch Nexus do anything: no command they can run calls a model, so the Nexus claim rests on logs the author committed. My clone is deleted.

## 1. What I did (about 9 minutes)

- **Clone:** I cloned into a new `mktemp -d` folder (1.1 s). The repo has 170 commits. The first is dated 2026-12-14 09:01 -0500 ("Start Dextractor: README and the pre-week plan and research"). 107 commit subjects begin with "Round N".
- **Read:**
  - `README.md`, all 336 lines.
  - `JUDGE.md`, all 109 lines.
  - The head of `docs/runs/2026-12-15/film-heal-A-fixer-transcript-excerpt.json` and all of `docs/runs/2026-12-16/fix-nexus.json`.
  - The head of `docs/runs/2026-12-16/judge-review-opus-2.md`.
  - The listings of `docs/` and `docs/reviews/`.
  - A search of the repo's `.md` files for the favorite-feature line, and `docs/submission-packet.md` for the dashboard screenshot.
- **Commands:**
  - `npm install`: 4.6 s, 624 packages. Chromium was already cached on this machine, so I did not time a cold browser download.
  - `npm run demo:extract`: 1 min 24.6 s. It extracted 137 tokens, scored 97 tiles (78 green, 19 red), accepted 7 replayed patches to reach 97 of 97, swapped to brand B and stayed at 97 of 97, then restored the tree. It printed "no model call".
  - `npm run heal:live` with no key: it printed what it needs and what it would cost, then exited 2.
  - `npm test`: 13.8 s, 251 of 251 passed.
- **Not done:**
  - `npm run demo` / `demo:open`: the grid page and its Replay heal and Swap buttons need a browser session.
  - `check:judge`: about 4 to 16 minutes, too long for the budget.
  - The video: it is not public; the README says submissions open Dec 18.
  - The Nexus dashboard screenshot: it is private by the rules.

## 2. The five weakest points, most costly first

**1. Nexus does no work in anything a judge can run.**
- **Where:** README line 48 says "the shipped product and every judge-path command make no model call". `demo:extract` prints "no model call". `heal:live` exits 2 without a key.
- **What the evidence is:** every Nexus claim (29 DeepSeek turns, `glm-5p3` in `fix-nexus.json`, the bench runs) is a JSON file the author wrote from his own private transcripts. The transcript excerpt says its source is "~/.claude-dextractor/projects/.../subagents (not in the repository…)".
- **Why it costs:** "How well the project uses Nexus" is the first criterion. Here Nexus is a build-time tool rather than part of the product, and a judge can only take the logs on trust.

**2. The required video is admitted to be wrong and out of date, and none of it can be checked yet.**
- **Wrong:** the favorite-feature line on the end card says "all 70 fixer turns went to DeepSeek V4.1 Flash". The repo itself corrects that to 29 (README lines 129 and 145; JUDGE.md line 102: "the current cut still says 70").
- **Out of date:** the video was shot on the 85-tile grid, before the motion column (JUDGE.md line 101). Its other claim, "My 32 planning turns stayed on Claude Opus", has no evidence anywhere in the repo.
- **Not checkable:** there is no video link.
- **Why it costs:** the video carries required sections 2 to 4, and its one Nexus sentence is a number the author has already said is wrong.

**3. The docs contradict themselves after the 85-to-97-tile renumbering.**
- README line 5 says the video "was recorded on the 85-tile grid". Line 83 says "The video was recorded on the 97-tile grid".
- Line 184 says the swap "stays 85 of 85 green with 85 of 85 carried". Line 98 and JUDGE.md say 97 of 97.
- Line 212 says Chakra went "from 85 of 85 red … to 85 of 85 green on the 97-tile grid (on the 85-tile grid … ends at 96 of 97", which is swapped round. It ends "`demo:chakra` … 85 of 85 green", while line 167 says 96 of 97.
- Lines 278 and 280 say "14 tiles" are accepted by policy; lines 90 and 204 say 16.
- Line 224 says "our own heal's 6 patches"; elsewhere it is 7.
- JUDGE.md line 103 still says "seven conditions" and "14 to 16 red".
- **Why it costs:** the pitch is precise numbers, and the numbers disagree with each other. A judge stops trusting the rest.

**4. The problem being solved is mostly self-made, and the heal a judge sees is a replay.**
- **Where:** README lines 38 to 44 admit the red tiles come from the generator's own deliberately simple first-pass recipes. Every source starts with the same 14 to 16 red (19 to 20 on 97 tiles), "a property of the generator".
- **What a judge sees:** the visible "heal" in `demo:extract` and `demo:heal` replays stored patches ("replays the patches the fixer subagents submitted").
- **The live run:** the one recorded live Nexus heal on the current grid ended at 96 of 97, with 4 patches refused (README line 55).
- **Why it costs:** the third-party table (lines 61 to 70) partly answers this, but the main demo is a loop fixing faults its own generator created, replayed rather than performed. That weakens "solves a concrete problem" and "works end to end".

**5. The entry is long and unfocused, and its internal process is public.**
- **Size:** `README.md` is 60 KB, and line 147 is one paragraph of roughly 4,000 characters. `implementation-notes.md` is 145 KB.
- **Simulated judges:** the repo publishes earlier simulated-judge reviews (`docs/runs/2026-12-16/judge-review-opus.md`, `judge-review-opus-2.md`) and `docs/improvement-queue.md`. It also publishes internal agent names and notes such as "Prime", "Neon", "Justin answered on December 16" and "Prime attached it to item 334" (`docs/submission-packet.md` line 56).
- **Scope:** six source kinds, four adapters and a closeness loop bury the user and problem stated in README line 9.
- **Why it costs:** a ten-minute judge cannot find the point quickly. The committed judge simulations read as tuning the submission to the judges rather than to the user.

**What held up:** the clone, install, `demo:extract`, the no-key exit of `heal:live` and `npm test` all behaved exactly as documented.
