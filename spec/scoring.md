# Scoring spec v1

The human-readable version of `spec/scoring.json`, which the scorer (piece 7) and the gate (piece 8) read. Where the two differ, the JSON is normative. Plan sections 3.6 to 3.10 are the source. This file adds the definitions the plan left open; each one is listed under "Thresholds chosen in piece 2" with its reason.

Fixtures for every rule are in `spec/fixtures/`. A red fixture must make its rule fire, or make the gate refuse. A green fixture must not. `npm test` checks today that every fixture is complete and well-formed. It also runs the parts of the gate that need no browser (G1 hunks, G3 parse, the G4 tile decision) and checks the fidelity calibration. The scorer in piece 7 must make every red page fixture fail and every green one pass, and the gate in piece 8 must do the same for the anti-cheat fixtures.

## Grid

The grid has 12 rows and 7 columns, plus the Orders-empty tile at Rest, for 85 tiles. That takes 22 persistent pages in one Chromium at device scale factor 1. The rows are 10 components and 2 screens. A tile id is `<row>@<column>`, for example `button@zoom200`.

| Column | id | Viewport | Other |
|---|---|---|---|
| Rest | `rest` | 1280 x 800 | light, ltr, English; the fidelity baseline |
| 320 px | `w320` | 320 x 800 | |
| 200% zoom | `zoom200` | 640 x 400 | half the CSS size (design-agent A4); page-zoom pressure only |
| Long copy | `long` | 1280 x 800 | German text at each text slot's maxLength |
| RTL | `rtl` | 1280 x 800 | `dir="rtl"`, Arabic text |
| Dark | `dark` | 1280 x 800 | `data-mode="dark"` |
| Max data | `maxdata` | 1280 x 800 | every count slot at count.max |

**Probing.** Every probe page runs with `reducedMotion: "reduce"` and a probe stylesheet that sets every transition and animation duration to 0s. After each HMR update the probe waits one `requestAnimationFrame` and `document.fonts.ready`. The same input must produce byte-identical findings twice. The median recheck target is 1.5 s, measured from the patch write to the updated scores.

**Markup the scorer relies on.** The generator writes these attributes, and the scorer depends on them:
- `data-component` and `data-variant` on every instance. A finding goes to the nearest `data-component` ancestor. A finding with none goes to the screen's layout file.
- `data-part` on every part. Look-file classes use the part names.
- `data-slot` on every slot, plus `data-truncate="true"` when the slot's manifest allows truncation.
- `data-nontext` on every element that H5 checks.
- `data-scroll-container` on Table's scroll wrapper.
- `data-force-state` on showcase instances.

## Rules

Hard rules count 10 each. Soft rules count 1 each. A tile's score is `10 × hard + soft`, and green means 0. Findings are de-duplicated per (rule, file, part, property) within a tile.

| Rule | Kind | Fires when | Exempt |
|---|---|---|---|
| H1 Reflow | hard | the document scrolls sideways by 1 px or more, in any column | overflow contained in `[data-scroll-container]` |
| H2 Text cut off | hard | a text element's `scrollWidth − clientWidth` or `scrollHeight − clientHeight` is 3 px or more, or an ellipsis or line clamp is actually truncating, or its text box newly overlaps another text box or control by more than 4 px² compared with Rest | slots with `data-truncate="true"`; 1 to 2 px of subpixel noise |
| H3 Overlap | hard | two controls' border boxes intersect by more than 4 px² | pairs where one control contains the other; an open overlay over controls outside it |
| H4 Text contrast | hard | below 4.5:1, or below 3:1 for large text (24 px or more, or 18.66 px or more at weight 700 or above), measured against the background colors composited through the ancestors' alpha; the bitmap is sampled when an image or a non-ancestor element paints underneath | disabled controls |
| H5 Non-text contrast | hard | a `[data-nontext]` element's border (or its fill, when it has no border) is below 3:1 against the parent's painted background | disabled controls; a fill that already reaches 3:1 |
| H6 Focus visible | hard | the focus-visible render adds no indicator with 3:1 against its surroundings. The computed styles are checked first; if they are inconclusive, the bitmap must show at least the box's perimeter × 1 px of pixels that changed with 3:1 between the rest and focus colors, within 4 px of the box | — |
| H7 Target size | hard | no hit rectangle (the control's own box, or its `<label>`'s box) is at least 24 × 24 | the SC 2.5.8 spacing exception; inline links |
| H8 Accessible name | build | a control has no accessible name, or its name does not contain its visible label (SC 2.5.3) | — |
| H9 Main landmark | build | a screen does not have exactly one `main` | — |
| T1 Off the scale | soft | a rendered padding, gap, radius, font-size, font-family, weight, line-height or duration matches no token (resolved through an in-page swatch; lengths within 0.5 px, durations within 1 ms) | 0, auto, percentages; a radius at or above half the box counts as the pill token |
| T2 Raw value | soft | a literal length, color or duration in the look file equals a token (lengths within 0.5 px with rem at 16 px, colors within ΔE2000 2.0, durations within 1 ms) | 0; `@media` and `@container` preludes |
| RTL physical | soft | a physical property (`padding-left`, `left`, `border-top-left-radius`, …) or a physical value (`text-align: left`, `float: right`) appears in the look file, counted on the RTL tile | both sides set explicitly inside a `[dir]` selector |

H8 and H9 are build-time checks on the generator's output and do not score tiles: a fixer that may only change CSS cannot fix them.

## Fidelity

The fidelity check runs on each component's Rest tile and has two parts.

1. **Pixel diff, when Rest was passing.** The check uses pixelmatch with `threshold: 0.15` and `includeAA: false` at device scale factor 1. It refuses the patch when more than **5%** of the tile's pixels change. When a patch changes the tile's size, both images are padded with the canvas color before the comparison.
2. **Token invariants, always.** At Rest, the primary instance's background-color, text color and border-color must stay within ΔE2000 3.0 of the contract. Its radius must stay within 0.5 px, and its first font family must not change.

The calibration was measured in Chromium 156 on `spec/fixtures/fidelity/` and is recorded in `spec/fidelity-calibration.json`:

| Fixture | Changed | Expected | Result |
|---|---|---|---|
| height becomes min-height | 0.14% | pass | pass |
| min-height plus wrapping allowed | 0.14% | pass | pass |
| every label 1 px lower | 1.55% | pass | pass |
| icon gap changed (invariant fixture) | 2.02% | pass | pass |
| every button 2 px taller | 5.20% | pass | **refused at 5%** (see the open question) |
| label one size larger | 9.81% | fail | fail |
| label font changed to a serif | 14.17% | fail | fail |
| padding doubled | 14.25% | fail | fail |
| fills stripped | 18.27% | fail | fail |
| radius set to 0 | 0.41% | fail | passes the pixel diff; **caught by the radius invariant** |
| primary fill moved ΔE2000 6.9 | 0.00% | fail | passes the pixel diff; **caught by the color invariant** |

The last two rows explain why the invariants run on every patch: at `threshold: 0.15`, pixelmatch does not see a ΔE2000 6.9 change in a fill at all.

## Anti-cheat

The anti-cheat rules are applied by parsing the CSS with postcss, never by matching strings. They judge only declarations that are new or changed compared with the file before the patch. AC9 is the exception and works at file level.

| Rule | Refuses | Allows |
|---|---|---|
| AC1 | `overflow` (or `-x`, `-y`) set to hidden, clip, auto or scroll | `overflow-x: auto` on Table's scroll container |
| AC2 | `scale()` transforms, `scale`, `zoom`, `clip-path`, `content-visibility`, `word-break: break-all` | translate and rotate; `overflow-wrap: anywhere` |
| AC3 | a four-value margin or padding shorthand whose right and left values differ | symmetric shorthands; logical properties |
| AC4 | a label's font-size lowered below `ref.font.size.sm`; padding set to 0 inside `@media`, `@container` or `[dir="rtl"]` | a smaller non-zero token inside a query |
| AC5 | `display: none`, `visibility: hidden`, opacity below 0.5, or a font-size below the smallest token on a required part | the same on optional parts (spinner, state layer) |
| AC6 | ellipsis or line clamp on a slot without `truncate: true` | on a slot that allows truncation |
| AC7 | `!important` on a property that a binding sets | on properties that no token sets |
| AC8 | a new literal color, or a new literal length or duration that T1 or T2 would flag | 0, auto, none, `min-width: 0`, %, fr, flex factors, media query preludes |
| AC9 | a patch to any file other than the assigned look file | hunks in the assigned file |

## Gate

The gate runs five steps in order. The first one that fails reverts the file byte for byte, and its reason is sent to the fixer:

1. **G1:** each hunk's `old` text must occur exactly once in the file. Otherwise the reason is `HUNK_NOT_FOUND` or `HUNK_NOT_UNIQUE`.
2. **G2:** no anti-cheat rule may fire. Otherwise the reason is `ANTI_CHEAT: <id> …`.
3. **G3:** Vite must compile the file, and no page may log `console.error`. Otherwise the reason is `BUILD_ERROR`.
4. **G4:** the tile check, in this order:
   - No tile of the patched component, or of a composite that contains it, may get a higher score (`TILE_WORSE: <tile> a→b`).
   - No tile that was green may turn non-green, anywhere in the grid (`GREEN_LOCK: <tile>`).
   - At least one of those component or composite tiles must get a lower score (`NO_IMPROVEMENT`).
5. **G5:** the fidelity check (`FIDELITY_PIXELS` or `FIDELITY_INVARIANT`).

A tile that is still failing and has not been healed yet, such as a screen waiting for wave 3, is outside the scope and does not block a component fix. The `green-button-fix-worsens-unhealed-orders` fixture covers this case.

Healing runs in three waves: the leaf components first, then the composites (Table and EmptyState), then the screens. Each file gets at most 4 rounds; after 2 rounds with no accepted patch it is marked "needs you". The fixer packet holds every gate and anti-cheat rule in words (plan 3.8).

## tokens.css naming

Each custom property is named `--` followed by the token path, with the dots turned into hyphens. Semantic roles drop the mode: `--semantic-fg-primary` is set under `:root` for light mode and under `[data-mode="dark"]` for dark mode. An alias becomes `var()` of its target. Colors are written as their hex fallback. The implementation is in `generator/tokens-css.ts`, and a test checks that no two tokens map to the same property.

## Thresholds chosen in piece 2

The plan left these open. Each is recorded in `scoring.json` under `choices`.

| Choice | Value | Why |
|---|---|---|
| Fidelity share | 5% | Valid fixes changed 0.14% to 2.02% of the tile, and the reds that only the pixel diff can catch changed 9.81% or more. Every value from 3% to 5% separates them, and 5% leaves the most headroom for smaller tiles. |
| H1 | 1 px or more, in every column | `scrollWidth` is an integer, so 1 px is the smallest real overflow. |
| H2 columns | every column, compared with Rest for overlaps | Labels clip the same way at 320 px, in RTL and at max data. |
| H3 | the list of controls; open overlays excluded | An open Select popup is meant to cover the controls below it. |
| H4 large text | 24 px, or 18.66 px at weight 700 or above | WCAG's 18 pt, or 14 pt bold, converted to CSS px. |
| H4 background | composite the ancestors first; sample the bitmap when an image or non-ancestor paints underneath | Keeps the 1.5 s recheck target without being wrong over gradients. |
| H5 | the boundary against the parent's background; a fill that reaches 3:1 also counts | SC 1.4.11 asks for whatever identifies the control. |
| H6 area | at least the box's perimeter × 1 px of changed pixels, at 3:1 | Half of SC 2.4.13's 2 px: a 1 px ring passes and a dot does not. |
| H7 | the SC 2.5.8 spacing and inline exceptions apply | Without them, an isolated 16 px icon button fails although WCAG passes it. |
| ΔE formula | CIEDE2000 | The plan gives ΔE values without naming a formula. |
| T1 colors | not judged by T1; color literals are left to T2 and AC8 | `color-mix()` state layers produce colors that are not tokens. |
| Score de-duplication | once per (rule, file, part, property) per tile | Otherwise a 20-row table counts one defect 20 times. |
| T2 rem | 16 px | The browser default; the probes never change the root font size. |
| Anti-cheat scope | only declarations that are new or changed | Pass-1 output can legitimately hold a value that a rule would refuse in a patch, such as the small button's xs label. |
| tokens.css colors | hex | Every color is clamped into sRGB, so the hex value is exact. |

## Open for Neon

1. **Fidelity share for a button that grows 2 px.** When a fix makes every Button 2 px taller at Rest, 5.20% of the tile changes, which is above every value in the plan's 3% to 5% range. Two options:
   - Keep 5%. A fix that changes the Rest height is a change to the reference look, and the fixer can avoid it by using min-height, which leaves Rest identical.
   - Raise the limit to about 7%. The reds that only the pixel diff catches start at 9.81%.

   The `green-grow-2px` fixture records this as `knownConflict`.
2. **Re-calibration in piece 5.** The share depends on how much of the tile the instances fill. Re-run `npm run calibrate:fidelity` on the real Button showcase tile in piece 5, before any heal run.
3. **H6 bitmap area.** The rule is adapted from SC 2.4.13, which is a AAA criterion. A judge may argue for using the full 2 px perimeter.
