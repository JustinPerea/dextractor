# The image route: details, fixtures, commands and recorded runs

Moved here from README and JUDGE.md (December 16, 2026) so those stay short. The short version of the image route is the "Reading an image" section in README and JUDGE.md; this page is everything behind it.

## What it does

`npm run demo:image` takes a picture through the same path a website goes: extract the image into tokens, generate the ten-component library and two screens, score the 97-tile grid. On the bundled owned mockup (`spec/fixtures/design-mockup/mockup.png`, drawn by `make-mockup.mjs`, MIT) it reads 137 tokens (29 measured: corner radii 8/12/16 px, gaps 28/40/100 px, one soft shadow, button and pill geometry), generates ten components and two screens, and scores 97 tiles: 78 green, 19 red, deterministic, about 45 s, no keys, tree restored.

**Pixels into tokens** (`generator/image.ts`): OKLab colour clusters weighted by area; connected regions of a quantized colour with border-coverage filtering (cards with children inside are kept, photograph texture abstains); corner radii, gaps between regions, soft shadows; text-line bands; soft glows around regions (a ring that differs from the nearby background on three sides and fades with distance); a gradient or blurred background measured by its stops (top/bottom/left/right modal colours, gradient and blur flags) instead of one modal colour; translucent cards (a fill close to a gradient or blurred background) flagged; glass cards whose fill is a blend or blurred photo found by their edge (long straight steps on four sides of a rounded rectangle, highlight border or brightness step, radius from where the straight runs end; abstains when the edge is not clear). Type from pixels: measured text bands become an inferred type scale — ink height to font size at a 0.72 cap-height ratio, median stroke thickness to regular (400) or bold (700) where it separates and abstain between, line spacing measured top-to-top — marked `inferred` (method `pixel-band`), never `measured`; a skeleton mockup's solid bars abstain. Type family and component names abstain unless a Fireworks vision pass names them (`--vision-model auto`, checked against the pixels and marked inferred).

**Fixtures and licenses** (each third-party folder has a `SOURCE.md`):

- `spec/fixtures/design-mockup/` — owned mockup drawn by this repository (`make-mockup.mjs`, MIT).
- `spec/fixtures/dark-designs/owned-glass/` — owned dark glass mockup drawn by this repository (`make-glass.mjs`, MIT): dark gradient background, translucent glass card with a highlight border, inset panel, green pill and green button with a soft glow. Three third-party dark screenshots (VisionOS app and App Store, Uniswap) were removed on December 16, 2026: their Wikimedia Commons pages mark them CC0 as "own work", but the designs belong to Apple and Uniswap, which did not license them.
- `spec/fixtures/real-designs/` — three CC0 1.0 designs: Wikidata UI mockup (Denny Vrandecic), an app-design photo (prduman) and a Business Card photo (Dennis S. Hurd). The letterboxed UI screenshot measures 18 regions and 10 text bands; the two photographs abstain on geometry.
- Justin's sleep-app reference image is not licensed for redistribution: it stays local under the gitignored `extractions/` folder, is never committed, and its results are not published.

**Commands**:

```sh
npm run demo:image -- [<image> <slug>] [--label Name] [--record dir]   # the owned mockup by default: extract:image -> generate:library -> run-grid, plus fidelity view, design sheet and closeness score
npm run extract:image -- <image> <slug> [--scale n] [--vision file.json] [--vision-model auto]   # tokens.json, tokens.css, DESIGN.md, crops/, report.html, design-sheet.html
npm run loop:closeness -- <image> <slug> [--record dir] [--rounds 3] [--budget-tokens 60000] [--model auto]   # Fireworks model through Nexus proposes token changes; gate accepts only what raises the rebuild closeness inside the pixel tolerances
npm run sensitivity:closeness -- <image> <slug> [--out file.json]   # re-scores with deliberately wrong tokens and a blank page
npm run generate:library -- <slug>   # rebuild app/src/generated from extractions/<slug>/tokens.json
npm run grid   # score the 97 tiles (with npm run dev running)
```

**Outputs per extraction** (`extractions/<slug>/`, gitignored): `tokens.json`, `tokens.css`, `DESIGN.md`, `meta.json`, `crops/`, `report.html`, `design-sheet.html` (palette, type scale, radii, spacing, shadows and glows, components on one page, each value marked measured or inferred with crop links); `demo:image` adds `fidelity.html` and `fidelity/` (the generated library's ten components at rest beside the measured crops they came from: Button, Badge, Card, or the source image) and `closeness/` (source, rebuild, heatmap, Settings screen).

## Closeness score

`npm run demo:image` renders the source's own layout rebuilt from `tokens.json` (the measured regions placed at their measured positions and sizes, text bars sized from the type-scale token and positioned from the spacing tokens, fills, radii and shadows from tokens) at the source's size, and compares it with the source. Overall = 0.7 × image similarity + 0.3 × token agreement:

- image similarity: a 32×32 grid weighted towards the component regions (1× background, up to 4× inside regions) — colour `1 − ΔE2000/50`, luma correlation (a blank image scores 0), edge-map overlap;
- token agreement: measured palette vs nearest token colour (`1 − ΔE/12`), measured radii vs nearest radius token, type scale vs measured bands (or band heights via the font-size token ratio), spacing vs measured gaps (via the spacing token ratio).

The old generated-Settings-screen score is kept as a second number, per-token differences (colour ΔE, radius, spacing, type size) are listed, and a difference heatmap (ΔE2000 per 4 px block, dark-to-hot) is shown with the source and the rebuild side by side in the design sheet and report.

**What it measures, and what it cannot.** Given the layout measured from the source (each region's position and size, each text band's box), how well `tokens.json` reproduces the look: colours, corner radii, type scale, spacing and shadows, rendered at the source's size and compared with the source, plus agreement with the source's own measurements. It cannot tell whether the layout was inferred well — the layout is copied from the source's measurements — and it is not a judgement of content, text legibility or originality; a small detail can be wrong without moving the number much. The Settings-screen number compares unlike layouts, so it tracks palette and type far more than layout.

Recorded: owned mockup rebuild 0.978 / settings 0.64 (`2026-12-16/image-fidelity/`); owned dark glass rebuild 0.850 / settings 0.596 (`2026-12-16/image-dark-designs/owned-glass/`).

## Sensitivity check

`npm run sensitivity:closeness` re-scores the rebuild with deliberately wrong tokens — palette shifted (hue +120°, chroma floor 0.08, lightness +0.12), radii zeroed, type scale off by two steps (`xs 16, sm 18, md 20, lg 24, xl 30, 2xl 36`), spacing doubled — and with a blank page.

| Case | Owned mockup before | Owned mockup after | Owned dark glass before | Owned dark glass after |
| --- | --- | --- | --- | --- |
| Baseline | 0.994 | 0.978 | 0.923 | 0.850 |
| Palette shifted | 0.984 (−0.010) | 0.784 (−0.194) | 0.913 (−0.010) | 0.781 (−0.069) |
| Radii zeroed | 0.994 (0.000) | 0.898 (−0.080) | 0.923 (0.000) | 0.775 (−0.075) |
| Type scale off by two steps | 0.994 (0.000) | 0.844 (−0.134) | 0.923 (0.000) | 0.740 (−0.110) |
| Spacing doubled | 0.994 (0.000) | 0.688 (−0.290) | 0.923 (0.000) | 0.602 (−0.248) |
| Blank page | 0.729 (−0.265) | 0.505 (−0.473) | 0.370 (−0.553) | 0.276 (−0.574) |

"Before" is the round 58 scoring (32×32 grid, colour `1 − ΔE/100` and luma correlation, no region weighting or edges, no token agreement, rebuild not using type or spacing tokens): wrong colours barely moved it and radii, type and spacing did not move it at all. "After" is the round 59 scoring and token-driven rebuild above, changed until wrong tokens clearly lose. Records: `2026-12-16/closeness-sensitivity/mockup.json`, `glass.json` (with before/after and the rebuild and heatmap of every case).

## Closeness loop

`npm run loop:closeness -- <image> <slug>` (your own Fireworks key or the Nexus profile route) sends the worst tokens and regions (with their crops) to a Fireworks model through Nexus (router alias `auto`), and applies a proposed token change only if `tokens.json` stays valid, every measured/inferred value stays within its pixel tolerance (colour ΔE ≤ 2, dimensions ±1 px, weights ±100, ratios ±0.05, aliases unchanged; derived/default tokens free), and the re-rendered rebuild closeness goes up; otherwise it is refused with the reason, the way the gate refuses a patch. A reply with no JSON is retried once asking for JSON only (token cap 16,384) and, if it still has no JSON, recorded as a refusal naming the served model. It stops on no improvement, after 3 rounds or on a 60,000-token budget.

- Owned mockup (`2026-12-16/closeness-loop/mockup/`): rebuild 0.978 → 0.978, settings 0.64 → 0.64; 3 proposed, 0 accepted, 3 refused; 9,685 tokens, 1 round; stop no improvement.
- Owned dark glass (`2026-12-16/closeness-loop/glass/`): rebuild 0.850 → 0.921, settings 0.596 → 0.635; 4 accepted (`semantic.dark.bg.surface #0e1615 → #2e4645`, `semantic.dark.bg.canvas #040b0a → #14202d`, `semantic.dark.bg.subtle #192121 → #303943`, `semantic.dark.border.default #5a6464 → #1e353c`), 8 refused over 3 rounds; 36,527 tokens; stop no improvement.
- Locally on Justin's sleep-app image (gitignored, not published): rebuild 0.587 → 0.684, settings 0.277 → 0.367; 4 accepted (`ref.radius.lg 12 → 55 px`, `semantic.dark.bg.canvas`, `semantic.dark.bg.surface`, `semantic.dark.fg.muted`), 4 refused over 2 rounds; 24,847 tokens.

## Healing the image's library

`heal:live` heals a picture's generated library the same way it heals a website's: `npm run extract:image -- spec/fixtures/design-mockup/mockup.png image-mockup`, `npm run generate:library -- image-mockup`, then `npm run heal:live -- --transport messages --model auto --rounds 4 --budget-tokens 150000 --fixpack-dir <dir>` with a Fireworks key. The recorded run (2026-12-16) went 19 red to 2 red on 97 tiles: 7 accepted, 5 refused, 12 calls, 67,009 tokens. The Switch row stayed red: every Switch patch was refused for an unpaired forced-disabled selector, so its motion tile and the Settings motion tile still fail M2. `npm run replay:image` replays the recorded replies through the gate with no key (`scripts/replay-nexus.ts --image`).

When Fireworks answers HTTP 402 (out of credits, or the Nexus plan's usage cap), `heal:live`, `loop:closeness` and `extract:image --vision-model` stop at the first refusal without retrying, print "Fireworks refused (HTTP 402)" with what the server said and when the cap resets, restore the tree and exit 3; `heal:live` writes no log if no model replied. A re-run of this heal with the later prompt was stopped that way on 2026-12-16 (the plan's monthly cap, resetting December 23), so the recorded run above is the one shipped.

## Recorded runs

- `2026-12-16/image-grid/` — `demo:image` pixels → tokens → library → grid (owned mockup).
- `2026-12-16/image-fidelity/` — `demo:image` with fidelity view, design sheet, closeness score and heatmap (owned mockup; rebuild 0.978 / settings 0.64).
- `2026-12-16/image-dark-designs/owned-glass/` — `demo:image` on the owned dark glass mockup (rebuild 0.850 / settings 0.596; 97 tiles, 64 green, 33 red).
- `2026-12-16/image-real-designs/` — `demo:image` on the three CC0 real-world designs, plus a live keyed vision pass on the Wikidata UI mockup.
- `2026-12-16/image-vision/`, `image-mockup/`, `image-vision-grid/` — the vision pass on the owned mockup (round 51 and a live keyed `demo:image` run).
- `2026-12-16/closeness-sensitivity/` — the sensitivity check (mockup and glass, before and after the scoring change).
- `2026-12-16/closeness-loop/` — the closeness loop (mockup and glass, before and after).
