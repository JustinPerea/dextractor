# Dextractor

Stress-test a design system until it breaks, then heal it.

Built for the Fireworks Ultra-fast Buildathon (Dec 14-20, 2026) with Fireworks Nexus (`nexus claude`). Work started Dec 14, 2026.

![The stress grid during a heal: 70 of 85 green with the failing tiles red, then 85 of 85 green after the fixers and the gate have run](docs/assets/loop.gif)

*The heal loop, from the run in the demo video: the matrix fills as fixers patch the look files and the gate accepts or refuses each patch. 85 tiles: ten components and two screens under seven conditions.*

The build plan is in `docs/plan.md` (written before Dec 14 as planning only, no code; disclosed as prior work in its section 4). The pre-week research notes are in `docs/research-2026-12-10.md`. The kickoff check answers are in `docs/kickoff-checks-2026-12-14.md`.

## Status

Everything in the plan's core is built: the contract and its fixtures; the robots-gated website extractor and the normalizer that turns an extraction into DTCG tokens with provenance; the ten-component library, its showcase and the two demo screens; the 85-tile stress grid with its probes and scoring; the engine, the gate (five checks plus twelve anti-cheat rules) and the eight MCP tools; the heal loop with one fixer subagent per failing file; the token swap between references; the grid UI; and the 107 s demo video. The soak found one defect the two references never exercised (Card text at 200% on gov.uk and wikipedia.org tokens) and a fixer healed it. Five sources ship: a website, a brand-guide PDF, a DTCG design-token JSON export, a screenshot or mood board, and several of them merged with every choice traced to its source. Two of those are stretch routes: a brand-guide PDF is measured with pdf.js into the same tokens and runs the same grid, a DTCG design-token JSON export (Figma variables, Style Dictionary) is read into the same shape, and a screen recording is measured for its transition duration and easing, which become `ref.motion.duration.fast` and `ref.motion.easing.standard` on any extraction that passes `--motion`. The image and Figma sources are not shipped.

## Run it

Requires Node 22 or later, and a Chromium build for Playwright (the extractor, the probes and the screenshots all run in a real browser):

```sh
npm install
npx playwright install chromium   # once per machine; npm install does not fetch it
```

Then:

```sh
npm run demo:extract    # the judge path: no keys, no accounts. Serves the bundled demo site,
                        # starts the full engine and the app, extracts reference A, builds the
                        # system, generates the library, scores 85 tiles, swaps the tokens to
                        # reference B and scores again. Restores the files it wrote.
npm run engine:full     # the engine daemon on 127.0.0.1:4317 (DEXTRACTOR_ENGINE_PORT to change):
                        # eight MCP tools, the gate, the heal rounds and the grid feed
npm run dev             # the app (showcase, screens, /grid) on 127.0.0.1:5173
```

With Claude Code, the checked-in `.mcp.json` registers the `dextractor` MCP server (a thin stdio adapter that forwards to the running engine). Start `npm run engine:full` first, then open `/?page=grid`: the Source field runs a whole pipeline from the page, and the fixer subagents heal what it finds.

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
