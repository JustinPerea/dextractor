# A fresh-context judge's review, December 16, 2026 (round 48, piece 1)

**How this was produced.** A subagent with no prior context (Opus, medium effort) was asked to play a buildathon judge with about ten minutes of judge time. It was given only the public repository URL (https://github.com/JustinPerea/dextractor), the buildathon's judging criteria as recorded from its pages (Indie track: how well the project uses Nexus, originality, ambition, whether it works end to end; the challenge, prior-work, required-materials and video-structure rules; token count and spend earn no judging points), and instructions to work from its own fresh clone, not to read or modify the author's working copy, not to fix anything, and not to use keys or accounts. It was not told what was built or where to look. Its report is reproduced below as returned. It deleted its clone afterwards.

---

I judged the repo from a fresh clone. The no-keys path works: `npm run demo:extract` finished in 73 s with exit 0, and `npm test` passed 218 of 218. The weak spots are what the entry claims, not whether it runs: the defects it heals come from its own generator, and a judge cannot see Nexus do anything.

## 1. What I did (about 10 minutes, clone deleted afterwards)

- **Clone:** I cloned `https://github.com/JustinPerea/dextractor` into a new `mktemp -d` folder (0.7 s). It has 138 commits, the first on Dec 14 (14 on Dec 14, 99 on Dec 15, 25 on Dec 16).
- **Read:** all of `README.md` (265 lines, 38 KB) and `JUDGE.md`. I skimmed `docs/runs/speed.md`, `docs/submission-packet.md`, the `docs/plan.md` headings, `implementation-notes.md` lines 76–99, `.mcp.json`, `.claude/agents/dextractor-fixer.md` and `docs/runs/2026-12-15/film-heal-A-attribution.json`.
- **Install:**
  - `npm ci` took 5.2 s.
  - My machine's guard hook blocked `npx playwright install chromium`, as the README writes it, because it would fetch from the registry. I ran the local `node_modules/.bin/playwright install chromium` instead (0.2 s; Chromium was already cached).
- **`npm run demo:extract` (1:13, exit 0):** 137 tokens extracted, score A 71 green and 14 red, 6 patches accepted and 0 refused to reach 85 of 85, swap to reference B at 85 of 85. It restored the tree afterwards (`git status` was clean).
- **`npm test` (8.7 s):** 218 passed, 0 failed. JUDGE.md says 217; that is trivial.
- **Not done:**
  - I did not open the grid UI (`npm run demo`) or run `check:judge`.
  - I could not watch the video (it is on HackerSquad, not in the repo) or see the private dashboard screenshot.
  - I could not run a live heal or `fix:nexus`, because both need a Nexus key.

## 2. The five weakest points, most costly first

**1. The "defects" it heals come from its own generator.**
- `implementation-notes.md:80-99` ("storyboard gap: restoring plan-faithful pass-1") records the generator being changed so that pass 1 fails:
  - padding switched to `padding-left`/`padding-right` "so the RTL column flags it";
  - `nowrap` removed;
  - buttons bound to unrepaired measured fills.
- Red tiles rose from 7 to 28 on justinperea.com, and from 7 to 14–15 on the other three sites.
- The results table (`README.md:44-58`) shows 14–16 red of 85 for every source: Stripe, a PDF, a mood board, a video, Excalidraw. That points to a property of the generator, not of the reference.
- Most of the "concrete problem solved" is the tool fixing what it just produced.
- The outside libraries undercut it from the other side. Mantine and Chakra start 85 of 85 red (`README.md:59,61`) because they are scored against another brand's token scale. So "red" means "off this brand's tokens", not real breakage at 320 px, zoom or RTL.

**2. A judge cannot see Nexus do any work.**
- Every judge-path command makes no model call. `demo:extract` prints this itself: "no model call. The heal replays the patches…"; see also `JUDGE.md:91`.
- The live heal needs a Claude Code session under Nexus, and `fix:nexus` needs the author's key.
- The model-attribution evidence is not checkable. `film-heal-A-attribution.json` cites six `agent-*.jsonl` transcripts, but `git ls-files | grep -c jsonl` returns 0.
- So "How well the project uses Nexus" rests on the video and the author's own JSON summaries. Nexus's role in the shipped artifact is also thin: the fixers are subagents with `model: inherit`, the routing is Nexus Auto's default behaviour, and the build adds no Nexus-specific logic.

**3. The required "favorite feature" line uses a count the repo itself calls wrong.**
- The end card in `scripts/cards.ts:32` says "all 70 fixer turns went to DeepSeek V4.1 Flash on Ultra-fast".
- `docs/runs/speed.md` says 70 was transcript lines, and the real figure is 29 assistant messages across the six transcripts. It says "the earlier model-mix log counted lines".
- So the video's required closing line carries a figure the entry later corrected. If the uploaded video was not re-cut, a judge who checks it catches an inflated number in the one Nexus-specific statement the rules require.

**4. The docs are too long and contradict each other, which hides the user and problem.**
- The README runs 265 lines and 38 KB. "What it does" is one dense paragraph, and the README is then dominated by adapter, policy, Storybook and benchmark detail.
- Inconsistencies a judge will notice:
  - JUDGE.md gives `demo:extract` as "about 75 s" (`JUDGE.md:10`) and "about 90 to 100 seconds" (`JUDGE.md:25`).
  - The filmed heal shows 7 accepted and 8 refused in `speed.md` and `README.md:64`, but the replay shows 6 accepted and 0 refused.
  - The swap claim is "85 of 85 carried" in one place and "84 of 85 from stripe.com to vercel.com" at `README.md:68`.
  - Test counts differ (217 claimed, 218 actual).
- The overview's specific user is a "design-systems team", but no real team or library pain is shown. Every success figure is self-scored.

**5. Some claims and materials do not match what is on GitHub.**
- `README.md:80` says "the repo carries the storyboard, the takes it was cut from". The only video-like files in git are `docs/assets/refusal-clip.mp4` and a fixture clip. The storyboard is a section of `docs/plan.md`, and no takes are committed.
- The healed-Mantine "pull request #3" is on a private repo a judge "cannot open" (`README.md:147`).
- The dashboard screenshot is described only as "Prime attached it to item 334" (`docs/submission-packet.md:56`).
- None of this is fatal, but it breaks claim-against-evidence checks.
- Two smaller points:
  - The project credits two non-Nexus agents (Prime and Neon, `README.md:231`) with planning and review, and Prime wrote the plan the build follows. That is disclosed, but it invites a question about how much of the ambition was outside the Nexus build.
  - The README's install line uses bare `npx playwright install chromium` (`README.md:90`), which a locked-down environment may refuse. The local binary worked.

**What holds up:** the pipeline runs end to end with no keys, it is deterministic, it restores its files, the tests pass, the commit history starts Dec 14, and third-party credit is thorough.
