> **Kickoff checks run, 2026-12-14 (build lane, piece 1):** answers in `docs/kickoff-checks-2026-12-14.md`. Corrected here: every `nexus claude` command also needs `--data-dir`; `NEXUS_CLAUDE_KEY_HELPER=1` does not move the key out of `settings.json` on a profile signed in to claude.ai; `CLAUDE_CODE_AUTO_MODE_SERVER=0` is not set yet; dembrandt is v0.47.0 and its library entry is `dembrandt/extractors`. Fireworks questions 3, 4 and 5 are answered by observation.
>
> **Justin's answer, 2026-12-11 (item 334):** tagline "Stress-test a design system until it breaks, then heal it." Registration: "Help me with it", then "Registered" the same morning. His Nexus account is the email he registered with (the free Pass ended Dec 8).
>
> **Justin's answers, 2026-12-10 (item 334):** name **Dextractor** (replaces the earlier name Dextract); apply all seven of Neon's changes ("Yes, apply all"); yes to the daily challenge posts from Dec 15; `nexus claude` runs on a separate Claude profile he signs in to; fixers take turns in one session when parallel subagents do not route through Nexus, with no headless `claude -p` fixers; repo under JustinPerea; design-agent stays private (described without a link); his own sites as references; captions, not narration.
>
> **Revision 2026-12-10: Neon's seven changes applied (REVIEW-3, a private review file), and the name changed to Dextractor.** Where each landed:
> 1. `nexus claude` isolation with `--settings-path`, subagent tiers, no headless fixers: sections 3.8, 6, 7, 9.
> 2. Gate fixes (heal waves, scoped no-tile-worse, perceptual fidelity, AST anti-cheat): sections 3.7, 3.8.
> 3. Image route moved to stretch 1, two contrasting websites for the swap, cut ladder: sections 3.1, 5, 6.
> 4. Normalizer, Select portal, probe and scoring fixes: sections 2, 3.2 to 3.7.
> 5. No model-reported telemetry, 8 MCP tools, judge reproducibility: sections 3, 3.9, 6.
> 6. Storyboard re-timed to the four required parts: section 8.
> 7. Housekeeping: name, closed questions, Prime and Neon disclosed: sections 1, 4, 10.

# Dextractor: Fireworks Ultra-fast Buildathon build plan

Prepared 2026-12-10 by Prime for Justin; revised the same day after REVIEW-3. Read-only planning: no code, no repo, no registration, no install. Sources: Neon's private review files (REVIEW.md, REVIEW-2.md, REVIEW-3.md, IDEA-CHECK.md), the research note `docs/research-2026-12-10.md`, and design-agent (`README.md`, `ARCHITECTURE.md`, `HANDOFF.md`, `PLAN.md`, `DECISIONS.md` items 65-70, 112, 129, 131, `research/plan-archive.md` "Interface components", `research/agent-components/findings.md`, `tools/agent_components_map.py`, `spec/brand-checks.md`, `spec/ui-lint.md`). Nothing in design-agent was changed.

Where this plan overrides the earlier notes:
- REVIEW-2's `ModelAdapter` (SDK calls to `model: "auto"`, a service-account key, an Anthropic Console key, a platform fallback) is dropped under Justin's decision 3. The product's engine never calls a model and never starts, wraps or signs in to Claude. All model work happens in Justin's own Claude Code under `nexus claude`, which is REVIEW-2's "Fallback #1" made the architecture. Fixers are in-session subagents or sequential turns of that same session; nothing starts a headless `claude -p` process (closed, question 8).
- REVIEW-2's scripted "the stuck tile escalates to Claude" beat is dropped. An MCP server cannot see which model served a turn, and Nexus Auto cannot be forced to pick Claude. The storyboard holds whichever model serves.
- REVIEW-2's gate (global energy plus bisect) is replaced by decision 2's rule: no tile may get worse, scoped by heal wave (3.8).
- The first research note's Ultra-fast figures are wrong. REVIEW.md corrected them: 4x Standard ($1.20 in, $4.80 out per 1M tokens on DeepSeek V4.1 Flash 1017) and 1,200+ tok/s, with Kimi K3.1 Pro Ultra-fast in preview.
- IDEA-CHECK and REVIEW-2 cut image and video sources. Decision 4 put them back; REVIEW-3 then moved the image route out of the must-work core because a website-to-website swap is the more reliable demo and Nexus Auto may not route image tool results to a vision model. Image, video, merge, PDF and Figma stay in the ordered stretch list (section 5), image first.

## 1. Pitch and name

Point it at a reference (a website now; in the stretch order a screenshot or mood board, a screen recording, several sources merged, a brand PDF, Figma variables) and it builds a full design system: DTCG `tokens.json` and `DESIGN.md`, where every value records the source it came from and how sure the extraction is, plus a component library with variants and states (ten components in the core, twelve once the overlays land), shown on a showcase page and composed into two product screens. Every component and screen is then rendered under stress: a 320 px window, 200% zoom, copy at the longest length each slot allows, right-to-left text, dark mode, and a full-data fixture. Each tile is scored by deterministic checks taken from WCAG 2.2 and design-agent's lint rules. Justin's Claude Code session, running under Nexus, heals the library one component file at a time, and a gate in the engine reverts any patch that makes a tile worse. Swapping the reference rewrites the tokens without a model call. The component files keep their fixes, so each later swap needs fewer of them, and the video can show that count falling.

**User and problem** (rules §3 ask for both). The user is a design engineer or a small product team adopting a look from a reference, such as a rebrand, a new client's site or a mood board. Today extraction tools hand them tokens that match the reference at one width in one language, and they find the breakage later, screen by screen, in their own app. Dextractor gives them a system that has already been checked and fixed under the conditions their users bring.

**Entry.** Indie track (judged on Nexus use, originality, ambition and whether it works end to end); model option Open + closed, so Nexus Auto can send hard turns to Claude on Justin's subscription.

**Name: Dextractor.** Repo `github.com/JustinPerea/dextractor`, MCP server name `dextractor`.

Name note:
- npm `dextractor` is taken (an unrelated link-downloader), and several unrelated GitHub repos use the name (a DEX extractor, an Android pentest tool, a genomics decoder). So never tell users to `npx dextractor`. The README and the video use `npm run` scripts. If it is ever published, use a scoped package, `@justinperea/dextractor`.
- The name is clear enough for a public hackathon repo. For searchability, always pair it with a tagline that leads with stress-testing and healing, so it does not read as one more extractor next to designlang (5,300 stars) and design-extract.

Tagline options (Justin picks, question 9):
1. "Stress-test a design system until it breaks, then heal it."
2. "Design systems that hold at 320 px, 200% zoom and right-to-left, healed on camera."
3. "Extract a design system, stress-test it, and heal what breaks."

Recommended: option 1. It leads with the differentiator, and extraction is implied by the product.

## 2. The key design question: how the component library and the heal loop fit together

| Option | What it is | Verdict |
|---|---|---|
| A. Generated library is the thing under test | Components are generated from fixed recipes plus the extracted tokens, shown on a showcase and composed into two screens. The grid runs over both. Heal patches component files. Swap rewrites tokens only | **Picked** |
| B. Neon's bundled app | A hand-written fragile dashboard with planted faults; tokens applied to it; the library is a separate export that is never tested | The faults are staged, which the rules punish (rules §8, "Fabricated ... results ... may disqualify"), and the library Justin asked for is never under stress |
| C. A model writes the components for each reference | Claude writes the library from scratch per reference, then heals it | Not deterministic and slow. A swap would throw away every fix, and it breaks decision 2's "no AI for writing tokens.css" in spirit |
| D. Heal the tokens | Search for token values that make the grid pass | Moves the system away from the reference and cannot fix structure (a fixed height, a physical margin). Kept only as the normalizer's deterministic contrast repair before any model runs |
| E. Heal the screens only | The library stays fixed; fixes land in screen files | A fix in one screen does not reach the system, and "the system holds up" is the pitch |

A wins for four reasons. Heal fixes land where every future screen inherits them. A swap keeps them. Its defects come from the reference's own values, with no planted faults (next paragraph). It is design-agent's item 69 in code: a component is a function plus a look. The function stays fixed and accessible, and the look is what gets healed.

**Where real defects come from.** dembrandt measures buttons, inputs, links and badges. For those, the generator's first pass copies what was measured: a computed height becomes a fixed height, padding measured on a left-to-right page becomes left and right padding, and a label that never wrapped on the reference gets `white-space: nowrap`. Each of those values held on the reference site because its copy, language and window fit them. For every other component (Switch, Tabs, Select, Table, Card, EmptyState, Checkbox) there is no measurement, and the first-pass recipe uses ordinary single-locale desktop defaults: a fixed `height`, `nowrap`, physical margins, a fixed single-row toolbar. These are the defaults typical generated starter kits emit, and the README says so. The stress columns supply the conditions the reference never faced. The entry claims this much: extraction gives you a system that looks right at one width in one language, and the heal loop makes it hold up. The README states the generator's policy (copy what was measured where there is a measurement, ordinary defaults elsewhere, nothing planted) so a judge can check it.

**What a swap rewrites and what it keeps.** A swap rewrites `tokens.json`, `tokens.css` and `DESIGN.md` from the new reference's signals. It never touches component files. Component looks refer only to tokens (semantic roles and component-tier tokens such as `component.button.height.md`), so the new values flow in through `tokens.css`, and heal patches made earlier (a `min-height` where a `height` was, logical padding, wrapping, a role swap for contrast) stay. The normalizer emits every custom property in `tokens.css` for every source, filling unmeasured `component.*` slots from `ref.font.size` and `ref.space` and tagging them `derived`, so a swap never leaves a dangling `var(--component-*)`. A separate "Reset library" action regenerates component files from the recipes, used for soak tests and to start the demo clean.

**What the healer may edit.** Look files only: each component's CSS module and the layout files of the two screens. Function files (the Base UI wiring, event handlers, ARIA) and the recipes are protected, and a patch that touches them is refused. A failure whose fix would need a function change ends as "needs you" with the evidence, and it is never forced. That is why the data stress is defined by the slot model (the table's page size is a slot `count` limit, filled at its limit) and not as 10,000 rows, which would need virtualization, a function change. Missing accessible names and a duplicate `main` are function and markup defects a CSS-only healer cannot fix, so H8 and H9 are build-time checks on the generator output (3.7), not heal-loop tile scores.

## 3. Architecture

```
sources ──► extractors ──► signals (raw, with provenance)
                              │
                              ▼
                         normalizer ──► tokens.json (DTCG) + DESIGN.md + tokens.css
                              │                 (deterministic, no model)
                              ▼
recipes (fixed) ──► component generator ──► library/<Component>/{component.json, look.module.css, function.tsx}
                              │
                              ▼
               showcase page + 2 demo screens  (Vite + React, HMR)
                              │
                              ▼
         engine daemon: persistent Playwright pages, probes, tile scores, gate, grid UI feed
                              ▲
             thin stdio MCP adapter (one per Claude process) ─── HTTP/WebSocket on localhost
                              ▲
     Justin's Claude Code session under `nexus claude`  +  in-session fixer subagents (or sequential turns)
```

**Process topology.** A stdio MCP server is one process per client, but the persistent pages, the file lock and the grid UI need one long-lived owner. So there are two programs: the **engine daemon** (Node, started with `npm run engine`; it owns Playwright, the workspace files, scores, the gate and the WebSocket the grid UI reads) and the **MCP adapter** (a thin stdio server each Claude process spawns, which forwards every tool call to the engine on localhost). The main session and every fixer subagent talk to the same engine.

**Judge reproducibility.** The public repo contains none of Justin's personal tooling (his local helper scripts and his private design-smell checklist); he runs those from outside the repo. The repo ships `npm run dev`, `npm run engine`, a checked-in `.mcp.json` for a judge who has Claude Code and Nexus, and a zero-key, zero-account command, `npm run demo:extract`, that runs extraction, library generation, stress scoring and a token swap on its own (rules §7: judges must be able to open and try the project).

### 3.1 Sources and extractors

| Source | Core or stretch | Extractor | Model-free part | Model part (in the Claude Code session) |
|---|---|---|---|---|
| Website URL | Core | dembrandt (MIT, credited) run as a library: computed styles, `--dtcg`, `--design-md` output, `--dark-mode` when the site has one, button, input, link and badge styles | All of it | None needed |
| Screenshot, image, mood board | Stretch 1 | Pixel clustering in OKLab (area-weighted), luminance and chroma sorting, role guess by area and contrast, contrast-pair repair | Palette, color roles with confidence, the light/dark polarity | A vision read of type scale, radius, density and spacing, written back through `propose_values` with confidence, only if kickoff check 4 shows image tool results reach a vision-capable model. Otherwise those groups take defaults marked `default` with low confidence (ui-lab's measure-or-abstain rule) |
| Video, screen recording | Stretch 3 | ffmpeg scene-change keyframes into the image route; frame-difference curves per transition for motion | Keyframes, durations, a spring fitted to the settle curve | Same as image |
| Several sources merged | Stretch 4 | Per-token choice by confidence and Justin's per-group picks | All of it | None |
| PDF brand guide | Stretch 5 | Text extraction: hex, RGB, CMYK and Pantone values, font names, stated minimums, with page numbers | Values and page references | Reading stated rules into `$description` reasons, quoted with page number |
| Figma variables | Stretch 6 | Figma MCP `get_variable_defs` | All of it | None |

### 3.2 Normalizer: tokens.json and DESIGN.md

Deterministic. Input: one or more signal files. Output: `tokens.json` (DTCG 2025.10), `DESIGN.md` (Google's `@google/design.md` format, checked with `npx @google/design.md lint`) and `tokens.css`.

**Two formats, two writers.** DTCG 2025.10 and `@google/design.md` do not share a value schema, so they are written by separate serializers from one internal model:
- `tokens.json` follows DTCG 2025.10 value objects: a `color` `$value` is `{ colorSpace, components, alpha?, hex }` (oklch, with a six-digit `hex` fallback on every color token), and `dimension` and `duration` values are `{ value, unit }`, never `"16px"` or `"200ms"` strings. A JSON Schema test in piece 2 validates the file.
- `DESIGN.md` is produced by a dedicated mapper to `@google/design.md`'s YAML schema, including `omitted:` entries when a source has no motion or another section, and is checked with `npx @google/design.md lint`.

`tokens.json` tiers:
- `ref.*` primitives: color ramps, `font.family`, `font.size` scale, `font.lineHeight.*`, `font.weight`, `space` scale, `radius` scale, `border.width.*`, `shadow`, `state.{hover,pressed}.opacity` (the state-layer values the component bindings use), and `motion.spring.<name>` as groups of three `number` tokens (`stiffness`, `damping`, `mass`), the shape design-agent's `spec/brand-checks.md` uses after Material 3. When no source gives motion, the defaults are the three springs of design.justinperea.com (`components/home-a2/springs.ts`, as design-agent's `spec/brand-checks.md` cites them: `smooth` 180/28/1, `quick` 300/30/0.8, `snap` 420/32/0.6), marked `default`.
- `semantic.light.*` and `semantic.dark.*` roles, the same set in each mode: `bg.canvas`, `bg.surface`, `bg.subtle`, `fg.primary`, `fg.muted`, `border.default`, `border.strong`, `accent.primary`, `accent.on-primary`, `accent.subtle`, `status.{danger,warning,success,info}.{fg,bg,border}`, `disabled.{fg,bg,border}`, `focus.ring`. Mode shape `semantic.<mode>` matches design-agent's checker.
- `component.*` tokens measured from the reference only where dembrandt measures them: `button`, `input` and `badge` (height, min-height, line-height, padding, radius), each an alias to a `ref` token when one equals it. Table row height, card padding and every other component token are derived from `ref.space` and `ref.font.size` and tagged `derived`.

Every token carries:
- `$description`: one sentence of reason in words ("Measured as the primary button's background on <source>, 14 of 14 instances").
- `$extensions["com.justinperea.dextractor"]`:
  - `provenance`: a list of `{source, method, evidence, confidence}`. The method is one of `computed-style`, `pixel-cluster`, `vision-read`, `pdf-text`, `derived`, `default`. Evidence is a selector, an image region, a frame time or a page number. Confidence runs from 0 to 1.
  - `reason_kind`: `measured`, `derived`, `inferred` or `default`. A reason a model guessed is `inferred` and never presented as measured, following design-agent's rule that a guessed reason is labeled as a guess.
  - `adjusted`: `{forAA: {from, to}}` when the contrast repair moved a value.
  - `on` and `use` on color roles, following design-agent's color-role extensions: `on` names the roles this one sits on, and `use` is `text`, `large-text`, `non-text` or `decorative`. These drive the contrast pairs.
  - `mapped_from` on a font that is proprietary or unavailable, naming the original family; the replacement is an open font.

Deterministic repairs before any component sees the tokens:
- **Base semantic pairs meet WCAG 2.2** in every mode: text on canvas and surface roles (4.5:1, 3:1 for large text) and non-text roles such as borders and the focus ring (3:1). Failing values move in OKLCH lightness to the nearest passing value, and `adjusted.forAA` records it. Measured component-tier fills and borders (a measured badge fill, a measured subtle border, a hover or pressed `color-mix`) are not repaired here: they stay faithful to the reference on pass 1 and can show real H4 and H5 failures, which the healer fixes by rebinding the component to the semantic role.
- Fonts resolve through Google Fonts or Fontsource where available. A proprietary family maps to the nearest open family, and the inspector says "mapped from <original>".
- A derived dark mode is built from elevation-ordered lightness bands, not by inverting lightness: `bg.canvas` about 0.14, `bg.surface` about 0.19, `bg.subtle` about 0.24, `fg.primary` about 0.95, `fg.muted` about 0.72, `border.default` about 0.36, `border.strong` about 0.52. Accent and status hues keep their hue, chroma is clamped back into sRGB with culori, and the foreground polarity of every `on-*` role (light or dark text) is chosen before the lightness repair. Its provenance is `derived`.

The inspector shows every token's provenance chain (the `/tokens/<path>` view and `npm run explain -- <path>`, not an MCP tool). Low-confidence tokens are listed at the top so Justin can see what the extraction did not measure.

### 3.3 Component generator: how a component is defined

Each component is a folder with three files.

`component.json`, the manifest, carries design-agent's model:
- `function`: what the component does and where its behavior comes from (`base: "@base-ui/react Select"` or `"native button"`), its parts as Base UI names them, and the WAI-ARIA Authoring Practices pattern it follows. A component spec names the library it is written against, because Base UI and Radix split the same component into different parts (design-agent, "Interface components").
- `quanta`: what is seen, each of one of six kinds (`fill`, `line`, `text`, `symbol`, `image`, `shadow`; design-agent's `properties.json`). The button has container (fill), label (text), icon (symbol), outline (line), state layer (fill), focus ring (line) and shadow (shadow), the seven quanta of design-agent item 65.
- `slots`: what content goes in, in design-agent's slot shape `{name, takes, limit, count, required}`, with the fields item 131 added: `slots_by: "product"` (the product sets its own limits), a machine-checkable `limit` (`maxLength`, `enum`, `minimum`/`maximum`), and `rests_on`, which names the measurement or the decision behind each limit. A slot also says whether truncation is allowed (`truncate: true` only with a full-text tooltip or title).
- `variants` and `states`. States are drawn from `rest`, `hover`, `focus-visible`, `pressed`, `disabled`, `invalid`, `selected`, `open` and `loading`, whichever apply.
- `bindings`: for each quantum, variant and state, the token that sets each property (`container.fill@primary.hover → semantic.accent.primary + ref.state.hover.opacity`), each with its reason.
- `reasons`: the generator's reason for each binding, plus every accepted heal patch with its tile evidence, rule, and the `sourceId` and `swapIndex` it was accepted under, appended by the gate.

`function.tsx` is written during the week by the build lane, is the same for every reference, and the healer may not touch it.

`look.module.css` is generated from the bindings by a fixed recipe. It refers only to custom properties from `tokens.css`. This is the file the healer patches.

**State rendering for screenshots.** Every recipe writes each interactive state twice: the real pseudo-class or Base UI data attribute, and a forced attribute (`.root:hover, .root[data-force-state="hover"]`). The showcase renders instances with `data-force-state` set, so hover, focus and pressed tiles are static and repeatable. The focus check also presses Tab for real on the screens, as design-agent's A2 rule does.

**Overlays stay inside their tile.** Base UI `Select`, and later `Dialog` and `Toast`, render their popups in a portal at `document.body`, outside `[data-component="Select"]`. In the showcase every portal mounts into its own tile wrapper (`<Select.Portal container={tileRef}>`, the wrapper `position: relative` with reserved min-height in the open-state tile). That keeps an open popup from overlapping neighboring rows (false H3 failures) and keeps defect attribution on the nearest `data-component` ancestor.

**Plain CSS modules, not Tailwind.** Search/replace patches on a CSS module are small and readable. A static check for raw values (T2) is simple on CSS, and the diff drawer shows each line with its reason. This differs from design-agent's choice of shadcn/ui with Tailwind for its own Viewer, which was made for building an app by hand. Here the library is generated and then patched.

### 3.4 The component set

Derived from what two common product screens need:
- **Orders** (a data screen): Tabs (All, Open, Refunded), a search TextField, a Select filter, an Export Button, a Table with a Badge for status and a Checkbox per row, an EmptyState when there are no rows, and a Toast after an action.
- **Account settings** (a form screen): Cards for sections, TextFields (name, email, VAT number), a Select (country), Switches (notifications), a Checkbox (terms), Buttons (Save, Cancel, Delete account), and a Dialog to confirm the delete.

| Component | Behavior from | Variants | States | Breaks under |
|---|---|---|---|---|
| Button | native `button` | primary, secondary, ghost, danger; sm, md; icon leading | rest, hover, focus-visible, pressed, disabled, loading | long copy, 200%, RTL (icon side), target size |
| TextField | Base UI Field + Input | default; with help; with error | rest, focus-visible, invalid, disabled | 200%, long label and error, dark contrast of border (3:1 non-text) |
| Select | Base UI Select | default | rest, focus-visible, open, disabled | long option text, 320 px, popup in RTL |
| Checkbox | Base UI Checkbox | default; with description | rest, checked, focus-visible, disabled | long label wrap, target size |
| Switch | Base UI Switch | default | off, on, focus-visible, disabled | track contrast in dark, thumb travel in RTL |
| Tabs | Base UI Tabs | default | rest, selected, focus-visible | 320 px, long tab names, indicator in RTL |
| Badge | span | neutral, success, warning, danger, info | rest | status contrast in dark, long text |
| Card | section | default; with footer | rest | 320 px padding, long titles |
| Table | native `table` in a scroll container | default; selectable rows | rest, row hover, row selected | 320 px (the table may scroll inside its container, but the page and the toolbar above it must not), at-limit rows, long cells |
| EmptyState | composite (text and Button) | default | rest | 320 px, long copy |
| Dialog | Base UI Dialog | default; danger | open, focus-visible on buttons | 320 px, long title, focus inside |
| Toast | Base UI Toast | neutral, success, danger | entering, shown | long text, stacking at 320 px |

Why these twelve:
- Each appears on at least one screen, so the screens use only library parts.
- Together they use every token group: all color roles including status and focus, the type scale, space, radius, shadow and the springs. The Switch thumb, the Tabs indicator, the Dialog and the Toast move on springs.
- Every stress column has a component it can break.
- design-agent's `behavior` library has entries for most of them (dialog focus, toast timing, tabs keyboard), so the function side follows Base UI and the ARIA patterns and is not invented.

**Must-work core: the first ten** (all but Dialog and Toast), with the fallback cut in section 5 if the early pieces run long. Dialog and Toast are in stretch 2. They add portals, focus trapping and timed motion to the probes, which is the riskiest probing work, and the ten-component library already makes both screens except the delete confirm and the post-action toast. Until they land, the Settings screen's delete button opens nothing and the Orders export shows an inline Badge.

Later stretch components: Avatar, Tooltip, Menu, side navigation, Radio group, Pagination, Progress.

### 3.5 Showcase and demo screens

- **Showcase page**: every component, shown as a compact strip of about 6 to 10 instances that covers every variant and every interactive state without a full variant-by-state product, each instance wrapped in `data-component` and `data-variant` so a defect is attributed to its file. It doubles as the library's documentation page: each section shows the component's slots and limits, its token bindings and the reasons behind them.
- **Two screens**, Orders and Account settings, written during the week from library components and a small set of layout primitives (`Stack`, `Cluster`, `Grid`) only. A static check fails a screen that imports anything else or writes a raw value. Each screen has exactly one `main`.
- **Fixtures by stress column**: English at rest, German at each slot's `maxLength` for long copy, Arabic for RTL, the page-size limit for max data. Fixture text is written to the slot limits in `component.json`, so the stress never puts more in a slot than its manifest allows. The empty state is a separate fixture (3.6).

### 3.6 Stress grid

Seven columns per row. One row per component (its showcase section) and one per screen.

| Column | How it is set |
|---|---|
| Rest | 1280 x 800, light, English. Also the fidelity baseline |
| 320 px | 320 x 800 |
| 200% zoom | window at half its CSS size (640 x 400), as design-agent's A4 rule defines 200% zoom. This is page-zoom pressure: reflow, wrapping, fixed heights and toolbars. It does not test `px` against `rem` font sizes, and the plan makes no such claim |
| Long copy | German fixtures at each slot's limit |
| RTL | `dir="rtl"`, Arabic fixtures |
| Dark | `semantic.dark` |
| Max data | every `count` slot at its limit |

Empty is its own fixture and not a column: the EmptyState row shows it in every column by definition, and Orders has one extra tile, "Orders empty", scored at Rest. So Orders never has to show an empty state and a full table on one page at once.

Core size: 10 component rows plus 2 screen rows, by 7 columns, is 84 tiles, plus the Orders-empty tile, 85. Persistent pages: 7 columns by 3 pages (showcase, Orders, Settings) plus the Orders-empty page is 22 pages in one Chromium, each held open with Vite HMR. One patch to a component file re-probes every tile whose page holds an instance of that component: its own 7 showcase tiles, the showcase tiles of components that contain it (EmptyState holds a Button; Table rows hold a Checkbox and a Badge), and the screen tiles where it appears. For Button that is the largest set, about 35 tiles. `end_round` then runs the full grid once, so nothing outside the affected set changes unseen. The target is a median recheck of 1.5 s or less for the affected set from the patch write to the updated scores, measured on every patch and shown in the grid, and a piece's check fails if the median goes over. To keep within it, contrast checks (H4, H5) run on computed colors with DOM ancestor alpha compositing, and bitmap capture is reserved for H6 when the computed outline, box-shadow and border difference is inconclusive, and for the Rest fidelity check.

**Deterministic probing.** The engine's Playwright contexts call `page.emulateMedia({ reducedMotion: "reduce" })` and inject a probe stylesheet that sets `transition-duration: 0s !important; animation-duration: 0s !important`. After each HMR update the probe waits one `requestAnimationFrame` and `document.fonts.ready` before it measures. The user's live `/grid` and showcase tabs keep the full springs. The same input must score the same twice.

### 3.7 Scoring per tile

All checks are deterministic, run in the page through Playwright and the Chrome DevTools Protocol. The definitions and thresholds follow design-agent's `spec/ui-lint.md` "Rule definitions another project can copy", re-implemented and cited to WCAG 2.2 directly, since design-agent's practice ids are in a private repo.

Hard checks (a tile passes only with none):

| Rule | Measures | Threshold and source |
|---|---|---|
| H1 Reflow | document scrolls sideways | at 320 CSS px, none; data tables excepted (WCAG 2.2 SC 1.4.10) |
| H2 Text cut off | a line that fits at rest is clipped, ellipsized or newly overlaps at 200% or long copy, unless its slot has `truncate: true` | SC 1.4.4. A clip counts only when `scrollWidth - clientWidth` or `scrollHeight - clientHeight` is 3 px or more, because Chromium reports 1 to 2 px of subpixel noise on healthy controls |
| H3 Overlap | two controls' boxes intersect | more than 4 px² |
| H4 Text contrast | each text run against what is painted under it, from computed colors composited through ancestor alpha | 4.5:1, 3:1 large (SC 1.4.3). Disabled controls (`[disabled]`, `[aria-disabled="true"]`) are exempt, as the success criterion exempts inactive components |
| H5 Non-text contrast | input borders, switch track, focus ring, checkbox box | 3:1 (SC 1.4.11). Disabled controls exempt |
| H6 Focus visible | focus-visible render differs from rest in or around the box, at 3:1 against neighbors | SC 2.4.7, SC 1.4.11 |
| H7 Target size | a 24 x 24 CSS px square fits in the control's interactive hit target (a checkbox's `<label>` or padded hit area, not its 16 px indicator) | SC 2.5.8 AA |

Build-time checks, run once on the generator's output in pieces 5 and 6 as unit and Playwright tests and not as heal-loop tile scores, because a CSS-only fixer cannot fix them:
- **H8 Accessible name**: every control has a non-empty name, and the name holds the visible label (SC 4.1.2, SC 2.5.3).
- **H9 Main landmark**: exactly one `main` on each screen page (WAI-ARIA, APG).

Soft checks (counted in the score; a tile is green only at zero):
- **T1 Off the scale**: a rendered padding, gap, radius, font size, family, weight, line height or duration that equals no token of its kind. The allowed values come from the browser itself: the engine renders a hidden swatch element that references every custom property in `tokens.css` in the same page and reads the resolved values. That handles `rem`, `calc()`, `oklch()`, `color-mix()`, `0px`, `0s`, `normal`, and pill radii (a radius at or above `min(width, height) / 2 - 1` counts as the pill token). Lengths compare within 0.5 px and colors within Delta-E 2.0.
- **T2 Raw value**: a literal in the component's CSS that equals a token, where it should use the custom property.
- **RTL physical**: `margin-left`, `padding-right`, `left:` and similar physical properties in a look file, found by parsing the CSS (below). Counted on the RTL tile.

Tile score = 10 × hard findings + soft findings. Lower is better, and green means 0.

**Fidelity** (guards the reference look): each component's Rest tile is saved as a baseline image after generation, again after every swap (new tokens change every Rest pixel), and again after an accepted patch that fixed a failing Rest tile. A patch passes fidelity only when both parts hold:
1. A perceptual image diff (`pixelmatch` with `includeAA: false`, `threshold: 0.15`) changes no more than a set share of the Rest tile's pixels, when Rest was already passing. The share is 3 to 5%, fixed in piece 2 against red and green fixtures before any heal run, and not tuned afterward. A fixed 0.5% cap would reject valid fixes: a one-pixel text shift changes antialiasing across 5 to 15% of a small tile.
2. Rest token invariants, enforced even when Rest was failing: the primary variant's background color, text color, border color, border radius and font family at Rest stay within Delta-E 3.0 of the extracted contract (and in the same font family) before the baseline may be updated. Without this, a fixer could strip a component's style while fixing one warning and lock the ruined render in as the new baseline.

**Anti-cheat**: the engine parses the patched look file with a real CSS parser (`postcss` or `css-tree`) and does not match strings. Any one of these refuses the patch outright.
- `overflow: hidden`, `clip`, `auto` or `scroll` on any component, except on the `[data-scroll-container]` inside Table (and never on `html`, `body` or a slot's container).
- `transform: scale(...)`, `zoom`, `clip-path`, `content-visibility`, or `word-break: break-all` anywhere.
- Asymmetric four-value `margin` or `padding` shorthands (right not equal to left).
- A primary label's `font-size` lowered below `ref.font.size.sm`, or non-zero Rest padding set to zero inside an `@media`, `@container` or `[dir="rtl"]` rule.
- `display: none`, `visibility: hidden`, `opacity` below 0.5 or `font-size` below the type scale's smallest token on any required slot or control.
- `text-overflow: ellipsis` or `line-clamp` on a slot without `truncate: true`.
- `!important` on a property a token sets.
- A new literal color, or a new literal length or duration that T1 or T2 would flag. Values no token kind covers stay allowed: `0`, `auto`, `min-width: 0`, percentages, `fr`, and breakpoints inside `@media` or `@container` queries.
- Any change outside the assigned file.

### 3.8 The heal loop and its gate

**The gate lives in the engine, not in a prompt.** Fixers cannot write files. They send hunks to `submit_patch`, and the engine decides. Claude Code has Edit and Bash tools, so out-of-band edits are caught two ways:
- The engine keeps a sha256 of every workspace file. A file watcher that sees a change the engine did not make restores the file from the engine's copy and logs `OUT_OF_BAND_EDIT`, which shows in the grid.
- The repo's `.claude/settings.json` holds PreToolUse hooks that block Edit and Write on `workspace/` while heal mode is on, and block Bash commands that write there (`sed -i`, redirects, `cat >`, `tee`). The build lane edits `generator/`, `engine/` and `app/`; only the engine writes `workspace/`. The fixer subagent has no Bash, Edit, Write or Read tool at all, so the hooks guard the main session, and the file watcher backs everything up.

**Apply order.** Fixers think in parallel and the engine applies serially. Patches wait in one queue across the whole engine. Each is applied alone, HMR runs, the affected tiles are re-probed, and the gate decides before the next patch is applied. Screens share components, and applying one patch at a time keeps each tile's change attributable to one patch. The engine applies each patch as it arrives, without waiting for the slowest fixer. Queue time is roughly the recheck time times the number of dirty files in a wave (about 1.5 s each at the target); the filmed run's real figure replaces that estimate, and the demo is not sped up (section 8).

**Heal waves.** Healing runs in three waves, so a fix never lands against a stale or unhealed neighbor:
1. **Wave 1, leaf components**: Button, TextField, Badge, Tabs, Card, Checkbox, Switch, Select.
2. **Wave 2, composite components**: Table, EmptyState. A composite's fixer is started only after the leaves it contains are done, so its CSS is written against their final dimensions.
3. **Wave 3, screens**: Orders and Account settings, whose layout files are patched last, so a screen workaround cannot hide a defect that belongs in a component.

**The gate.** A patch is accepted when all of these hold, in this order:
1. Every hunk's `old` text matches exactly once in the assigned file.
2. No anti-cheat rule fires on the patched file.
3. Vite compiles it with no error and the page logs no `console.error`.
4. No scoped tile's score rises, and at least one falls. The scope is the patched component's own showcase tiles, the tiles of composites that contain it, and every tile that is already green. A tile that is still failing and unhealed (a screen waiting for wave 3) does not block a valid component fix. Once a tile turns green it is locked: no accepted patch may ever turn a green tile red. Without this scoping, a Button fix that wraps its label and pushes Orders' not-yet-healed toolbar into overflow would be reverted forever, and Orders would never get its turn.
5. The Rest tile passes the fidelity gate (3.7): the perceptual diff and the token invariants.

Anything else reverts the file byte for byte from the engine's copy, and the fixer gets the reason (`TILE_WORSE: orders@rtl 0→10 H3`) in the tool's answer. An accepted patch appends its hunks, the tiles it fixed, the rules, the fixer's stated reason, and the current `sourceId` and `swapIndex` to `component.json` `reasons` and to `heal-log.jsonl`.

**Rounds.** Within a wave, a round sends one fixer to each file that owns a failing tile. A defect is attributed by the nearest `data-component` ancestor; a defect on screen layout goes to that screen's file. A file gets at most 4 rounds. After that, or after two rounds with no accepted patch, it is marked "needs you" with the failing tiles, the measured and expected values, and its last rejected patch.

**The fixer packet** (`get_defects`) holds everything the gate checks, because design-agent measured that a rule a check enforces has to sit where the agent reads it. On its agent-component catalog, stating one hidden rule took valid fills from 27 of 60 and 22 of 60 to 20 of 20 for both models (`research/agent-components/findings.md`). Each packet has:
- the file's source;
- each defect with its tile, rule, selector, measured value and expected value;
- every gate and anti-cheat rule in words;
- the token names and values it may use;
- the component's slot limits;
- the fidelity limit;
- its own earlier rejected patches with the reason for each.

**How fixers run.** Nothing outside Justin's session starts Claude, and there are no headless `claude -p` processes. The buildathon profile is connected with `--subagent auto --sonnet auto` (kickoff check 2), so subagent calls that name a tier route through Nexus Auto instead of pinning to Anthropic defaults.
- *Preferred:* the repo defines one project subagent, `.claude/agents/dextractor-fixer.md`, with `model: inherit` and a strict tool allowlist (`mcp__dextractor__get_defects`, `mcp__dextractor__submit_patch`, nothing else: no Bash, Edit, Write or Read). The main session's `/heal` command starts one such subagent per dirty file in the current wave, after `round start`. Each fixer's turns route through Auto.
- *If subagents do not route through Auto, or hit the Pro pass's rolling cap too fast:* fixers take turns in the main session, one dirty file at a time. Slower, still through Nexus, and the answer Justin gave to this question (closed).

The product never calls a model API. Every model turn is Justin's own Claude Code under `nexus claude`: easy turns go to Fireworks open models (Ultra-fast once unlocked) and hard turns go to Claude on his subscription. `CLAUDE_CODE_AUTO_MODE_SERVER=0` is to be set on the profile (not set as of Dec 14; it waits for Prime's or Justin's go-ahead because it turns off a server-side safety check), with explicit project permissions for `mcp__dextractor__*`, so Claude Code's auto-mode safety classifier does not make extra Fireworks calls that bill against the Pro quota and appear in Nexus Analytics under models the session did not pick.

**Model and speed labels come from the transcript, not the model.** A fixer does not know which model Nexus routed its turn to, or its token count or decode time, so `submit_patch` carries no self-reported telemetry (fabricated numbers would break rules §8). The engine instead reads Claude Code's session transcripts (`.jsonl`, and subagent transcripts under the profile's `projects/` folder) read-only, and attaches the serving model and token fields it finds there to each patch. If kickoff check 3 shows the transcripts do not record the serving model under Nexus, the grid drops per-patch model labels and the video relies on the Nexus status line and `nexus claude usage`.

### 3.9 MCP tools

Eight tools, one line each: name, input, output. Fixers may call only `get_defects` and `submit_patch`. The schemas of the other six load only in the main session's use; keeping the count small limits per-turn schema weight under Nexus.

| Tool | Contract |
|---|---|
| `extract_source` | `{kind: "url", ref, options?}` → `{sourceId, summary, signalsPath, previews[]}`. Runs the extractor, stores raw signals with provenance. No model. Later stretch pieces add the `image`, `video`, `pdf` and `figma` kinds |
| `build_system` | `{sources: [{sourceId, weight?, groups?}]}` → `{tokensPath, designMdPath, cssPath, lint: {errors, warnings}, adjusted[], mapped[], lowConfidence[]}`. Deterministic normalize plus `design.md lint` |
| `generate_library` | `{components?: [names]}` → `{components: [{name, variants, states, files}], showcaseUrl}`. Resets component files from recipes; refused while heal mode is on |
| `run_grid` | `{scope?: "all"|component|screen}` → `{tiles: [{id, row, column, score, pass, findings[]}], total, medianRecheckMs}` |
| `round` | `{action: "start"|"end", wave?}`. `start` → `{round, wave, files: [{file, failingTiles, rounds_used}], needsYou[]}` and turns heal mode on and locks the workspace; `end` → `{accepted, reverted, greenBefore, greenAfter, needsYou[]}` |
| `get_defects` | `{file}` → the fixer packet (3.8) |
| `submit_patch` | `{file, hunks: [{old, new, reason}]}` → `{accepted, why?, tilesBefore, tilesAfter, recheckMs}`. Applied through the serial queue and the gate. No model or token fields: the engine adds verified ones from the transcripts |
| `swap_reference` | `{sourceId | tokensSnapshot}` → `{tokensPath, failingTiles, newlyFailing[], stillGreen, carriedOver, addedForThisSource}`. Rewrites tokens only, then re-runs the grid |

Not MCP tools: the token explanation (`/tokens/<path>` in the app and `npm run explain`) and the export (`npm run export`, which writes tokens.json, DESIGN.md, tokens.css, the component folders, `lint-policy.json` and a static build of the showcase). The stretch image route adds `get_source_signals` and `propose_values` only if kickoff check 4 passes.

### 3.10 Lint policy (design-agent item 112)

The system exports `lint-policy.json`: the rules on, their thresholds, which token kinds T1 and T2 judge, and the slots allowed to truncate. The grid reads its rules from this file, so the policy a team ships is the one the system was healed against. A stylelint config generated from it is stretch 7.

### 3.11 The grid UI

A page in the same Vite app (`/grid`), fed by the engine's WebSocket. Justin checks screens against his own design-smell checklist before any screenshot goes to him; the repo does not reference that file.
- A compact status matrix (one cell per tile, spring-animated pass, fail and healing states, with the score) sits beside a large live preview pane of the active tile, so a viewer can see one clipped Button label at 200% zoom snap into a wrapped button when the patch lands. 85 tiny thumbnails would be unreadable in a video.
- Tile state (failing, healing, green, needs you) is the only color on the grid, and tiles change state on a tuned spring.
- The score and the round counter change with NumberFlow-style digits.
- No accent bar on a left edge; a selected tile is shown by a fill and its drawer.
- Every badge shows state (the rule that failed, the model that served a patch when the transcripts give it). Labels name the person's task ("Fix 3 tiles in Button", "Needs you: Table at 320 px").

Drawers: token inspector with provenance, a tile's findings and the patches that touched them, and the diff of each accepted patch with its reason, shown beside a Before and After Rest preview. After a swap the diff drawer reads "Carried over from reference A (X fixes) · Added for reference B (Y fixes)".

The grid viewer is built minimal in piece 7, so convergence and reverts are visible during the soak runs, and polished in piece 10.

## 4. What design-agent contributes, and the prior-work statement

design-agent is Justin's P1 project. Its GitHub repo is **private** and MIT-licensed, and its security audit batch 2 is paused while it stays private. So the entry reuses concepts and no code, and the public repo links nothing there (closed, question 4). Primary sources (WCAG 2.2, WAI-ARIA APG, Base UI docs, DTCG) are cited directly in the public repo.

| Concept | design-agent source | How it shows up here |
|---|---|---|
| A component is a function plus a look; a function belongs to a part, what is seen is quanta | items 68-70 | `function.tsx` fixed, `look.module.css` healed; `quanta` in the manifest |
| Six kinds of quanta and their properties | `research/properties/properties.json`; item 65's seven button quanta | `quanta` field; bindings per property |
| Slot model with limits, `slots_by: product`, machine-checkable limits, `rests_on` | items 129, 131; `research/agent-components/findings.md` | `slots` in each manifest; long-copy and data fixtures are written to the limits |
| A rule the check enforces must be in what the agent reads | agent-components measure 1 vs 1b | The fixer packet carries every gate rule |
| Reasons in DTCG `$description` and `$extensions`; guessed reasons labeled | PLAN.md §2 step 3; records spec | `$description`, `reason_kind`, provenance |
| Color roles with `on`/`use` for contrast pairs; the WCAG luminance method | `spec/brand-checks.md` | Normalizer contrast repair, H4, H5 |
| Spring tokens as `stiffness/damping/mass` groups and the settle-time method | `spec/brand-checks.md` | `ref.motion.spring.*`; default springs |
| UI lint rule definitions (accessible name, focus visible, target size, text at 200%, main landmark, reflow, contrast, T1, T2) | `spec/ui-lint.md` | H1-H9, T1, T2, re-implemented |
| A brand exports a lint policy | item 112 | `lint-policy.json` |
| Base UI as the behavior base; a spec names its library | items 35-36; "Interface components" | `function.tsx` on Base UI |

Other prior work to name:
- **ui-lab** (a private prototype): its measure-or-abstain rule for screenshot tokens is the policy of the image route (stretch 1). Concept only.
- **Nebula's extraction lane** ("Nebula - Extraction Surface", design-agent item 119): overlaps the image route in purpose. No code.
- The springs of design.justinperea.com as motion defaults.
- This plan and the Neon reviews, written before Dec 14, by two read-only agents (below).

Third-party, credited in the README with licenses:
- dembrandt (MIT)
- `@google/design.md` (Apache-2.0)
- Base UI (MIT)
- React and Vite (MIT)
- Playwright (Apache-2.0)
- `@modelcontextprotocol/sdk` (MIT)
- culori or an equivalent OKLCH library (MIT)
- pixelmatch (ISC)
- postcss or css-tree (MIT)
- ffmpeg (LGPL/GPL, called as a binary; stretch)
- pdf.js (Apache-2.0; stretch)
- Google Fonts and Fontsource font files under their own licenses

Related work listed for positioning: designlang, coherent-design-method, vlmkit, StyleSentry, ReTint, anydesign (REVIEW-2 §1, IDEA-CHECK §1).

**Draft prior-work statement for the submission** (Justin edits; it goes in the README and the HackerSquad form):

> Dextractor was started on December 14, 2026, in a new repository, and every line of its code was written during the buildathon with Claude Code under `nexus claude` (Nexus Auto, open and closed models). Nothing before that date contains code, schemas or fixtures.
>
> Two agents outside Nexus helped as read-only planning and review agents: Prime, my planning agent, wrote the build plan and read results during the week, and Neon, an outside review agent, reviewed the plan, the scoring spec, the gate and the final submission. Neither wrote any code in the repository. Any Claude review subagents that read code during the week ran inside the Nexus-connected profile.
>
> It borrows ideas, not code, from my own earlier project design-agent (private, Nov-Dec 2026), a brand and design layer for agents. From it come: the model of a component as a function plus a look made of visible pieces; slots with machine-checkable limits that the product sets itself; reasons stored in DTCG `$description` and `$extensions`; color roles that name the roles they sit on, for contrast pairs; spring tokens and how their settle time is measured; and a set of UI lint rules whose thresholds come from WCAG 2.2. The default motion springs are the ones on design.justinperea.com. If the image route ships, it follows the measure-or-abstain rule from my earlier screenshot-token prototype, ui-lab.
>
> Built during the week: the website extractor's wrapper; the normalizer, its provenance and its contrast and font repair; the component manifests, recipes and generator; the component library (ten components, twelve if Dialog and Toast ship), showcase and two screens; the stress grid, the probes and the scoring; the engine, the gate and the MCP tools; the heal and swap flow; the grid UI; and the video. Image, video, PDF, merge and Figma sources are listed as shipped only if they were.
>
> Third-party code: dembrandt extracts styles from websites (MIT), `@google/design.md` provides the DESIGN.md format and lint (Apache-2.0), and Base UI provides component behavior (MIT), with React, Vite, Playwright and the MCP SDK.

## 5. Must-work core, cut ladder and ordered stretch

**Must-work core.** The demo cannot ship without all of it.
1. Website source (dembrandt), with two contrasting reference websites locked early.
2. Normalizer with provenance, contrast repair and font mapping; DTCG 2025.10 validity and `design.md lint` passing.
3. Ten components (Button, TextField, Select, Checkbox, Switch, Tabs, Badge, Card, Table, EmptyState) with manifests, variants and states.
4. Showcase and the two screens.
5. Grid: 85 tiles, hard and soft checks, fidelity and anti-cheat.
6. Engine, MCP adapter and gate with serial apply, heal waves and out-of-band protection.
7. `/heal` through in-session fixer subagents, or sequential turns, under `nexus claude`.
8. Swap between the two contrasting websites, rewriting tokens only, keeping patches, with a fix count per swap.
9. Grid UI with drawers.
10. `lint-policy.json` read by the grid.
11. README with the judge path (`npm run dev`, `npm run engine`, `.mcp.json`, `npm run demo:extract`), prior-work statement, video and the private usage proof.

**Cut ladder.** If piece 3 (the thin slice) or the pieces after it run long, cut in this order. Each cut removes surface area and keeps the story: extract, generate, stress, heal, swap.
1. The image route is already out of the core (stretch 1), so a website swap is the demo.
2. Trim piece 5 from 10 components to 6 plus EmptyState (Button, TextField, Badge, Tabs, Card, Table, and EmptyState as a light composite), and piece 6 from two screens to one rich screen (Orders). Select (which removes the portal work), Checkbox and Switch move to stretch 2. Every token group and every stress column still has a component that breaks.
3. Drop the Max data column and the Orders-empty tile in favor of one empty-versus-full toggle probe on Orders and Table. The grid has six columns (Rest, 320 px, 200% zoom, Long copy, RTL, Dark), about 48 tiles over about 14 pages. The recheck target becomes easier to hit and the grid reads more clearly in the video.
4. Keep `lint-policy.json` as an exported file and not a live rule engine; use plain CSS transitions and a plain score counter on the grid until piece 10; drop the static showcase build from `npm run export`.
5. Drop parallel subagents and per-patch model labels; run `/heal` sequentially in the main `nexus claude` session, relying on the Nexus status line and `nexus claude usage`. This is the fallback Justin already approved.

Never start a stretch piece until pieces 1 to 9 pass their soak runs, and never let one displace pieces 10 and 11.

**Stretch, in order.** Start each only when everything above it passes its checks. Justin's original wish was multi-source extraction, and these keep it ahead of the polish items.
1. **Image route** (screenshot, image, mood board): OKLab clustering, role guess, contrast repair, and a vision read only if check 4 passes. Piece S1 below.
2. Dialog and Toast (overlays, focus inside, springs in use), plus Select, Checkbox and Switch if the cut ladder moved them.
3. **Video source**: keyframes into the image route, plus motion tokens (duration, easing, spring fit) from frame-to-frame change.
4. **Merging several sources** with per-choice attribution in the inspector.
5. **PDF brand guide**: values with page numbers, stated rules as quoted reasons.
6. **Figma variables** as a source.
7. Lint policy exported as a stylelint config, and `npm run export` as an installable package folder.
8. More components: Avatar, Tooltip, Menu, side navigation.
9. A public showcase build on justinperea.com `/lab`, after the deadline and outside the entry.

## 6. Build order: pieces, checks and reviews

External dates only: Nexus access and kickoff Mon Dec 14; daily challenges from Tue Dec 15 at 17:00 UTC, so Ultra-fast can be on Wed Dec 16 at the earliest; Thu Dec 17 is the event's rest day; Open Game Jam closes Fri Dec 18, the day submissions open; submissions close **Mon Dec 21 07:59 UTC** (Sun Dec 20, 11:59 PM PST). HackerSquad keeps the latest saved version of a submitted entry, so Justin can submit once the core works and keep updating until the deadline instead of risking one upload at the cutoff. The Nexus CLI browser key lasts 7 days, so a Dec 14 login expires around the deadline; run `nexus login` again on Friday or Saturday.

**Before Dec 14 (no code, schemas, fixtures or site tests, since the project must start in the window):** Justin's answers to the open items in section 10, registration and approval, the Fireworks questions asked in Discord, and a list of candidate reference sites by name only.

**Lanes.** All building runs locally under `nexus claude`, because Nexus does not support Claude Code cloud sessions. That rules out cloud lanes, and Codex, Cursor and Devin must not write code for the entry. One build lane, "Dextractor - Build", in this repository. A second lane in `.worktrees/` only if the components and the engine can be built apart after piece 3. Prime coordinates and reviews; Prime and Neon are read-only and disclosed in the prior-work statement (section 4). Every Claude review subagent that reads the repo runs inside the Nexus-connected buildathon profile, never on a separate non-Nexus profile. Justin runs heavy local work (soak tests) through his own local helpers, which live outside the repo. The build lane keeps `implementation-notes.md` and `ARCHITECTURE.md` from the first commit.

| # | Piece | Done when | Review |
|---|---|---|---|
| 1 | Kickoff checks (section 7) and repo scaffold, with `npm run dev`, `npm run engine`, `.mcp.json` and `npm run demo:extract` stubs from the first commit | each check has a recorded answer or its fallback is chosen; a hello tool round-trips from `nexus claude` through the adapter to the engine; the default profile's `~/.claude/settings.json` hash is unchanged | Prime reads the answers before piece 2 |
| 2 | Contract: `tokens.json` schema (DTCG 2025.10 value objects, with a JSON Schema test), the `DESIGN.md` mapper, manifest schema, scoring spec (rules, thresholds, tolerances, T1 lookup method, anti-cheat on a CSS parser, heal waves, gate order, fidelity limit) written as files with tests | schema validators pass on hand-written examples; `design.md lint` passes on the mapper's output; every rule has a red and a green fixture | **Neon reviews the spec** before the scorer is built: thresholds against WCAG, gaps a fixer could exploit |
| 3 | Thin slice through the one unknown: Button only, the Rest and 200% columns, hand-written tokens, the engine with two persistent pages, `submit_patch` with the gate, one fixer under `nexus claude` | a real fixer under Nexus turns the Button 200% tile green through the gate; a patch that hides the label is refused; recheck time measured; the transcripts are read to see which model served each fixer turn | Prime reads the result; if the loop does not work here, the plan is revisited before more is built |
| 4 | Normalizer and website route; lock the two reference websites | 4 or 5 candidate sites extracted; 2 contrasting sites locked (one compact and light, one spacious and dark or in larger type) that extract in under about 6 s with no bot wall and are Justin's own sites for the video; at least two independent public sites with a clean `robots.txt` also run for the README soak; `design.md lint` at 0 errors; every token has provenance; every base semantic pair passes in both modes; every `tokens.css` property is emitted for each source | Sonnet reviewer on the diff |
| 5 | Ten components: function, recipes, generator, showcase compact strips; H8 and H9 as build-time checks; portals mounted inside their tiles | every variant and state renders; T2 = 0 and H8 = 0 at Rest; no open popup leaves its tile; one screenshot of the showcase to Justin | **Opus design review** of the showcase against the taste rules and Justin's design-smell checklist |
| 6 | Two screens and fixtures | screens import only library parts and layout primitives; each has one `main`; fixtures stay within slot limits | Sonnet reviewer |
| 7 | Full grid, probes, scoring, minimal grid viewer | 85 tiles scored; the same input scores the same twice with motion off in the probe contexts; median recheck of 1.5 s or less on 20 sample patches; every rule's red fixture fails and its green fixture passes; disabled, 1 to 2 px H2 noise and compound-control H7 false positives each have a green fixture | Sonnet reviewer; screenshot of the grid to Justin |
| 8 | Gate at full scale, all 8 MCP tools, `/heal` with heal waves and the fixer subagent | adversarial patches all refused: `overflow: hidden` or `auto` on a component, `transform: scale`, `word-break: break-all`, an asymmetric shorthand, `display: none` on a label, a padding zeroed in an `@media` rule, a patch that worsens one tile while fixing two, an edit outside the file, an out-of-band Edit, a Bash write into `workspace/`; a fixture where a valid Button fix worsens an unhealed Orders tile is accepted; 10 soak runs from a fresh library on each locked reference converge or end in "needs you", with no tile ever going red after green | **Neon adversarial review of the gate**, plus an Opus adversarial pass (high-tier, since judges will try the same attacks) |
| 9 | Swap | reference A then B then A, two contrasting websites: patches kept, tokens only rewritten, baselines retaken, each accepted patch tagged with `sourceId` and `swapIndex`, fix count per swap recorded; B produces new measured failures (larger type, padding, radius, polarity) and A's fixes stay intact; the soak passes again | Sonnet reviewer |
| 10 | Ultra-fast on, polish, film | Ultra-fast seen serving fixer turns; springs tuned; a cut with the required beats, about 95 to 110 s until the video length cap is published | Justin reviews the cut |
| 11 | Submit | **Neon compliance review**: required materials, credits, AI disclosure including Prime and Neon, no secrets or private paths or personal scripts in repo or video, a fresh clone runs `npm run demo:extract` with no keys, usage proof only in the private channel and taken from the web Nexus Analytics dashboard, redacted; timestamped archive (tag plus zip) saved | Prime checks Neon's findings closed |
| S1 | Stretch 1: image route | a screenshot of each locked reference run through the image route and compared with the website route: color-role ΔE and polarity reported as measured numbers, not tuned to pass; a swap from an image source passes the soak; Beat 5 uses an image only if this piece shows the swap produces genuine, repeatable defects without depending on vision routing | Sonnet reviewer |

Stretch pieces slot in after piece 9 in section 5's order and never displace pieces 10 and 11. The heal loop under Nexus is the only piece with unknown behavior, so piece 3 runs it at the smallest size before anything is built around it. Pieces 5, 7 and 8 are the heavy ones (the component edge cases, the probes' false positives, and the live Nexus routing and Pro cap behavior), not plumbing, and the cut ladder in section 5 says what to drop first. The pieces that need few of Justin's decisions are the ones to run while he is also finishing the Game Jam.

## 7. Kickoff checks (unverified today, each with a fallback)

1. **Does `nexus claude` change only one Claude profile?** `nexus claude` writes Claude Code's `settings.json`, and in its own source `CLAUDE_CONFIG_DIR` is read only for credentials, not for the settings path. So `CLAUDE_CONFIG_DIR=... nexus claude` would write `~/.claude/settings.json` and reroute every non-buildathon session. Plan: a dedicated profile directory signed in by Justin in Terminal.app, started from an **empty** `settings.json` (copying a personal one would suppress the Nexus status line, which `nexus claude` installs only when none is defined), connected with `CLAUDE_CONFIG_DIR="$PROFILE_DIR" NEXUS_CLAUDE_KEY_HELPER=1 nexus claude on --settings-path "$PROFILE_DIR/settings.json" --data-dir "$PROFILE_DIR/nexus-data" --subagent auto --sonnet auto`. (Confirmed in `nexus claude help` v0.12.8 on Dec 14: `--data-dir` is also required on every `nexus claude` command, or Nexus keeps its settings backups in the shared default location.) `NEXUS_CLAUDE_KEY_HELPER=1` keeps the Fireworks key out of `settings.json` only while Claude Code is not signed in to claude.ai; on this profile, which is signed in, the key stays in the profile's `settings.json` (outside the repo). `=always` would move it but switches Claude Code to API-key auth and turns off claude.ai connectors, so it is not used. Hash `~/.claude/settings.json` before and after to prove it was untouched, and run `nexus claude status` from the profile and from plain `claude`. There is no manual-setup fallback: Nexus's manual setup cannot use a Claude subscription (Anthropic turns need an Anthropic key) and loses the status line. If `--settings-path` is missing or fails, the only subscription-preserving fallback is `nexus claude on` on the active profile during Dextractor work and `nexus claude off` before any other session. Needs Justin's yes on the profile and which account backs it (question 3).
2. **Do fixer subagents route through Nexus Auto?** With `--subagent auto --sonnet auto` (confirm a Pro pass allows `auto` in those tier slots), run 3 in-session `dextractor-fixer` subagents (`model: inherit`, tools limited to `get_defects` and `submit_patch`) on a trivial task and read which model served each turn. A clean profile does not carry the personal hooks from `~/.claude` (such as the guard that requires an explicit model); if one is copied in, it must not pin a model. Fallback: fixers take turns in the main session (Justin's answer); no headless processes.
3. **Can anything outside the session see the per-turn model?** Read the session `.jsonl` and the subagent transcripts under the profile's `projects/` folder for model names and token counts under Nexus; this is the source `nexus claude usage` and the status line read. Fallback: no per-patch model labels; the video shows the Nexus status line and `nexus claude usage`.
4. **Image tool results (stretch 1 only).** Before the image route is built: do image results from `get_source_signals` reach a vision-capable model under Auto? Nexus's docs say a pasted image fails on a text-only model, and Pro cannot pick a vision model by hand. Fallback: the image route runs model-free (palette, roles, polarity) and type, radius and spacing take defaults marked `default`. The core has no image tool results, so no core piece depends on this.
5. **What is the Pro pass usage cap, and does Ultra-fast cover `nexus claude` traffic?** Ask in Discord (section 10). Also confirm `CLAUDE_CODE_AUTO_MODE_SERVER=0` stops the classifier side-calls. Fallback for the cap: small fixer packets, soak runs spread out, filming after a window reset. For Ultra-fast: the demo runs at standard speed and says so; footage is never sped up without a label.
6. **What does dembrandt return for components?** (Answered Dec 14 on v0.47.0: as below, with the box geometry on buttons and inputs only; the library entry is `dembrandt/extractors` → `extractBranding(url, spinner, browser, options)`.) Per its types and v0.40.0 release it extracts buttons, inputs, links and badges (with box height, min-height and line-height for single-line buttons and inputs), and not table, card, select, checkbox, switch, tabs or empty state. Confirm at install which fields come back. Fallback: a small Playwright read of computed styles on a few selectors per component kind, written during the week.
7. **Names and flags written from memory, READMEs or the review:** the Base UI package name (`@base-ui/react`, confirmed), `--settings-path`, `--data-dir` (added Dec 14), `--subagent`, `--sonnet`, `NEXUS_CLAUDE_KEY_HELPER`, `CLAUDE_CODE_AUTO_MODE_SERVER`, `nexus claude usage --session <jsonl> --plain`, dembrandt's library entry point, and the licenses in section 4. Confirm each at install and correct this plan and the README.
8. **Claude account with room.** Check the usage of each Claude account and put the buildathon profile on the account with the most weekly room. Claude turns under Nexus bill that subscription.
9. **Usage proof and login.** The private usage proof comes from the web Nexus Analytics dashboard (`nexus.fireworks.ai`), logged in with the registered email. The local `nexus claude usage` reads `$HOME/.claude/projects` by default, so it needs `--session` pointing at the profile's transcript for video numbers. Re-run `nexus login` on Friday or Saturday so the 7-day key cannot expire before the deadline.

## 8. Demo storyboard (about 105 s)

The site's required order: (1) the problem, (2) a walkthrough that includes how Nexus was used with the coding agent and model option, (3) a working demo with a real input, (4) the line "My favorite feature about Fireworks Nexus is…" with an example from the build. Video length and presenter rules are still pending (question 6), so the cut is about 105 s until the cap is published. Every number below is measured, from the runs archived in `docs/runs/2026-12-15/` (pass-1 grids, the heal round end, the swap results, the soak logs, the gate suite); re-measure if the sources change. The heal take is real time with at most one visible cut (skipped seconds shown on screen); nothing is sped up.

1. **0-10 s, the problem.** A reference site (one of Justin's) and the library extracted from it side by side at 1280 px; they match, and the token inspector shows values measured on that site. "Extracted design systems copy one screen at one width in one language. Here is this one under real conditions." Cut to the grid: **15** of 85 tiles red (reference A, justinperea.com, pass 1; archived `pass1-justinperea.json`).
2. **10-22 s, the walkthrough: what it is and how Nexus built it.** A single architecture frame: extractors, normalizer, library, grid, gate, MCP tools. One line on how the repo was written in Claude Code under Nexus Auto, and one on how the heal loop is driven from the same session, with the Nexus status line (live tok/s and model mix) kept visible beside the work for the rest of the video. State the generator's policy plainly: pass 1 copies measured styles and standard defaults, nothing planted.
3. **22-40 s, extraction with a real input, and what broke.** In Claude Code, Justin asks for a system from reference A. `extract_source` and `build_system` run live: tokens appear with provenance chips (measured, derived, default), `design.md lint` passes at 0 errors, the showcase fills with ten components, then the two screens. Tap a red tile: "Button md at 200%: the label spills out of a fixed **25 px** height, measured on reference A." Tap another: "Badge danger in dark mode: label on the measured badge fill at **1.43:1, needs 4.5:1**" (the measured badge fill carried into dark; the base semantic pairs already pass).
4. **40-70 s, heal.** `/heal`. Fixers start for the dirty files of wave 1, then wave 2 and 3. Tiles spring from red to green in the compact status matrix while the large preview pane follows the active tile, so a clipped label visibly wraps when a patch lands. The counter shows accepted and refused patches, and refusals are visible in the gate log as they land: a TextField fix that grew every Rest instance **18 px** (`FIDELITY_PIXELS`), and Checkbox force-state pairings (`UNPAIRED_FORCE_STATE`) — the file is restored byte for byte. The status line and per-patch labels show which model served each turn: every fixer turn went to **DeepSeek V4.1 Flash on Ultra-fast** (from `nexus claude usage`; the filmed take: **70 fixer turns, all open models**). Ends at **85 of 85 green in 56 s** (7 accepted, 8 refused, none needs-you; archived `film-heal-A-grid.json`, `film-heal-A-round-end.json`, `film-heal-A-model-mix.json`).
5. **70-92 s, swap.** Swap to reference B, a second website with a contrasting look (lighter, larger type, more space). Tokens rewrite with no model call (**13.8 s**, dominated by re-opening the pages and re-scoring the grid; the token write itself is a file copy); the library takes B's look. **B on a fresh pass-1 library is 14 red** (archived `pass1-goodmachines.json`); **with A's fixes carried over, B is 0 red and needs 0 new fixes**, and switching back to A, **A's fixes are intact** (archived `film-swap-A-to-B.json`, `film-swap-B-to-A.json`). On screen: "Carried over from reference A: 7 fixes. Added for reference B: 0." The video says so plainly: A's fixes target causes (fixed heights, physical padding, non-wrapping rows), not A's values, so B has nothing new to break. The soak adds what the references never exercised: on **gov.uk and wikipedia.org** tokens, Card text at 200% zoom spilled **3 px** with their larger type; **one fixer healed it** (`overflow-wrap: anywhere`, accepted, no regression), and both sites then ran 85 of 85 green across the soak.
6. **92-105 s, what you get, and Nexus.** The diff drawer: Button's accepted patch — **4 hunks, 8 changed lines**, each with its reason and the tiles it fixed (`Button@zoom200`, `Button@rtl`), beside the Before and After Rest preview (the desktop look stayed the same). The export folder: tokens.json, DESIGN.md, tokens.css, components, lint-policy.json (**34 files**). Then the required line, "My favorite feature about Fireworks Nexus is …", with an example from the real run (for example, how many fixer turns Auto sent to open models and which went to Claude, from the status line, `nexus claude usage` or the dashboard). Token counts and spend earn no judging points (rules §9), so the example is about what Nexus made possible in the build, not a cost figure.

**Captions or voice.** Justin's default is captions, not narration. The required closing line is stated as a spoken line on the submission page, and presenter and caption rules are still pending. Check them when Fireworks publishes them; if spoken audio is expected or allowed, record Justin's real voice for at least the closing line, or a short voiceover paired with captions.

**Questions a skeptical judge will ask, and where the video answers them:**
- *Why Nexus and Ultra-fast?* Beats 2 and 4: the status line stays beside the work, and the heal loop is many small mechanical CSS patches that suit fast open models, with the hard multi-constraint fix free to route to Claude inside the same session.
- *Are the defects staged?* Beat 1 shows the match at 1280 px, Beat 2 and the README state the policy, and Beat 5 shows new defects appearing after every pass-1 defect is already healed, from B's own values.
- *Did the healer cheat?* The visible revert in Beat 4 and the Before and After Rest preview in Beat 6.
- *Did you tune it to your own sites?* The README reports the soak across four or more independent public sites with clean `robots.txt` files, while the video uses Justin's own sites to avoid third-party brand logos.
- *Can I run it?* The repo's judge path (section 3): `npm run demo:extract`, no accounts or keys.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| `nexus claude` reroutes other Claude sessions on this Mac | Dedicated profile, an empty `settings.json` and `--settings-path` (check 1), a before-and-after hash of `~/.claude/settings.json`, `nexus claude off` when the week ends; Prime checks every other profile after setup |
| Heal does not converge on camera | No-tile-worse gate scoped by wave, serial apply, 4-round cap, "needs you" as an allowed outcome, 10 soak runs per reference before filming, references locked in piece 4 |
| A valid fix is rejected by an unrelated unhealed tile, or by pixel noise | Leaf, composite, screen waves; green-tile lock; perceptual diff plus Rest token invariants; fixtures for both in piece 8 |
| Judges read the defects as staged | The generator's policy is in the README; fixtures stay inside slot limits; fidelity baseline; no planted faults anywhere; the swap shows new defects after A's are healed |
| Reward hacking by fixers | AST anti-cheat list, fidelity gate, gate in the engine, out-of-band restore and the PreToolUse hooks for Edit, Write and Bash; Neon and Opus try to break it in piece 8 |
| Ultra-fast not unlocked, or not on fixer traffic | Justin's challenge posts from Dec 15 (question 2); the demo works at standard speed and says so; no unlabeled speed-up |
| Pro usage cap pauses Fireworks turns, or classifier calls drain it | Ask the cap size; small packets; soak runs spread out; film after a reset; `CLAUDE_CODE_AUTO_MODE_SERVER=0` (check 5); Claude turns keep working through a pause, but the routing story then weakens |
| Fixer subagents pinned to Claude, or too many at once | `--subagent auto --sonnet auto` and `model: inherit` (check 2); sequential turns in the main session as the fallback |
| Fabricated telemetry (a model reporting its own tokens or model) | `submit_patch` carries none; the engine reads the transcripts, or the labels are dropped (check 3) |
| Judges read Nexus as a passive build wrapper ("uses Nexus well") | Beat 2 and 4 show the status line with the heal loop driven from the same session; the model-mix example in the closing line comes from the real run; no cost figures offered as the argument |
| Judges cannot run it | Judge path with no personal scripts, `.mcp.json`, `npm run demo:extract`, a fresh-clone check in piece 11 |
| Vision does not reach a capable model | Image route is stretch 1 with a model-free fallback; the core swap uses two websites (check 4) |
| Website extraction slow or blocked during filming | Locked references under about 6 s; a warm browser; a retake if a site's response changes |
| The library looks generic | Component tokens measured from the reference where dembrandt measures them; Opus design review in piece 5; Justin sees the showcase before piece 7 |
| Prior-work boundary questioned | New repo with first commit on Dec 14; concepts-only reuse; statement in section 4; Prime and Neon disclosed; this plan disclosed |
| Private data in the public repo or video | Dedicated profile, no transcripts committed, a secret scan before every push, Neon compliance review, usage proof only in the private channel, no personal scripts in the repo |
| Third-party brands in a public video | Justin's own sites on camera (closed, question 5); independent sites only in README soak numbers, labeled for demonstration |
| Game Jam collision | Piece 3 settles the unknown first; the cut ladder says what to drop; stretch starts only after piece 9; filming waits on piece 9 and on Ultra-fast |
| Nexus key expires near the deadline | `nexus login` again Friday or Saturday (check 9) |
| Claude subscription drain from fixer turns | Usage checks at milestones; stop at a clean point before the 5-hour cap |

## 10. Open questions

**For Justin** (only real choices). Closed items keep the answer.
1. **Is he registered and approved?** Every builder needs wave approval with the exact Nexus email before competing. If not, register now. **Open.**
2. **Public daily-challenge posts on X or LinkedIn from Dec 15?** **Closed: yes** (item 334). It is the only stated way to get Ultra-fast on his Nexus account.
3. **The Nexus settings change on a dedicated Claude profile.** **Closed: yes, a separate profile that he signs in to** (item 334). Which account backs it is chosen at kickoff by a usage check (check 8).
4. **Does design-agent stay private?** **Closed: private**, described without a link, as drafted.
5. **Which references go in the video?** **Closed: his own sites**, chosen as two contrasting ones in piece 4. Independent public sites appear only in README soak numbers.
6. **His voice or captions?** **Closed for now: captions, not narration.** Re-check against Fireworks' presenter rules when they publish (Fireworks question 6).
7. **The name.** **Closed: Dextractor** (item 334), with the name note in section 1.
8. **May `/heal` start headless `claude -p` fixers if in-session subagents are pinned?** **Closed: no.** Fixers take turns in one session; nothing but his interactive session runs Claude.
9. **Which tagline?** Options in section 1 (recommended: "Stress-test a design system until it breaks, then heal it."). **Open.**

**For Fireworks** (Discord, before Dec 14 where possible):
1. What is the Pro pass's usage cap and its window, and what happens at the cap during the week?
2. Does Ultra-fast, once enabled, apply to every eligible open-model turn from `nexus claude`, including subagent turns on the same login? How long does it stay on?
3. Does a Pro pass allow `auto` in the `--sonnet` and `--subagent` tier slots? **Answered Dec 14 by observation: yes.**
4. Do Claude Code's session and subagent transcripts show the routed model per turn under Nexus? **Answered Dec 14 by observation: yes (`message.model`, `usage.speed`).**
5. Does `--settings-path` keep `nexus claude on` from changing any other profile? **Answered Dec 14 by observation: yes, together with `--data-dir`; the shared settings hash did not change.**
6. What are the video length and presenter rules (spoken, captioned, or both), and is a plan written before Dec 14 acceptable as disclosed prior work?
7. Does "How well the project uses Nexus" weigh runtime use beyond build use?
8. (Stretch only) Under Nexus Auto, do image inputs (MCP tool results with images) go to a vision-capable model?
