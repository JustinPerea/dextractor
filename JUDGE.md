# Dextractor in 60 seconds

## The five-minute tour

Node 22, `npm install` and `npx playwright install chromium` first (if `npx` is restricted, `./node_modules/.bin/playwright install chromium` works). Then, in this order, with the times measured from a fresh clone on December 16, 2026:

1. **`npm run demo:open`** (or `npm run demo` and open the printed grid URL; 15 to 30 s to start). The grid shows the shipped pass-1 library: **Green 77/97, 20 red**. Press **Replay heal**: in about 15 s the Gate log fills with seven Accepted rows and the matrix turns **97 of 97 green** (7 accepted, 0 refused). The seven patches go through the gate one by one from the browser, no CLI and no session.
2. **Pick `Mantine 9.9.1` in the Library menu and press Replay heal** (about 36 s): the adapter mounts, ten patches go through the gate, and the grid ends at **80 of 97** with the 16 Badge and orders tiles **amber** — accepted by `policy.json`, the reason listed under the matrix — and **Button@motion red** (Mantine's loader span transitions inline in its own JS, which a look file cannot override without `!important`). Press **Restore** and our pass-1 grid is back (77 of 97).
3. **Heal our library again (Replay heal), then press `Swap to goodmachines.ai`** (about 28 s): the reference line reads goodmachines, the grid is still **97 of 97 green**, and the status says **97 of 97 carried, 0 new failures** — the healed look files stay, the tokens changed. `Swap to justinperea.com` swaps back the same way. Ctrl-C in the terminal restores the generated library.
4. **`npm run demo:extract`** (about 75 s, no keys): the headless judge path — 19 red of 97, seven patches accepted to 97 of 97, swap to a second brand at 97 of 97, restores the tree.
5. **`npm run demo:image`** (about 40 s, no keys): a picture takes the same path a website does. The bundled owned mockup (`spec/fixtures/design-mockup/mockup.png`, drawn by this repo, MIT) becomes 137 tokens measured from its pixels (29 measured: radii 8/12/16 px, gaps 28/40/100 px, one soft shadow, button and pill geometry), then ten components and two screens, then **97 tiles scored: 78 green, 19 red**, deterministic, red tiles printed, tree restored. With your own `FIREWORKS_API_KEY`, `-- --vision-model auto` adds a Fireworks vision pass through Nexus (claims checked against the pixels, marked inferred); without a key it exits 2 and writes nothing.
6. **`npm run check:judge -- --core`** (about 4 minutes plus npm install): the 12-step pass/fail table from a fresh clone — clone, npm ci, vite build, demo:extract, check:motion, extract:tokens, npm test, policy check, check:storybook, check:replay, check:swap and npm run demo.

That is the five minutes. With more time: `npm run demo:mantine`, `demo:radix`, `demo:chakra`, `demo:storybook` (about 1 to 2.5 minutes each), `npm run check:storybook-custom` (a team's own stories folder), `npm run check:walkthrough`, and `npm run check:judge -- --remote` (the full 20-step table, about 16 minutes).

## Run it

```sh
npm install
npx playwright install chromium
npm run demo
```

The README lists the same three commands in the same order: `npm run demo`, `npm run demo:heal` (the heal with no model, about a minute) and `npm run demo:extract` (the headless judge path). `npm run demo` starts the app and the full engine on ports of its own (15 to 30 seconds) and prints the grid page URL; `npm run demo:open` opens that page for you. The grid page carries a one-line Try this hint: press Run with justinperea.com already in the Source field (about 30 s), or type any `http(s)` URL whose robots.txt allows a crawl, and press Run. The page extracts that site's design system, generates the ten components and two screens, and scores 97 tiles. No keys, no accounts, no model calls. If the site's robots.txt refuses the crawl, the page says so instead of failing.

If you would rather not open a page, `npm run demo:extract` runs the same pipeline headless on a bundled demo site and prints the numbers: extract 137 tokens, score 97 tiles at 19 red, replay the accepted heal patches through the gate (7 accepted, 97 of 97 green), swap the tokens to a second brand and score 97 of 97 again. It takes about 75 to 95 seconds and leaves the clone as it found it.

To see the heal itself without a Claude Code session, `npm run demo:heal` extracts justinperea.com, scores pass 1 (20 red of 97), then replays the patches the fixer subagents submitted in the filmed run through the same gate: 7 accepted, 97 of 97 green, no model called (the live filmed heal's gate decisions were 7 accepted and 8 refused; the replay submits only the seven look files whose final content differs from pass 1, Switch's reduced-motion block included). The patches are the diff between pass 1 and the healed look files in `spec/fixtures/fixpack/`. `npm run demo:mantine` does the same for the outside library: it mounts Mantine (MIT) in all ten rows, scores pass 1 (97 red), and replays the 10 accepted patches through the gate to 80 of 97 green; Badge's 11 px, 700-weight type is Mantine's design and the gate freezes Rest type, so `policy.json` accepts those 16 tiles (Badge and the orders screen, their motion tiles included) as an intentional deviation: the grid shows them amber, with the reason, and never green; Button@motion stays red (Mantine's loader span transitions inline in its own JS). The replay fails if any patch is refused or the policy stops covering them. `npm run demo:storybook` mounts all ten Storybook stories of a bundled sample kit through the generic Storybook adapter (Storybook's portable stories API), scores pass 1 (97 red of 97) and replays the 10 accepted patches through the gate to 97 of 97.

## What to look at

1. **The grid.** Ten components and two screens across eight conditions: rest, 320 px, 200% zoom, long copy, RTL, dark, maximum data, motion. Red tiles carry the rule that failed; amber marks a finding `policy.json` accepts as an intentional deviation, and the accepted entries with their reasons are listed under the matrix. The legend under the matrix names all twelve rules. The page says how many tiles are green and how many patches the gate accepted or refused. Press **Replay heal** to watch the accepted patches for the library picked in the Library menu go through the gate one by one: our library's seven patches turn the matrix from 20 red to 97 of 97 green in about 15 seconds with the Gate log filling; Mantine mounts and its ten patches end at 80 of 97 with the 16 Badge and orders tiles amber (accepted by `policy.json`, the reason listed under the matrix) and Button@motion red; **Restore** puts our pass-1 grid back. **Swap to goodmachines.ai** extracts goodmachines.ai and swaps its tokens onto the healed library (the look files stay): the grid stays 97 of 97 green with 97 of 97 carried and 0 new failures, and the button swaps back to justinperea.com. No CLI and no session.
2. **A tile.** Hover one to see its score and rules; the preview pane on the right follows the last component a fixer touched.
3. **The heal.** With a Claude Code session attached through `.mcp.json`, the fixer subagents patch the failing look files and every patch goes through the gate. The gate log shows each decision, and the Diff button shows the accepted hunks line by line. Without a session, the grid still extracts and scores.

## Other sources you can try

Every route writes the same four artifacts under `extractions/<slug>/`, so the library, the grid and the heal run on all of them unchanged.

```sh
npm run demo:image                                                 # the owned mockup: pixels -> tokens -> library -> 97 tiles scored
npm run extract:image  -- spec/fixtures/mood-board/mood-board.png mood-board
npm run extract:image  -- spec/fixtures/stripe/screenshot.png stripe-vision --vision spec/fixtures/stripe/vision.json
npm run extract:video  -- spec/fixtures/mood-board/mood-board.mp4 mood-board-video
npm run extract:pdf    -- spec/fixtures/brand-guide/brand-guide.pdf brand-guide
npm run extract:tokens -- spec/fixtures/tokens-source/design-tokens.json token-source
npm run merge:tokens   -- merged mood-board token-source   # after those two extractions above
```

- **A picture** is read from its pixels: OKLab colour clusters by area, corner radii, gaps, soft shadows and soft glows, text-line bands, and a gradient or blurred background by its stops; type sizes and regular/bold weights are inferred from the measured bands where they separate (marked inferred), while the type family and component names abstain unless a vision pass names them, checked against the pixels (`--vision-model auto`; recorded runs: `docs/runs/2026-12-16/image-grid/`, `image-fidelity/` for the fidelity view, `image-vision/`, `image-mockup/`, and live keyed runs `image-vision-grid/` and `image-real-designs/wikidata-ui-mockup/vision/`). CC0 fixtures in `spec/fixtures/real-designs/` (each with a `SOURCE.md`) exercise the route: the letterboxed UI screenshot measures its table rows and tabs and the two photographs abstain on geometry (`image-real-designs/`). An owned dark glass mockup (`spec/fixtures/dark-designs/owned-glass/`, drawn by this repo, MIT) exercises the gradient background, the glass card found by its edge and the soft glow (`image-dark-designs/`). `extract:image` writes a one-page design sheet (`design-sheet.html`: palette, type scale, radii, spacing, shadows and glows, components, each marked measured or inferred, with crop links), and `npm run demo:image` also renders the generated components beside the crops they came from (`fidelity.html` in the extraction and the record) and adds a closeness score: the generated Settings screen rendered at the source image's size, with per-token differences (colour deltaE, radius, spacing, type size) and one overall image-similarity number (owned mockup 0.753, owned dark glass 0.708; `image-fidelity/`, `image-dark-designs/owned-glass/`). `npm run loop:closeness -- <image> <slug>` (your own Fireworks key or the Nexus profile route) sends the worst tokens and regions to a Fireworks model through Nexus and applies a proposed token change only if the re-rendered closeness rises and every measured value stays within its pixel tolerance; recorded before/after runs are in `docs/runs/2026-12-16/closeness-loop/` (mockup 0.753 → 0.753, 5 refused; dark glass 0.708 → 0.726, 1 accepted, 4 refused).
- **A vision pass** (`--vision file.json`) fills type scale, radii and spacing as `inferred` tokens at 0.45 confidence.
- **A clip** gives colours from six keyframes and its transition from the clip itself; **a brand-guide PDF** is measured with pdf.js; **a DTCG token export** is read into the same shape; **a merge** keeps the strongest evidence per token and records each source (`chosen_source`, `merged_from`).

Then build and score any extraction the way the engine does: `npm run generate:library -- <slug>` and `npm run grid` (with `npm run dev` running), or type a site's URL into the grid page after `npm run demo`. `npm run demo:image` runs that whole path for a picture, on a port of its own.

- A bounded crawl reads the start page plus up to three same-origin links that robots.txt allows: `npm run crawl:site -- https://vercel.com/ vercel-crawl --pages 4`.
- `npm run adapter -- score <dir>` scores a team's own look file on the grid; `npm run adapter -- pr <owner/repo>` opens a pull request with the healed file.
- `npm run adapter -- mount storybook` mounts all ten Storybook stories of a bundled sample kit through the generic Storybook adapter (`app/src/adapters/storybook/`, Storybook's portable stories API); `npm run check:storybook` scores them at pass 1 (97 red of 97) and restores the tree, and `npm run demo:storybook` replays the healed look files through the gate (10 accepted, 0 refused, 97 of 97). A team's own stories folder goes in with `npm run adapter -- storybook <dir>` (then `mount storybook`); `npm run check:storybook-custom` maps a bundled fixture of two stories (a real rc-switch story for the Switch row and a composed Card + Pill + Action story for the Card row), scores pass 1 (Switch 42 at rest, 12 at 200% zoom, 187 on motion; Card 17 at rest, 87 at 200% zoom, 57 dark; 34 red of 97), submits the folder's looks/Switch.css and looks/Card.css through the gate (2 accepted, 0 refused: Card and the settings screen go to 0, Switch goes green on seven columns and keeps its motion tile red — rc-switch's inner spans — and the grid ends at 19 red) and resets to the bundled kit.
- `npm run adapter -- mount mantine` puts Mantine (MIT) in all ten rows and the grid scores it against the same tokens; `npm run adapter -- unmount` puts our rows back.
- `npm run adapter -- mount radix` puts Radix Themes (MIT) in nine rows (our Select keeps the tenth: Radix positions its open list outside its tile); `npm run demo:radix` replays its healed patches through the gate with no model, 94 of 97 green (three motion tiles stay red: Radix's spinner leaves and its Switch thumb).
- `npm run adapter -- mount chakra` puts Chakra UI (MIT) in all ten rows; `npm run demo:chakra` replays its healed patches through the gate with no model, 96 of 97 green (from 97 of 97 red; Button@motion stays red: Chakra's internal spinner). A heal through the gate took Mantine from 97 red to 80 of 97 green on the 97-tile grid (71 of 85 on the 85-tile grid); Badge's 11 px, 700-weight type is Mantine's design and the gate will not change a component's type (`docs/runs/2026-12-15/adapter/mantine-cleanup.json`), so `policy.json` marks those 16 tiles accepted instead of red ([grid screenshot](docs/runs/2026-12-16/policy-mantine/grid.png)). The healed library is pull request #3 on the public demo repository JustinPerea/dextractor-adapter-demo.

## What is measured, and where the numbers come from

Every value in `tokens.json` says why it is what it is: `measured`, `derived`, `inferred` (a vision pass read it) or `default`. `npm run explain -- component.button.fill.primary` prints the provenance of any token (before any extraction it falls back to the shipped example and says so). The run logs behind the video and the page are in `docs/runs/2026-12-15/`.

## Nexus's work, and how to check it with no key

The judge-path commands make no model calls by design, so Nexus's work is in the recorded runs and transcripts committed in `docs/runs/`. With no key you can check all of it from the repo:

- **The filmed heal's fixer turns:** six subagents under `nexus claude`, all 29 assistant messages (63,006 output tokens) routed by Nexus Auto to `deepseek-v4p1-flash-1017-ultrafast`. [film-heal-A-attribution.json](docs/runs/2026-12-15/film-heal-A-attribution.json) joins them to the 15 gate decisions (7 accepted, 8 refused); the [redacted transcript excerpt](docs/runs/2026-12-15/film-heal-A-fixer-transcript-excerpt.json) carries every message id, model, token count and `submit_patch` call, so the join can be checked without the author's transcripts.
- **The router's own hunks through the gate:** [fix-nexus.json](docs/runs/2026-12-16/fix-nexus.json) (served `glm-5p3`, one hunk, accepted, red tiles 15 → 13); **measured:** [bench-nexus.json](docs/runs/2026-12-16/bench-nexus.json), [bench-nexus-paired.json](docs/runs/2026-12-16/bench-nexus-paired.json), [speed.md](docs/runs/speed.md).
- **A live heal through the router:** [heal-live.json](docs/runs/2026-12-16/heal-live.json), on the 85-tile grid 85 of 85 green on its own in two rounds (39,619 tokens, about $0.073); on the 97-tile grid 96 of 97 green, 7 accepted (41,886 tokens, about $0.087).
- **A vision pass through Nexus:** [image-vision.json](docs/runs/2026-12-16/image-vision/image-vision.json), served `deepseek-v4p1-flash-1214-ultrafast`, 129 in / 2,698 out tokens, 3 claims pixel-checked, 0 dropped, 14 inferred tokens.

Two live paths run on your own key and exit 2 without one: `FIREWORKS_API_KEY=<key> npm run heal:live` and `FIREWORKS_API_KEY=<key> npm run extract:image -- spec/fixtures/design-mockup/mockup.png design-mockup --vision-model auto`. Neither is needed for the no-key tour.

## The checks

```sh
npm test                    # 251 tests
npm run check:judge -- --core  # the judge path in a scratch clone in about four minutes plus npm install, as a pass/fail table (12 steps: clone, npm ci, vite build, demo:extract, check:motion, extract:tokens, npm test, policy check, check:storybook, check:replay, check:swap, npm run demo)
npm run check:judge -- --remote # the full 20-step table, including every heal replay, the bring-your-own stories folder and the token-regression pairs (about 16 minutes)
npm run check:tokens -- --base spec/fixtures/tokens-source/design-tokens.json --head spec/fixtures/tokens-source/design-tokens-regressed.json  # the token gate catches the bundled regression (exit 1)
npm run check:determinism   # extract the same site twice; compare tokens and tiles
npm run check:motion        # every transition names the motion tokens, not a literal
npm run check:fixtures      # every red rule fixture fails and every green one passes
npm run check:screens       # the two screens use only library parts
npm run check:roundtrip     # the MCP adapter reaches the engine
npm run check:storybook     # the generic Storybook adapter mounts all ten stories and scores pass 1
npm run check:replay        # Replay heal on the grid page: our library to 97 of 97 green, Mantine to 80 of 97 with 16 amber policy tiles and Button@motion red, Restore back to 77 of 97
npm run check:swap          # Swap reference on the grid page: 97 of 97 carried to goodmachines.ai and back
FIREWORKS_API_KEY=<your key> npm run heal:live  # optional: a Fireworks model writes fresh fixer rounds through the gate, refusals fed back (your own key; 3 rounds per row, 60k tokens; fails cleanly without one)
npm run check:storybook-custom  # a team's own Storybook folder mapped to the grid rows, scored, and reset
npm run policy -- check     # validates policy.json and lists the tiles the current grid feed accepts
```

## Limits a judge should know

- **Nexus in the shipped artifact.** The judge-path commands make no model calls; Nexus did the build-time model work, listed with its committed logs and transcripts under "Nexus's work, and how to check it with no key" above and in README, "How Nexus was used, and what a judge can check".
- **The video and the grid size.** The video was recorded on the 85-tile grid, and the motion column was added after; the grid now has 97 tiles.
- **The film's end card.** It says 70 fixer turns; that counts transcript lines. By assistant message the six fixers made 29 turns (63,006 output tokens); the correction is in `docs/runs/speed.md`. Justin answered on December 16, 2026: the end-card line changes from 70 to 29 turns at the Sunday re-render, and all other film text stays untouched (the current cut still says 70 until then). The same line's "32 planning turns stayed on Claude Opus" is supported by the planning session's transcript (224 assistant messages, all Claude Opus 5.5; `docs/runs/2026-12-16/planning-session-models.json`); the 32 counts transcript lines, not messages.
- **What red means.** Pass-1 red tiles are the generator's first-pass library failing the gate's rules on the reference's own tokens under the eight conditions; the same recipes run for every source, so every source starts at 14 to 16 red of 85 on the 85-tile grid (19 to 20 of 97 with the motion column; README, "Where the red tiles come from"). Outside libraries mounted by the adapter are scored against justinperea.com's tokens, so their red means off this brand's scale.

- Extraction needs network access to the site you type; the bundled demo site and every fixture above do not. It reads public pages only: no cookies or auth headers, one page load, and robots.txt is respected (a refusal is shown, not bypassed).
- The heal needs a Claude Code session with the MCP server registered, because the fixers are Claude Code subagents. Without a session you can run the optional live path `FIREWORKS_API_KEY=<your key> npm run heal:live`: a Fireworks model (your key) writes fresh fixer rounds from the real defect packets, feeding each gate refusal and each reply with no parsable hunks back to the model for that row, and every patch goes through the gate; it prints the served model, token counts and each gate decision with a per-round summary, stops when the grid is green or after 3 rounds per row or a 60,000-token budget (a few cents typical, at most about 30 cents at published list prices), and fails cleanly with exit 2 when no key is set. One recorded run reached 85 of 85 green on its own in two rounds on the 85-tile grid (7 patches accepted, 1 refused then accepted on retry, 8 calls, about $0.073); on the 97-tile grid a recorded run accepted 7 patches and reached 96 of 97 (log `docs/runs/2026-12-16/heal-live.json`). The no-key judge path is unchanged.
- Figma variables are not shipped: they need a personal access token, so a judge could not run them.
- A picture or a clip abstains on typography, spacing and radii unless a vision read fills them (`--vision file.json`, or `--vision-model auto` with your own key); those values are marked `inferred`, never `measured`.
