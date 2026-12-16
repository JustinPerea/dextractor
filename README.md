# Dextractor

Stress-test a design system until it breaks, then heal it.

Built for the Fireworks Ultra-fast Buildathon (Dec 14-20, 2026) with Fireworks Nexus (`nexus claude`). Work started Dec 14, 2026.

![The stress grid during a heal: 70 of 85 green with the failing tiles red, then 85 of 85 green after the fixers and the gate have run](docs/assets/loop.gif)

*The heal loop, from the run in the demo video: the matrix fills as fixers patch the look files and the gate accepts or refuses each patch. 85 tiles: ten components and two screens under seven conditions, plus the empty-orders case.*

## Words this README uses

- **look file**: the CSS module that styles one component's parts (for example `Button/look.module.css`); it is the file a heal patches.
- **the gate**: the five checks and twelve anti-cheat rules every patch passes before a tile may turn green.
- **dembrandt**: the MIT extractor that measures a website's colours, type, spacing and control geometry in a real browser.
- **Nexus / Fireworks Ultra-fast**: the Fireworks routing layer this entry was built under; the measured numbers are in `docs/runs/speed.md`.

## Results

Each row runs the same pipeline: extract, build the system, generate the library, score 85 tiles. Every row that shows 85 of 85 got one heal round with fixer subagents; the bundled demo site row stops at pass 1 by design, and excalidraw.com and supabase.com were healed in later runs of the same pipeline. The bundled demo site row is the one `npm run demo:extract` scores; the justinperea.com row is the website. Every figure links to its log in `docs/runs/README.md`; the wall-clock per stage and per fixer turn on Fireworks is in `docs/runs/speed.md`, including the Ultra-fast boost window the speed measurement ran in (it ends 23:59:59 UTC on Dec 15; the judge-path commands make no model calls, so they are unaffected).

| Source | Red at pass 1 | After one heal round |
| --- | --- | --- |
| justinperea.com, a website | 15 of 85 | 85 of 85 |
| stripe.com, a website | 14 of 85 | 85 of 85 |
| vercel.com, a website | 15 of 85 | 85 of 85 |
| github.com, a website | 15 of 85 | 85 of 85 |
| linear.app, a website | 16 of 85 | 85 of 85 |
| developer.mozilla.org, a docs site | 15 of 85 | 85 of 85 |
| figma.com, a design-heavy marketing site | 14 of 85 | 85 of 85 |
| caniuse.com, a dense app-like page | 15 of 85 | 85 of 85 |
| excalidraw.com, a heavy single-page app | 15 of 85 | 85 of 85 (7 patches accepted, 0 restored) |
| supabase.com, a 450 regular weight | 16 of 85 (79 before the weight fix) | 85 of 85 (7 patches accepted, 0 restored) |
| a mood board, as a picture | 15 of 85 | 85 of 85 (6 patches accepted, 0 restored) |
| the stripe screenshot with a vision pass | 16 of 85 | 85 of 85 (8 patches accepted, 0 restored) |
| stripe.com merged with the mood board | 14 of 85 | 85 of 85 (6 patches accepted, 1 restored) |
| a mood board clip, as a video | 15 of 85 | 85 of 85 (7 patches accepted, 1 restored) |
| the bundled demo site, from `npm run demo:extract` | 14 of 85 | not healed: the judge path stops at pass 1 |

To see the heal itself with no model: `npm run demo:heal` (about a minute) extracts justinperea.com, scores 15 red, then replays the accepted patches through the same gate to 85 of 85.

How much is measured, per source: justinperea.com 30 of 137 tokens measured (77 derived, 30 default), stripe.com 42 measured (69, 26), a brand-guide PDF 21 (67, 48), a token export 19 (69, 49), a mood board 7 (76, 54). Every token says which it is; `npm run explain` prints the evidence and the confidence.

Swapping the reference is the other half: the healed library keeps its fixes, so a new brand's tokens run on it with no new patches (85 of 85 carried from github.com to linear.app, 84 of 85 from stripe.com to vercel.com).

The build plan is in `docs/plan.md` (written before Dec 14 as planning only, no code; disclosed as prior work in its section 4). The pre-week research notes are in `docs/research-2026-12-10.md`. The kickoff check answers are in `docs/kickoff-checks-2026-12-14.md`.

## Status

Everything in the plan's core is built: the contract and its fixtures; the website extractor and the normalizer that turns an extraction into DTCG tokens with provenance; the ten-component library, its showcase and the two demo screens; the 85-tile stress grid with its probes and scoring; the engine, the gate (five checks plus twelve anti-cheat rules) and the eight MCP tools; the heal loop with one fixer subagent per failing file; the token swap between references; the grid UI. The demo video (109 s, with a 60 s cut) is uploaded with the submission; the repo carries the storyboard, the takes it was cut from, and the loop GIF above.

Six source kinds run the same loop. A website is measured with dembrandt behind a robots.txt gate. A screenshot or mood board is read from its pixels: colours clustered in OKLab and weighted by area, with an optional vision pass filling the type scale, radii and spacing rhythm at lower confidence, marked inferred. A screen recording gives colours from its keyframes and its transition from the clip itself. A brand-guide PDF is measured with pdf.js. A DTCG token JSON export is read into the same shape. Several of them merge into one system, with every token recording the source it came from. Figma variables are not shipped: they need a personal access token, so a judge could not run them.

## Run it

Requires Node 22 or later, and a Chromium build for Playwright (the extractor, the probes and the screenshots all run in a real browser):

```sh
npm install
npx playwright install chromium   # once per machine; npm install does not fetch it
```

Then:

```sh
npm run demo            # the app and the full engine on ports of their own; prints the grid URL (about 30 s to start)
npm run demo:heal       # the heal without a model: pass 1 of justinperea.com, then the accepted patches replayed through the real gate to 85 of 85 (about a minute)
npm run demo:mantine    # an outside library: Mantine (MIT) mounted in all ten rows, then its accepted patches replayed through the gate to 71 of 85 (about a minute)
npm run demo:extract    # the judge path: no keys, no accounts. Serves the bundled demo site,
                        # starts the full engine and the app, extracts reference A, builds the
                        # system, generates the library, scores 85 tiles, swaps the tokens to
                        # reference B and scores again. Restores the files it wrote.
npm run engine:full     # the engine daemon on 127.0.0.1:4317 (DEXTRACTOR_ENGINE_PORT to change):
                        # eight MCP tools, the gate, the heal rounds and the grid feed
npm run dev             # the app (showcase, screens, /grid) on 127.0.0.1:5173
```

With Claude Code, the checked-in `.mcp.json` registers the `dextractor` MCP server (a thin stdio adapter that forwards to the running engine). Start `npm run engine:full` first, then open `/?page=grid`: the Source field runs a whole pipeline from the page, and the fixer subagents heal what it finds.

## Run it on your own site

Type any public `http(s)` URL into the grid page after `npm run demo`, or run `npm run extract:site -- <url> <slug>`. The extractor checks robots.txt first and refuses when the file disallows the crawler; the grid page shows that refusal as a card. It measures one page load per source, not a crawl.

What it does not do yet: there is no way to supply login cookies, auth headers or a browser session, so a site behind SSO or on a staging domain is refused, and there is no robots override for a domain you own. Authenticated extraction is deliberately left out of this week: handling a team's credentials needs its own design and is not worth the risk before the deadline.

`npm run crawl:site -- <url> <slug> --pages 4` reads the start page plus a few same-origin links that robots.txt allows, merges colours and type across pages by weight and writes `crawl.json` with each page it read. On vercel.com four pages took 46 s against 10 s for one, gave 47 measured tokens against 42, and scored the same 15 red of 85.

`npm run adapter -- score <repoDir>` copies a team component's `look.module.css` into the library so the grid scores it, and `npm run adapter -- pr <owner/repo> --branch <name> --title <title>` opens a pull request with the healed file. That path scores a team's look file against our part classes; the next paragraph is the whole-library path.

**Bring your own components.** `npm run adapter -- mount mantine` mounts Mantine 9.9.1 (MIT) in all ten rows of the grid (Button, TextField, Checkbox, Switch, Badge, Select, Tabs, Card, Table, and an EmptyState composed from Mantine's Stack, Title and Text, since Mantine has none), each keeping Mantine's own markup, classes and behaviour; `npm run adapter -- unmount` puts our rows back. The reference's tokens reach Mantine through an `--adapter-*` bridge in each look file (each one a single `var()` to one of our tokens, the only custom-property shape the gate's AC11 allows), mapped onto Mantine's theme variables, including the colour families Mantine resolves by name and its disabled colours. Mantine's `classNames` and `attributes` props carry our part names and local classes onto its inner elements; Mantine's stylesheets load in their cascade-layered form, so a look file's single local class overrides them; the grid's forced disabled and loading states become Mantine's own props. Its global baseline is applied to the mounted subtree only: mounting Button alone moves Button and the rows that embed it, and nothing else. Mounted against justinperea.com, Mantine scores 85 of 85 red (total 1,069; our library is 15 red, 536). **The heal:** fixer subagents through the same gate took it to 71 of 85 green (total 28), and the healed look files hold 12 accepted patches, none refused, each a single local class with reference tokens only: no doubled selectors, literal values, Mantine generated class names or position-based selectors (`docs/runs/2026-12-15/adapter/mantine-cleanup.json`, healed files and rest and dark screenshots beside it). Button, TextField, Select, Checkbox, Switch, Tabs, Card, Table and EmptyState pass on all seven columns. **Not healed, because it is Mantine's design:** Badge, on all seven columns, and the orders screen that shows Badges. Mantine's Badge type is 11 px at weight 700, and the reference's scale has neither; the gate freezes a component's type on the rest column (G5), so a heal cannot change it, and the engine hands the row to a person. **The pull request:** the healed library, with the adapter contract and the bridge, is [pull request #3](https://github.com/JustinPerea/dextractor-adapter-demo/pull/3) on the private demo repository; CI does not run there, because GitHub refuses Actions jobs on this account for billing reasons. Three probe fixes came out of this work, each a case where an outside library was read wrongly (text inside a transparent wrapper, a part that is not drawn, the label of a disabled control under WCAG 1.4.3); our own library scores exactly as before and the gate suite is 54 of 54. Corrected from earlier rounds: the 3.56:1 label contrast first reported for Mantine's Button was Mantine's default blue, because the bridge pointed at a variable Mantine does not read for its colours. `npm run demo:mantine` replays the healed Mantine library's patches through the gate with no model (about a minute, 10 accepted, 0 refused, 71 of 85 green). The gate's no-regression rule (G4) now covers every screen that embeds a patched row, derived from the source: a patch that improves its row but worsens the orders or settings screen is refused. Re-run under it, our own heal's 6 patches are all still accepted, and Mantine's heal needed 13 accepted patches and 3 refusals, all three for widening the orders screen at 320 px; the fixes found instead are what the pull request holds, at the same 71 of 85 green (`docs/runs/2026-12-15/adapter/gate-screens.json`).

The rest of the commands:

```sh
npm run extract:site -- <url> <slug>   # website route: robots-gated dembrandt extraction -> tokens.json, tokens.css, DESIGN.md, screenshot
npm run extract:pdf -- <file.pdf> <slug>  # PDF route: a brand guide measured with pdf.js -> the same four artifacts
npm run extract:tokens -- <file.json> <slug>  # token-file route: a DTCG export (Figma variables, Style Dictionary)
npm run extract:image -- <image> <slug>  # image route: a screenshot or mood board, colours measured and the rest abstained
npm run merge:tokens -- <slug> <a> <b>  # merge route: several sources into one system, each token traced to its source
npm run make:brand-guide # rebuild the bundled sample brand guide PDF from its HTML source
npm run record:motion  # record the motion harness: one click, one animation, 60 fps
npm run extract:motion -- <video.mp4> <slug>   # measure duration and easing -> extractions/<slug>/motion.json
# then pass --motion extractions/<slug>/motion.json to extract:site or extract:pdf
npm run contact-sheet   # HTML/Markdown sheet of every extraction under extractions/
npm run grid            # score all 85 tiles, check determinism and recheck, write the grid data and screenshot
npm run check:fixtures  # every red rule fixture fails and every green one passes
npm run check:screens   # the two screens import only library parts; one main each; fixtures within slot limits
npm run check:motion    # every transition names the motion tokens, never a literal
npm run check:judge     # the judge path end to end in a scratch clone, as a pass/fail table (--remote clones GitHub)
npm run check:determinism # extract the same site twice and compare tokens and tiles
npm run check:roundtrip # starts the engine and calls the MCP `hello` tool through the stdio adapter
npm run check:thin-slice # starts the engine from a fresh workspace and proves the Button 200% heal loop through the gate
npm run engine          # the thin piece-3 engine (Button only); kept for the thin-slice check
npm test
```

## Defect policy

A value the extractor did not measure is labelled `derived`, never `measured`; `npm run explain -- component.button.fill.primary` shows the reason_kind and provenance of any token, and the grid marks derived fills. A contrast failure on a derived fill is the derivation's, not the reference site's defect: where dembrandt gives no button background (as on all four soak sites), the fill is the measured accent and the label is derived from that fill, so the pair is never presented as a defect of the site.

## Layout

| Folder | What it holds |
|---|---|
| `engine/` | The engine daemon: Playwright pages, probes, scores, the gate, the grid feed |
| `mcp/` | The stdio MCP adapter each Claude Code process spawns |
| `shared/` | The engine and adapter contract |
| `generator/` | Normalizer, website route (robots gate), recipes and the component generator |
| `app/` | Vite + React app: showcase, two screens, the grid UI |
| `scripts/` | `demo:extract`, `extract:site`, `contact-sheet` and repo checks |
| `extractions/` | Per-site extraction output from the website route (gitignored) |
| `workspace/` | Generated tokens and component files, written only by the engine (not committed) |

See `ARCHITECTURE.md` for how the pieces fit.

## Prior work and AI assistance

Dextractor was started on December 14, 2026, in a new repository, and every line of its code was written during the buildathon with Claude Code under `nexus claude` (Nexus Auto, open and closed models). Nothing before that date contains code, schemas or fixtures. The build plan in `docs/plan.md` was written before Dec 14 as planning only.

Two agents outside Nexus helped as read-only planning and review agents: Prime, my planning agent, wrote the build plan and read results during the week, and Neon, an outside review agent, reviewed the plan, the scoring spec, the gate and the submission (`docs/reviews/`). Neither wrote any code in the repository. Any Claude review subagents that read code during the week ran inside the Nexus-connected profile.

It borrows ideas, not code, from my own earlier project design-agent (private, Nov-Dec 2026), a brand and design layer for agents: the model of a component as a function plus a look made of visible pieces; slots with machine-checkable limits that the product sets itself; reasons stored in DTCG `$description` and `$extensions`; color roles that name the roles they sit on, for contrast pairs; spring tokens and how their settle time is measured; and a set of UI lint rules whose thresholds come from WCAG 2.2. The default motion springs are the ones on design.justinperea.com. If the image route ships, it follows the measure-or-abstain rule from my earlier screenshot-token prototype, ui-lab. Plan section 4 has the full statement and the concept-by-concept table.

## Third-party

Everything the shipped code imports or calls, with its license:

| Package or tool | License | Used for |
|---|---|---|
| dembrandt | MIT | Website measurement: colors, type, spacing, component geometry |
| `@google/design.md` | Apache-2.0 | The DESIGN.md format and its lint |
| Base UI (`@base-ui/react`) | MIT | Component behavior (Select, Checkbox, Switch, Tabs, Field, Input) |
| React, `react-dom` | MIT | The app |
| Vite, `@vitejs/plugin-react` | MIT | Dev server and build |
| Playwright | Apache-2.0 | Extraction, probes, screenshots, video capture |
| pdfjs-dist (pdf.js) | Apache-2.0 | The PDF brand-guide route |
| `@modelcontextprotocol/sdk` | MIT | The MCP adapter and server |
| culori | MIT | OKLCH, WCAG contrast, ΔE2000 |
| pixelmatch | ISC | Per-instance pixel diff in the gate |
| pngjs | MIT | Reading and writing PNGs for that diff |
| postcss | MIT | Anti-cheat: parsing every changed declaration |
| ajv, ajv-formats | MIT | Schema validation for tokens, manifests and fixtures |
| yaml | ISC | Front-matter and fixture parsing |
| zod | MIT | Tool input schemas in the MCP adapter |
| tsx | MIT | Running TypeScript without a build step |
| ffmpeg | LGPL/GPL, called as a binary | Assembling the video |
| TypeScript | Apache-2.0 | Types and typechecking |

The plan's section 4 lists the same set with the reasoning for each.
