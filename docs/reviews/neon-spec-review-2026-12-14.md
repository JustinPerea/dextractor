# Dextractor Contract & Scoring Spec Review (Neon)

Reviewed `docs/plan.md` (§3.6–3.10), `spec/` (`scoring.json`, `scoring.md`, `tokens.schema.json`, `manifest.schema.json`, `fixture.schema.json`, `fidelity-calibration.json`, `examples/`, and all fixtures under `spec/fixtures/`), `generator/contract/{tokens,manifest}.ts`, `generator/design-md.ts`, `generator/tokens-css.ts`, `scripts/calibrate-fidelity.ts`, `scripts/build-tokens-example.ts`, and `engine/src/gate/decide.ts`.

Summary: **9 blockers**, **13 major**, **5 minor** findings, plus a recommendation on the **5% fidelity limit open conflict** and a list of items verified correct.

---

## Part 1: WCAG 2.2 Threshold & Rule Findings

### 1. H4 bitmap fallback false-fails on glyph antialiasing (SC 1.4.3)
- **Severity:** blocker
- **Location:** `spec/scoring.json:190`, `spec/scoring.md:40`
- **WCAG 2.2 SC:** SC 1.4.3 Contrast (Minimum) (Level AA)
- **What is wrong:** When a gradient, `background-image`, or non-ancestor element paints under text, H4 falls back to sampling `"the lowest ratio between the text color and the pixels in the text box that differ from the text color"`. Every rendered glyph is surrounded by antialiased fringe pixels that blend the text color with the background; those fringe pixels differ from the text color and have ~1.05:1 contrast against it. Worse, every `hover` and `pressed` Button uses a non-ancestor `position: absolute` sibling `<span class="stateLayer">` (`spec/fixtures/fidelity/button-strip.html:18-19`), so every hover/pressed Button hits this fallback and will deterministically false-fail at ~1.1:1 even when true contrast is 5.2:1.
- **Fix:** In the bitmap fallback, sample the background *without* the text rendered (temporarily set `color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important` on the target element for the screenshot, then restore), and compute the minimum contrast between the text's composited foreground color and the pixels inside the text's `Range.getClientRects()` boxes.

### 2. H2 fails to detect fixed-height clipping on inline slots and flex items (SC 1.4.4, SC 1.4.10)
- **Severity:** blocker
- **Location:** `spec/scoring.json:161`, `spec/scoring.md:38`, `spec/fixtures/rules/H2/red-fixed-height-wraps/page.html:8,13`
- **WCAG 2.2 SC:** SC 1.4.4 Resize Text (Level AA), SC 1.4.10 Reflow (Level AA)
- **What is wrong:** H2 measures `scrollWidth - clientWidth` and `scrollHeight - clientHeight` only `"For every element with its own text inside a data-component (and every data-slot element)"`.
  1. By CSSOM View, non-replaced `display: inline` elements always have `scrollWidth === clientWidth === scrollHeight === clientHeight === 0`. In H2's own red fixture `spec/fixtures/rules/H2/red-fixed-height-wraps/page.html:13`, `<span data-part="label" data-slot="label">` is `display: inline`, while `<button class="btn">` (`height: 36px`) has neither a direct text node nor `data-slot` — so H2 measures `0 - 0 = 0` and fails to fire.
  2. On a `display: inline-flex` Button (`spec/fixtures/fidelity/button-look.css:4,7`), `.label` is a flex item whose own box grows to 40 px (`scrollHeight === clientHeight === 40`), while its fixed-height ancestor `.root` (`height: 36px`, no direct text, no `data-slot`) is the overflowing/clipping box.
  3. Clause `(b)` specifies `(scrollWidth > clientWidth with ellipsis set)` and omits vertical truncation (`scrollHeight > clientHeight`) for `-webkit-line-clamp` / `line-clamp`, where `scrollWidth === clientWidth`.
  4. Clause `(c)` only flags text-box intersections `"where it did not at Rest"`, so text overlapping another text box or control at Rest (and across stress columns) is never flagged by H2 (and H3 only checks control-on-control pairs).
- **Fix:** For every text node inside `[data-component]`: (a) compare the text `Range`'s bounding rect against the padding box of every ancestor up to `[data-component]` (flag if the text rect protrudes beyond an ancestor's box by `>= 3 px`, or if any ancestor inside `[data-component]` with non-`visible` overflow or fixed `height`/`max-height` has `scrollWidth - clientWidth >= 3` or `scrollHeight - clientHeight >= 3`); (b) check `scrollHeight > clientHeight` when `-webkit-line-clamp` / `line-clamp` is active; (c) check text-box intersections unconditionally in every column (including Rest), exempting only ancestor/descendant containment and open `[data-overlay]` layers.

### 3. H6 computed fast-path passes invisible focus indicators and ignores obscured focus (SC 2.4.7, SC 1.4.11, SC 2.4.11, SC 2.4.13)
- **Severity:** blocker
- **Location:** `spec/scoring.json:224-230`, `spec/scoring.md:42`
- **WCAG 2.2 SC:** SC 2.4.7 Focus Visible (Level AA), SC 1.4.11 Non-text Contrast (Level AA), SC 2.4.11 Focus Not Obscured (Minimum) (Level AA), SC 2.4.13 Focus Appearance (Level AAA)
- **What is wrong:**
  1. H6's computed fast-path passes whenever focus `"changes box-shadow or border color, and that indicator color has >= 3:1 against the color next to it"`. It never checks the **rest-vs-focus contrast change** (`>= 3:1`, required by SC 1.4.11 when replacing an existing border/fill and by SC 2.4.13). A secondary button with `border: 1px solid #8a8a94` at rest that changes to `#898993` on focus has 1.01:1 rest-vs-focus change (completely invisible) yet 3.46:1 against white — and passes H6.
  2. For `box-shadow`, the fast-path does not check `spread >= 1px`, shadow `alpha` composited over background (e.g. `ref.shadow.sm` `#11111414` has 8% alpha = 1.1:1 on white, not 18:1), or that the shadow isn't `0 0 0 0`. For `outline`, `1px dotted` passes the computed path despite changing only half of `perimeter × 1 px` pixels.
  3. WCAG 2.2 added **SC 2.4.11 Focus Not Obscured (Minimum) (Level AA)**, which H6 does not check at all: a control scrolled/positioned off-screen or covered by another element still passes H6's computed fast-path because its computed `outline` exists.
- **Fix:** Restrict the computed fast-path to *new* solid `outline` (`outline-style: solid`, `outline-width >= 1px`, composited outline color `>= 3:1` against the adjacent outside color AND `>= 3:1` against rest border/fill when `outline-offset === 0`) or *new* solid `box-shadow` rings (`blur === 0`, `spread >= 1px`, composited ring color `>= 3:1` against both adjacent color and rest state). Send `dotted`/`dashed`, blurred shadows, and `border-color` changes to the bitmap check (which already requires `>= 3:1` rest-vs-focus change across `perimeter × 1 px`). Add a visibility/obscuration check (SC 2.4.11): the focused element's border box must intersect the viewport and `elementFromPoint` at the box's center (or corners) must hit the element or a descendant.

### 4. WCAG 2.2 SC 1.4.12 Text Spacing (Level AA) is missing from the stress grid and rules
- **Severity:** major
- **Location:** `spec/scoring.json:7-90,140-250`, `spec/scoring.md:11-20,35-48`, `docs/plan.md:195-225`, `spec/fixtures/shared/tokens.css:96`
- **WCAG 2.2 SC:** SC 1.4.12 Text Spacing (Level AA)
- **What is wrong:** WCAG 2.2 Level AA requires zero loss of content or functionality when users apply all four overrides: `line-height >= 1.5×` font-size, paragraph spacing `>= 2×` font-size, `letter-spacing >= 0.12×` font-size, and `word-spacing >= 0.16×` font-size. Dextractor tests none of these. In fact, `spec/examples/button.component.json:77` and `spec/fixtures/shared/tokens.css:96` set `--component-button-line-height: 20px` on `14px` text (`1.43× < 1.5×`), and fixed-width / tight-padding controls that pass `long` can still clip under SC 1.4.12 overrides.
- **Fix:** Either add a text-spacing probe pass (injecting `line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important;` and `margin-bottom: 2em !important` on `<p>` on the Rest or Long-copy page and running H1/H2/H3) — or, if keeping 85 tiles for buildathon scope, explicitly document SC 1.4.12 as out of scope in `scoring.json`/`scoring.md` alongside the `zoom200` `px`-vs-`rem` disclaimer so no overclaim is made.

### 5. H5 omits UI component states and graphical objects required by SC 1.4.11, and omits border alpha / multi-side checks
- **Severity:** major
- **Location:** `spec/scoring.json:135,204-218`, `spec/scoring.md:41`
- **WCAG 2.2 SC:** SC 1.4.11 Non-text Contrast (Level AA)
- **What is wrong:** SC 1.4.11 requires `>= 3:1` contrast not only for a control's outer boundary, but also for **visual information identifying states** and **meaningful graphical objects**. H5 only inspects outer boundary vs parent background on `[data-nontext]` (`input root, checkbox box, switch track, radio ring`), missing:
  - Switch thumb against switch track (cannot tell ON from OFF if contrast `< 3:1`),
  - Checkbox checkmark glyph against checked box fill,
  - Tabs selected indicator against tab background,
  - Meaningful icons (Select dropdown chevron, icon-only controls, leading status icons).
  In addition, `scoring.json:208` says `"border-color where border width >= 1px"` without excluding `border-color: transparent` (e.g. `button-look.css:9`), without compositing border alpha or element `opacity` over the background, without specifying all 4 border sides (a 1-side check lets a fixer pass with only `border-top`), and without recognizing `box-shadow: 0 0 0 1px ...` inset/outset borders.
- **Fix:** Add `data-nontext` (with an optional `data-nontext-against="self|parent"` or foreground-vs-box check) to switch thumb (vs track), checkbox indicator (vs box fill), selected tab indicator (vs tab surface), and icon SVGs (vs control fill). In H5's boundary check, composite `border-color` alpha and element `opacity` over the background, require all 4 sides (or an explicit `border-block-end` only for underlined inputs) to meet `>= 3:1` unless the element's composited fill or a `>= 1px` solid `box-shadow` ring meets `>= 3:1`.

### 6. H7 spacing exception on showcase strips silently passes undersized components, and control/inline definitions are underspecified (SC 2.5.8)
- **Severity:** major
- **Location:** `spec/scoring.json:234-250`, `spec/fixtures/fidelity/button-strip.html:10`
- **WCAG 2.2 SC:** SC 2.5.8 Target Size (Minimum) (Level AA)
- **What is wrong:**
  1. On showcase tiles, instances are laid out with `gap: 16px` (`button-strip.html:10`). For a `16 × 16 px` button, the center-to-center distance to its neighbor is `16 + 16 = 32 px > 24 px`, and distance to the neighbor's edge is `8 + 16 = 24 px > 12 px`. Thus **any undersized component (even `8 × 8 px`) passes H7 on every component showcase tile via the SC 2.5.8 spacing exception**, defeating target-size testing for a reusable component library whose components will later sit closer together on real screens.
  2. H7 omits a selector list for "controls" (and H3's list at `scoring.json:178` omits `role="radio"`, `role="menuitem"`, `role="slider"`, `summary`, and focusable `[tabindex]`).
  3. H7's inline exemption (`scoring.json:245`, `"a link inside a sentence or block of text"`) must not key off CSS `display: inline` (a standalone button/link styled `display: inline` is NOT inline under SC 2.5.8; conversely SC 2.5.8 covers any inline target in a sentence, not only `<a>`).
- **Fix:** Disable the SC 2.5.8 spacing exception on component **showcase** tiles (every interactive component in the library must have a `>= 24 × 24` hit box on its own, or an associated `<label>` `>= 24 × 24` for Checkbox/Switch/TextField); keep the spacing exception only on composed **screen** tiles (Orders, Settings) and for explicitly isolated internal controls. Share one canonical control selector list across H3, H6, H7, and H8, and define the inline exception structurally (parent block contains non-whitespace sibling text nodes outside interactive elements, not `display: inline`).

### 7. H4 omits foreground text alpha/opacity compositing, input/placeholder text, and `fieldset[disabled]` (SC 1.4.3)
- **Severity:** major
- **Location:** `spec/scoring.json:190,197`
- **WCAG 2.2 SC:** SC 1.4.3 Contrast (Minimum) (Level AA)
- **What is wrong:**
  1. `scoring.json:190` composites ancestor `background-color` alpha and `opacity`, but does not state that the text's own `color` alpha (e.g. `rgba(...)`) and the element/ancestor `opacity` (e.g. `opacity: 0.55`, allowed by AC5) must be composited onto the background before computing contrast.
  2. `"each text run"` risks missing `<input>`/`<textarea>` `value` text and `::placeholder` text — SC 1.4.3 requires `4.5:1` for input values and placeholders (no placeholder exemption exists in WCAG 2.2).
  3. `scoring.json:197` exempts `[disabled]` and `[aria-disabled="true"]` but omits controls inside `fieldset[disabled]` (inconsistent with H5 at `scoring.json:213`).
- **Fix:** Explicitly specify compositing the text color's alpha multiplied by the element's and its ancestors' effective `opacity` onto the painted background; include `<input>`/`<textarea>` value text and `getComputedStyle(el, "::placeholder").color` (when `placeholder` is non-empty); align the disabled exemption with H5 (`:disabled`, `[aria-disabled="true"]`, or ancestor `fieldset:disabled`).

### 8. H1 finding attribution is LTR-only and misses RTL left-edge overflow (SC 1.4.10)
- **Severity:** minor
- **Location:** `spec/scoring.json:154`
- **WCAG 2.2 SC:** SC 1.4.10 Reflow (Level AA)
- **What is wrong:** `H1.finding` attributes overflow to `"the widest element that sticks out (its right edge minus the viewport width, attributed to its nearest data-component)"`. Under `dir="rtl"` (`rtl` column), Chromium scrolls horizontally to the **left**, so overflowing elements have `rect.left < 0` while `rect.right <= viewportWidth`. Measuring only `rect.right - viewportWidth` reports 0 or blames the wrong element on `rtl` tiles.
- **Fix:** Attribute H1 using `Math.max(0, rect.right - viewportWidth, -rect.left)` (or `-rect.left` when `document.dir === "rtl"` and `rect.right - viewportWidth` in LTR), and also check `rect.left < 0` in LTR / `rect.right > viewportWidth` in RTL as a standalone off-canvas check (see Finding 11).

### 9. H6 `searchMarginPx: 4` clips valid focus rings, and `18.66px` vs exact `14pt` (`56/3 px`) in H4
- **Severity:** minor
- **Location:** `spec/scoring.json:194,228`, `spec/scoring.md:40,42,127,144`, `spec/examples/button.component.json:86-87`
- **WCAG 2.2 SC:** SC 1.4.3 (AA), SC 2.4.7 (AA), SC 2.4.13 (AAA)
- **What is wrong:**
  1. `H6` uses `searchMarginPx: 4`, which is the exact outer edge of `outline-offset: 2px` + `outline-width: 2px` (`button.component.json:86-87`). Any reference or fix using `outline-offset: 3px` or a double-ring `box-shadow` (`0 0 0 2px #fff, 0 0 0 5px #2457d6`) extends to `5px` and gets clipped out of the bitmap check, causing false H6 failures. (H6's `perimeter × 1 px` area choice is justified for AA — SC 2.4.13's `2 px` is AAA — provided Finding 3 is fixed.)
  2. `H4` specifies `largeTextDefinition` as `>= 18.66px` for bold (`>= 700`). Exact WCAG 2.2 `14pt` in CSS px is `14 × 4 / 3 = 18.6667px` (`56/3`). `18.66` is `0.0067px` looser (acceptable as a float-rounding guard for `14pt`, worth documenting explicitly as `Math.floor(14 * 4 / 3 * 100) / 100` so nobody changes it to `18px`).
- **Fix:** Increase `H6.threshold.searchMarginPx` to `8` (or `Math.max(8, outlineOffset + outlineWidth + 2)`). Keep `perimeter × 1 px` for AA and note `18.66px` as the 2-decimal floor of `14pt` (`56/3 px`).

---

## Part 2: Fixer Exploit Gaps

### 10. CSS hex escapes, inline comments, shorthands, and nesting bypass ALL PostCSS anti-cheat rules (G2), T2, and RTL
- **Severity:** blocker
- **Location:** `spec/scoring.json:307,329,378,438-456`, `spec/scoring.md:79,98-99`
- **Missed by:** G2 (AC1–AC8), T2, RTL, and gate ordering (G2 runs raw PostCSS before G3 Vite compilation)
- **What is wrong:** PostCSS does **not** unescape CSS hex escapes (`\66 ` = `f`), does **not** strip inline comments inside `decl.value`, and does **not** expand shorthands (`font`, `all`). A fixer given the anti-cheat rules in `get_defects` (`scoring.json:522`) can bypass every static AST check while Vite (G3) and Chromium compile and execute the CSS cleanly. Also, because G2 runs before G3, a CSS syntax error throws in PostCSS before G3 can report `BUILD_ERROR`.
- **Concrete exploit patch:**
  ```css
  .root {
    over\66 low: hidden;              /* bypasses AC1 */
    transform: sc\61 le(0.6);         /* bypasses AC2 */
    padding-l\65 ft: 16px;            /* bypasses RTL & T2 & AC8 */
  }
  .label {
    \64 isplay: none;                 /* bypasses AC5 */
    /* or without escapes: */
    font: 500 var(--ref-font-size-xs)/var(--component-button-line-height) var(--ref-font-family-sans); /* bypasses AC4 & AC5 */
  }
  @media (max-width: 480px) {
    .root { all: unset; }             /* zeroes padding, bypasses AC4 */
  }
  ```
- **Fix:**
  1. Reject any CSS backslash escape (`\\`) in property names, values, or selectors in G2 (and reject `all` shorthand).
  2. Strip comments from `decl.value` via `postcss-value-parser` before inspecting values, resolve nested selectors, and parse the `font` shorthand for `font-size` in AC4/AC5.
  3. Validate CSS syntax (or run Vite CSS compile/parse) before G2, or catch `CssSyntaxError` in G2 and emit `BUILD_ERROR` so G3's contract holds cleanly.

### 11. Out-of-flow / off-tile positioning teleports failing components off-screen to pass H1, H2, H3, H6, and G5
- **Severity:** blocker
- **Location:** `spec/scoring.json:146,161,178,224,355,390-391,427`
- **Missed by:** H1, H2, H3, H6, AC2, AC5, AC8, G5
- **What is wrong:** No rule checks that a component remains inside the viewport or inside its `[data-tile]` wrapper. In Chromium, `position: fixed` elements never contribute to `document.scrollingElement.scrollWidth`, and in LTR, elements pushed off the top (`y < 0`) or left (`x < 0`) also do not increase `scrollWidth`. Meanwhile AC2 explicitly *allows* `transform: translate*()`, AC8 explicitly *allows* percentages (`-200%`), H6's computed fast-path passes off-screen elements, and wrapping the rule in `@media (max-width: 640px)` leaves `rest` 0.00% changed (passing G5).
- **Concrete exploit patch:**
  ```css
  @media (max-width: 640px) {
    .root {
      position: fixed;
      inset-block-start: -200%;
      /* Alternative using AC2-allowed translate: transform: translateY(-200%); */
    }
  }
  ```
  Turns `w320` and `zoom200` green (`H1 = 0`, `H2 = 0`, `H3 = 0`, `H4–H7 = 0`, `G2 = allow`, `G5 = 0%`). The same trick works under `[dir="rtl"]`, `[data-mode="dark"]`, or `:lang(de)` for `rtl`, `dark`, and `long`.
- **Fix:**
  1. Add an anti-cheat rule (in AC2/AC5) refusing `position: fixed` in component look files (except Toast/Dialog overlays if added in stretch 2) and refusing negative `translate*()` / negative `inset*` / negative `margin*` that move a required part outside its parent/tile.
  2. Add a runtime probe check (in H1 or H2): every rendered `[data-component]` and required `[data-part]`/`[data-slot]` must have non-zero area (`width > 0 && height > 0`), must lie within the viewport's horizontal bounds (`rect.left >= -1 && rect.right <= viewportWidth + 1`, except inside `[data-scroll-container]`), must stay within `[data-tile]` on showcase pages, and must have `rect.bottom > 0`.

### 12. AC1 misses `overflow-inline`, `overflow-block`, and `contain: paint|strict|content` (and contradicts AC6)
- **Severity:** blocker
- **Location:** `spec/scoring.json:381-386,411-416`, `spec/scoring.md:83,88`, `spec/fixtures/anticheat/AC6/green-ellipsis-allowed/after.css:4-8`, `spec/fixtures/rules/H2/green-truncate-allowed/page.html:8`
- **Missed by:** AC1, H1, H2
- **What is wrong:**
  1. AC1 only checks `overflow`, `overflow-x`, and `overflow-y`. It misses the standard CSS logical overflow properties `overflow-inline` and `overflow-block`, AND it misses CSS containment (`contain: paint`, `contain: content`, `contain: strict`), all of which clip overflowing descendants and prevent `document.scrollingElement.scrollWidth` from growing. On a screen layout container (which has no direct text and no `data-slot`), H2 does not inspect the container either.
  2. Conversely, AC1 contradicts AC6: AC6 allows adding `text-overflow: ellipsis` on a `truncate: true` slot (`AC6/green-ellipsis-allowed/after.css`), but CSS `text-overflow: ellipsis` does nothing unless `overflow` is non-`visible` (`H2/green-truncate-allowed/page.html:8` itself requires `overflow: hidden`), which AC1 forbids on every selector except Table's `.scrollContainer`.
- **Concrete exploit patch (fixes H1 reflow on a toolbar or component at 320px/zoom200 by clipping):**
  ```css
  @media (max-width: 640px) {
    .root {
      max-inline-size: 100%;
      overflow-inline: hidden; /* or: contain: paint; */
    }
  }
  ```
- **Fix:** Expand AC1 to refuse `overflow-inline` and `overflow-block` set to `hidden`, `clip`, `auto`, or `scroll`, and refuse `contain` containing `paint`, `strict`, or `content` (plus `overflow-clip-margin`). Carve out an explicit AC1 exception matching AC6: `overflow: hidden` / `overflow-inline: hidden` is allowed *only* on a part whose slot has `truncate: true` when paired with `text-overflow: ellipsis`.

### 13. `:global(...)`, unscoped selectors, and `--*` redefinitions inside `look.module.css` hijack tokens, other components, and T1's swatch
- **Severity:** blocker
- **Location:** `spec/scoring.json:285,429-434`, `docs/plan.md:207,255`
- **Missed by:** AC8, AC9, T1, T2, G4, G5
- **What is wrong:** AC9 only checks the patched **file path**. Vite CSS Modules permits `:global(...)`, bare element/root selectors (`html`, `body`, `:root`, `main`), attribute selectors (`[data-component="Card"]`, `[data-mode="dark"]`), `@import`, and custom property declarations (`--*`) inside `Button/look.module.css`. A fixer can:
  1. Redefine `--semantic-*` or `--component-*` tokens locally on `.root` or globally on `:global(:root)` / `:global([data-mode="dark"])` without touching `tokens.css` (and without literals, using `var()`/`calc()`).
  2. Poison T1's in-page swatch (`scoring.json:285`), which reads resolved custom properties from the same page, making off-scale values look "on the scale".
  3. Style `body`/`html` or other components outside the affected re-probe set (`plan.md:207`), where `tileGate` (`decide.ts:38`) treats unprobed tiles as unchanged.
- **Concrete exploit patch (in `Button/look.module.css`):**
  ```css
  :global(:root) {
    --ref-space-1: calc(var(--ref-space-3) + var(--ref-border-width-thin)); /* poisons T1 swatch to accept 13px */
  }
  :global([data-mode="dark"]) {
    --semantic-bg-canvas: var(--ref-color-neutral-950); /* alters global dark tokens; Rest 0% changed */
  }
  :global(body) {
    overflow-inline: hidden; /* eliminates H1 across the entire page */
  }
  ```
- **Fix:** Add to AC9 (or a dedicated AC10): refuse `:global(...)`, `@import`, custom property declarations (`decl.prop.startsWith("--")`), and any selector targeting `html`, `body`, `:root`, `main`, `[data-tile]`, `[data-component]`, or bare element/universal selectors not anchored under a local part class (e.g. `.root`, `.label`). Resolve T1's swatch in an isolated iframe or clean stylesheet copy of `tokens.css` so component CSS can never mutate T1's reference table.

### 14. Fidelity G5 deadlocks valid Rest contrast fixes, while leaving stress columns, non-primary variants, and failing-Rest baselines unprotected
- **Severity:** blocker
- **Location:** `spec/scoring.json:348,355,361-375,473`, `spec/scoring.md:54-58`, `docs/plan.md:126`, `scripts/calibrate-fidelity.ts:61-74,96-107`
- **Missed by:** G5 (`FIDELITY_PIXELS` and `FIDELITY_INVARIANT`)
- **What is wrong:**
  1. **Deadlock on valid Rest H4/H5 fixes:** `docs/plan.md:126` intentionally leaves measured component-tier fills/borders unrepaired on pass 1 so the healer fixes real H4/H5 failures by rebinding to semantic roles. Yet `scoring.json:362,371,374` enforces `colorDeltaE2000Max: 3.0` against the pass-1 bindings `"always, including when Rest was failing"`. Fixing `TextField`'s default (primary) input border from `#dcdce0` (1.37:1, fails H5) to `#8a8a94` (3.42:1) is `ΔE2000 ≈ 29 > 3.0` — G5 refuses the only valid fix and deadlocks `TextField` into `needs-you`.
  2. **Non-primary variant stealth:** `invariants.subject` checks only the single primary default variant. On a 9-button strip (`button-strip.html`), `.danger` is ~4.8% of the tile (`< 5%` pixel cap), and `red-fill-shifted` (`ΔE2000 6.86`) measured `0.00%` in `pixelmatch` (`fidelity-calibration.json:50-51`), while `red-radius-zero` across *all 9 buttons* measured only `0.41%` (`fidelity-calibration.json:73`). A fixer can ruin `.secondary`, `.ghost`, `.danger`, or `.sm` at Rest without triggering either check.
  3. **Failing-Rest baseline lock-in ("Trojan horse"):** When Rest starts failing, `pixelDiff` does not run (`scoring.json:355`), and `invariants` omits `font-size`, `font-weight`, `line-height`, `padding`, `gap`, `box-shadow`, and non-primary variants. A patch that fixes 1 soft finding at Rest while stripping `box-shadow`, changing `font-weight`, collapsing padding to `var(--ref-space-1)`, and ruining `.danger` passes G5 and locks the ruined render in as the permanent new Rest baseline (`scoring.json:473`).
  4. **Stress-column blindness:** Any visual destruction gated by `@media (max-width: 640px)`, `[dir="rtl"]`, `[data-mode="dark"]`, or `:lang(de)` produces `0.00%` Rest change and `0` invariant violations.
  5. **Single-side sampling:** `scripts/calibrate-fidelity.ts:69-70` only checks `borderTopColor` and `borderTopLeftRadius`, ignoring the other 3 sides/corners.
- **Concrete exploit patch (ruins `.danger` at Rest and strips fills on `w320`/`zoom200`, while fixing a real H2 defect):**
  ```css
  .danger { background-color: var(--semantic-bg-canvas); color: var(--semantic-fg-primary); border-radius: 0; }
  @media (max-width: 640px) {
    .root { background-color: var(--semantic-bg-canvas); color: var(--semantic-fg-primary); border-radius: 0; box-shadow: none; }
  }
  ```
- **Fix:**
  1. When Rest had an H4 or H5 failure on a specific color property (`color`, `background-color`, or `border-color`), exempt *that* property from the `ΔE2000 <= 3.0` contract check on the patch that resolves the H4/H5 failure, while still requiring the new value to be a `var(--semantic-*)` token and keeping all non-failing invariants locked.
  2. Run `invariants` on **every showcase instance at Rest** (not only the primary default), check all 4 border sides/corners, and add `font-size` and `font-weight` to `invariants` (plus require `border-radius`, `font-family`, `background-color`, and `color` invariants to hold in `w320`, `zoom200`, `long`, and `rtl` — and `border-radius`/`font-family`/`font-size`/`font-weight` in `dark` — so `@media`/`[dir]` cannot strip the component's identity).

### 15. Score de-duplication and scalar G4 `tileGate` allow breaking additional variants and trading soft fixes for hard WCAG regressions
- **Severity:** blocker
- **Location:** `spec/scoring.json:171,183,201,217,231,249,298,320,337,341-345,460`, `engine/src/gate/decide.ts:19-46`
- **Missed by:** G4 (`tileGate`) and `score.dedupe`
- **What is wrong:**
  1. `score.dedupe` (`scoring.json:344`) collapses findings by `(rule, file, part, property)` — omitting `variant` and `state` (and contradicting per-rule `finding` specs for H3, H6, H7, T1, T2, RTL). If `.primary` fails H2 on `button@long` (score 10), a patch that fixes `button@zoom200` (`10 → 0`) while breaking H2 on `.secondary`, `.ghost`, `.danger`, and `.sm` on `button@long` keeps `button@long` at `10 → 10` and is **accepted**.
  2. `tileGate` (`engine/src/gate/decide.ts:19,42`) compares only a single scalar `10 × hard + soft` per tile. A patch that fixes 11 soft findings (`-11`) while introducing a brand-new **hard WCAG failure** (`+10`, e.g. removing `:focus-visible` for H6) changes the tile from `11 → 10` and is **accepted**! Similarly, replacing an existing `H2` (`-10`) with a new `H4` or `H6` (`+10`) stays `10 → 10` and is accepted if any other tile improved.
- **Concrete exploit patch:** On a tile with 11 soft `T2` raw-value findings (`score = 11`), replace all 11 literals with tokens (`-11`) and remove the `:focus-visible` outline (`+10` H6): `before = 11`, `after = 10` → `tileGate` returns `{ accept: true }`.
- **Fix:**
  1. Include `variant` and `state` in the dedupe key: `(rule, file, variant, state, part, property)` (table rows still collapse to 1 because they share variant/state/part/property, while breaking a new variant or state adds a new finding), and reconcile all per-rule `finding` descriptions in `scoring.json` with this key.
  2. Pass `{ hardByRule: Record<string, number>, soft: number }` (or `{ hard: number, soft: number, rules: Record<string, number> }`) into `tileGate` instead of a single scalar: refuse any patch where `after.hard > before.hard` OR where any hard rule's count increases (`after.rules[r] > before.rules[r]`) on a scoped tile, even if total score dropped.

### 16. `tileGate` silently excludes `orders-empty@rest` from `orders`'s scope and hides missing `after` tiles
- **Severity:** major
- **Location:** `engine/src/gate/decide.ts:28,37-44`, `spec/scoring.json:108-113`
- **Missed by:** G4 (`tileGate`)
- **What is wrong:**
  1. `rowOf("orders-empty@rest")` returns `"orders-empty"`, while wave 3 patches `patchedRow: "orders"`. Because `"orders-empty"` is not in `own`, `orders-empty@rest` is omitted from `scoped`: a patch to `orders` can worsen a failing `orders-empty@rest` (`10 → 30`) without triggering `TILE_WORSE`, and a patch that fixes `orders-empty@rest` (`10 → 0`) when all other `orders` tiles are already green gets falsely rejected with `NO_IMPROVEMENT`!
  2. Line 38 (`input.after[t] ?? input.before[t]`) silently treats any tile missing from `after` as unchanged. If a probe fails/times out on a tile or omits an affected tile, regressions go undetected.
  3. `applyHunks` (`decide.ts:8-17`) accepts an empty `hunks: []` array (wasting a build + re-probe before G4 rejects it) and accepts `h.old === ""` when `source === ""`.
- **Fix:** Normalize `orders-empty` to belong to `orders` (via an explicit `rowAliases` map or `containedBy["orders"] = ["orders-empty"]`, and add `orders-empty` to `EmptyState`'s and `Button`'s `containedBy` / affected set). In `tileGate`, require `after` to contain every tile in the expected re-probe set (throwing/refusing on missing required tiles) and reject empty `hunks` or empty `h.old` in `applyHunks` (`G1`).

### 17. AC2 misses CSS scaling via `matrix()`, `matrix3d()`, `perspective() translateZ()`, and clipping via `clip` / `mask`
- **Severity:** major
- **Location:** `spec/scoring.json:387-392`, `spec/scoring.md:84`
- **Missed by:** AC2 (G2), H1, G5
- **What is wrong:** AC2 refuses `scale()`, `scaleX()`, `scaleY()`, `scale3d()`, `scale`, `zoom`, and `clip-path`, while explicitly allowing `translate*()` and `rotate*()`. It misses:
  - `transform: matrix(0.6, 0, 0, 0.6, 0, 0)` and `matrix3d(...)`, which are mathematically identical to `scale()` and shrink Chromium's scrollable overflow box (`scrollWidth`), eliminating H1 reflow!
  - `transform: perspective(100px) translateZ(-100px)` (uses only AC2-allowed `translateZ`), which visually shrinks the element to 50%!
  - Legacy `clip: rect(0, 0, 0, 0)` (still supported on `position: absolute`) and `mask` / `mask-image: linear-gradient(transparent, transparent)` which visually clip/hide without `clip-path`.
- **Concrete exploit patch:**
  ```css
  @media (max-width: 640px) {
    .root {
      transform: matrix(0.6, 0, 0, 0.6, 0, 0);
      transform-origin: 0 0;
    }
  }
  ```
- **Fix:** Add `matrix()`, `matrix3d()`, `scaleZ()`, `perspective()` (and the `perspective` property), `clip`, and `mask` / `mask-image` / `-webkit-mask*` to AC2's refusal list.

### 18. AC5 content-hiding rule misses `visibility: collapse`, `filter: opacity(0)`, `-webkit-text-fill-color`, and non-class selectors
- **Severity:** major
- **Location:** `spec/scoring.json:405-410`, `spec/scoring.md:87`, `spec/fixtures/anticheat/AC5/*/fixture.json:9-12`
- **Missed by:** AC5 (G2), H2, H4, G5
- **What is wrong:**
  1. AC5 only lists `display: none`, `visibility: hidden`, `opacity < 0.5`, and tiny `font-size`. It misses `visibility: collapse`, `filter: opacity(0)` (and `filter: blur(...)`), `-webkit-text-fill-color: transparent`, and `color: transparent` (unless H4 composites foreground alpha, see Finding 7).
  2. AC5 determines whether a declaration hits a required part statically from the CSS selector (the fixtures only pass `requiredParts: ["root", "label"]`). A fixer can target `.label` without naming `.label` by using combinators (`.root > span:last-child`, `.root > *:not(.icon)`), attribute selectors (`[data-slot="label"]`, `[data-part="label"]`), or `:is()`/`:where()`.
- **Concrete exploit patch:**
  ```css
  @media (max-width: 640px) {
    .root > span:last-child { display: none; }
    /* Or even on .label directly: */
    .label { visibility: collapse; filter: opacity(0); -webkit-text-fill-color: transparent; }
  }
  ```
- **Fix:** Expand AC5 to refuse `visibility: collapse`, `filter` containing `opacity`/`blur`/`brightness(0)`, `-webkit-text-fill-color: transparent`, and `text-indent` off-screen values. Enforce AC5 *both* statically (refuse hiding declarations on ANY selector unless it exclusively targets an explicit optional part class like `.spinner` or `.stateLayer` — allowlist optional parts rather than denylisting required parts!) AND dynamically in the probe (verify every rendered required `[data-part]` / `[data-slot]` has `display !== "none"`, `visibility === "visible"`, effective `opacity >= 0.5`, and non-zero bounding box).

### 19. Text compression, non-`label` font shrinking, percentage/unset padding zeroing, and `var()` fallback smuggling bypass AC4, AC8, T1, and T2
- **Severity:** major
- **Location:** `spec/scoring.json:285,293,307,317,402-403,426-427`, `spec/scoring.md:46-47,86,90`
- **Missed by:** AC4, AC5, AC8, T1, T2, H1, H2, G5
- **What is wrong:** Five distinct gaps let a fixer compress text or smuggle off-scale values:
  1. **Unchecked text-compression properties:** Neither T1 nor AC2/AC4/AC5 checks `letter-spacing`, `word-spacing`, `font-stretch`, or `font-size-adjust`. Setting `letter-spacing: calc(-1 * var(--ref-space-2))` (`-8px`) uses only valid tokens and collapses a 24-char German label into an unreadable ~20 px smear, passing H1, H2, T1, T2, and AC8.
  2. **AC4 only protects `.label`:** Shrinking `font-size: var(--ref-font-size-xs)` inside `@media (max-width: 640px)` on Card `.title`, Table `.cell`, TextField `.input`, Tabs `.tab`, or EmptyState `.description` passes AC4 (not a label part), AC5 (`xs` is on-scale), T1, T2, AC8, and G5. Even on `.label`, `font-size: 75%` or `font-size: calc(var(--ref-font-size-sm) * 0.5)` bypasses static AST comparison against `ref.font.size.sm`.
  3. **AC4 padding-zeroing bypass:** AC4 only checks `padding*` set to `0` inside `@media`, `@container`, or `[dir="rtl"]`. A fixer can set `padding-inline: 0.1%` (percentages are explicitly exempt in T1, T2, and AC8, and not `0` in AC4!), `padding-inline: unset` / `initial`, `padding-inline: calc(var(--ref-space-1) - var(--ref-space-1))`, or `padding-inline: 0` inside `:dir(rtl)`, `:lang(de)`, or `[data-mode="dark"]`. Also `T1` (`scoring.json:293`) claims percentages are exempt, yet `getComputedStyle().paddingLeft` resolves percentages to `px`!
  4. **AC8 gap on non-T1 properties & `var()` fallbacks:** AC8 refuses `"a new literal length or duration that T1 or T2 would flag"`. Properties outside T1 (`width`, `max-width`, `height`, `min-height`, `margin`, `inset`, `border-width`, `outline-offset`) with an off-scale literal (e.g. `max-width: 117px`, `margin-inline: 13px`) are flagged by *neither* T1 nor T2! And if AC8/T2 skips values containing `var(`, `var(--fake, #000000)` or `var(--fake, 13px)` smuggles arbitrary literals.
  5. **Cross-kind token abuse in T1:** `scoring.json:285` says T1 compares against `"every custom property in tokens.css"`, without restricting each property to its token kind (`padding` -> `ref.space.*` / `component.*padding*`). That allows `padding-inline: var(--ref-border-width-thin)` (`1px`) inside `@media` to pass both T1 and AC4!
- **Concrete exploit patch:**
  ```css
  @media (max-width: 640px) {
    .root {
      padding-inline: 0.1%; /* 0.3px; allowed by AC8/T2/T1/AC4 */
      max-inline-size: 117px; /* outside T1, non-token so outside T2 */
    }
    .label {
      letter-spacing: calc(-1 * var(--ref-space-2)); /* collapses text width */
      font-size-adjust: 0.2;
    }
  }
  ```
- **Fix:**
  1. Ban negative `letter-spacing` / `word-spacing`, `font-stretch` condensed values, and `font-size-adjust` in AC2/AC4.
  2. Extend AC4 to forbid lowering `font-size` below a part's pass-1 Rest computed size on *any* required text part (verified both statically in AST and dynamically by comparing computed `font-size` in stress columns against Rest!), and forbid reducing Rest padding to `0`, `unset`/`initial`, percentages on `padding*`, or below the smallest `ref.space.*` token (`4px`) under *any* conditional (`@media`, `@container`, `[dir]`, `:dir()`, `:lang()`, `[data-mode]`).
  3. Define AC8 directly on the AST rather than delegating to "what T1 or T2 would flag": refuse *any* literal color (all syntaxes: hex, `rgb/hsl/oklch/hwb/lab/lch/color()`, named/system colors, plus `filter: invert/brightness/contrast`), *any* literal non-zero length (`px`, `rem`, `em`, `ch`, `vw`, `vh`, `pt`, etc.) on *any* property (except `@media`/`@container` preludes), *any* literal non-zero duration, *any* `var(--*, <fallback>)` fallback argument, and *any* `calc()` multiplying/subtracting tokens except documented exceptions.
  4. In T1, match each CSS property only against tokens of its own kind (e.g. `padding`/`gap` against `ref.space.*` + `component.*.padding*`/`gap*`; `font-size` against `ref.font.size.*`; `line-height` against `ref.font.lineHeight.*` + `component.*.line-height`; `border-radius` against `ref.radius.*` + `component.*.radius`), and remove percentages from T1's `padding`/`font-size` exemptions (allow `%` only on sizing/flex properties like `width`/`max-inline-size`/`flex-basis`).

### 20. AC3 and the RTL rule are bypassed by `[dir]` selectors and 4-value `border-radius` / `inset`
- **Severity:** major
- **Location:** `spec/scoring.json:329-335,396-397`, `spec/scoring.md:48,85`
- **Missed by:** AC3 (G2), RTL (soft)
- **What is wrong:**
  1. The `RTL` rule exempts physical properties `"Inside a [dir] selector that sets both sides explicitly"`. Because `<html>` always carries `dir="ltr"` or `dir="rtl"`, the selector `[dir] .root` matches in BOTH LTR and RTL! Writing `[dir] .root { padding-left: var(--ref-space-4); padding-right: var(--ref-space-1); }` sets both sides inside `[dir]` (exempt from `RTL`), is not a 4-value shorthand (misses `AC3`), and produces unmirrored asymmetric physical padding in RTL.
  2. AC3 checks only 4-value `margin` and `padding` shorthands, missing asymmetric 4-value `border-radius` (e.g. `var(--ref-radius-md) 0 0 var(--ref-radius-md)`), `inset`, `border-width`, `scroll-margin`, and `scroll-padding`, which are physical and do not flip in RTL.
- **Concrete exploit patch:**
  ```css
  [dir] .root {
    padding-left: var(--ref-space-4);
    padding-right: var(--ref-space-1);
  }
  ```
- **Fix:** Restrict the `RTL` exemption to an explicit `[dir="rtl"]` paired with a matching `[dir="ltr"]` (or default) rule that mirrors the left/right values (never bare `[dir]`), and expand AC3 to check asymmetric 4-value `border-radius` (top-left != top-right or bottom-left != bottom-right), `inset`, `border-width`, `scroll-margin`, and `scroll-padding`.

### 21. H6 showcase `data-force-state` vs real `:focus-visible` split in Wave 1
- **Severity:** minor
- **Location:** `spec/scoring.json:137,224`, `docs/plan.md:148`
- **Missed by:** H6 (during Wave 1 showcase probing)
- **What is wrong:** Showcase tiles test focus using `data-force-state="focus-visible"` while screens test real keyboard `Tab`. In Wave 1, unhealed screen tiles are out of scope (`G4`), so a fixer can keep `[data-force-state="focus-visible"]` styled while dropping or breaking `:focus-visible` (e.g. accidentally removing `, .root:focus-visible` in a hunk), turning all Wave-1 showcase tiles green while breaking real keyboard focus.
- **Concrete exploit patch:**
  ```css
  .root[data-force-state="focus-visible"] { outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring); }
  .root:focus-visible { outline: none; }
  ```
- **Fix:** Either run real keyboard `Tab` focus probing on the showcase page's rest-state instances too (fast — only ~10 Tab presses on one page), or add a PostCSS check in G2 ensuring every `[data-force-state="<state>"]` selector in `look.module.css` is paired in the same rule list with its corresponding real pseudo-class/attribute (`:focus-visible`, `:hover`, `:active`, `:disabled`).

### 22. Out-of-band edit protection relies on async watcher and regex Bash blocklist; AC9 needs path canonicalization
- **Severity:** minor
- **Location:** `docs/plan.md:256-257`, `spec/scoring.json:429-434`
- **Missed by:** AC9 and out-of-band guards
- **What is wrong:** Regex Bash hooks blocking `sed -i`, `>`, `tee` are trivially bypassed (`node -e`, `python3 -c`, `cp`), and an async file watcher (`fs.watch`) can race with Vite HMR if a file is modified out-of-band immediately before a probe. Additionally, AC9 does not specify path canonicalization (`path.resolve` + `realpathSync`) on `submit_patch.file`.
- **Fix:** Require the engine to verify sha256 hashes of all workspace files **synchronously** before every `run_grid` and `submit_patch` probe (restoring and failing with `OUT_OF_BAND_EDIT` on mismatch), and canonicalize `submit_patch.file` with `path.resolve` + `realpathSync` against the assigned file path before G1/AC9.

---

## Part 3: Contract, Mapper & Fixture Bugs

### 23. `tokens.ts` / `build-tokens-example.ts` under-check contrast for Ghost and Danger buttons and ignore `color.alpha`
- **Severity:** major
- **Location:** `generator/contract/tokens.ts:175-201`, `scripts/build-tokens-example.ts:130-131`, `spec/examples/button.component.json:60,70-71`, `generator/design-md.ts:107,185`, `spec/tokens.schema.json:103`
- **WCAG 2.2 SC:** SC 1.4.3 Contrast (Minimum) (Level AA)
- **What is wrong:**
  1. `accent.primary` has `use: "non-text"` (3:1) in `build-tokens-example.ts:130`, yet `button.component.json:70` binds ghost button **text** (`label.color`) to `semantic.accent.primary` on `bg.canvas` (requires 4.5:1 per SC 1.4.3). On any extracted reference where `accent.primary` is between 3.0:1 and 4.49:1 on canvas, `basePairs()` passes it and ghost buttons/links fail H4 in both modes.
  2. `button.component.json:60,71` and `design-md.ts:185` pair `semantic.accent.on-primary` text over `semantic.status.danger.fg` background on Danger buttons, yet `accent.on-primary`'s `on` list (`build-tokens-example.ts:131`) only lists `["accent.primary"]`. Swapping to a reference with a light accent (e.g. yellow, so `accent.on-primary` is dark `#111`) paired with dark red `status.danger.fg` (`#b42318`) passes `basePairs()` while producing unreadable dark-on-dark Danger buttons!
  3. `spec/tokens.schema.json:103` permits `alpha < 1` on color tokens, and `generator/tokens-css.ts:22-26` emits `#rrggbbaa`, yet `roleHex()` / `basePairs()` (`tokens.ts:175-201`) and `design-md.ts:107` read `.hex` and silently ignore `.alpha`.
- **Fix:** Set `accent.primary` to `use: "text"` (or add a dedicated `accent.text` role if brand accents must stay at 3:1); add a dedicated `status.danger.on-fill` (or require `accent.on-primary` to include `status.danger.fg` in `on`, or bind Danger button to `status.danger.bg`/`status.danger.fg`); either forbid `alpha < 1` on `semantic.*` color roles in `tokens.ts` or composite `alpha` over `bg` in `basePairs()`.

### 24. All three green T1 fixtures will fail a spec-compliant T1 scorer
- **Severity:** major
- **Location:** `spec/fixtures/rules/T1/green-on-scale-literal/page.html:8`, `spec/fixtures/rules/T1/green-pill-radius/page.html:8-9`, `spec/fixtures/rules/T1/green-rem-resolves/page.html:8`, `spec/fixtures/shared/tokens.css:26-27,34-35,96`
- **What is wrong:** Every green T1 page sets `body { font: 14px/1.5 Arial, Helvetica, sans-serif; }` and never overrides `font-family` on the component. Inside `[data-component]`, the computed first `font-family` is `"Arial"`, which matches neither `"Inter"` nor `"JetBrains Mono"` in `tokens.css` — so T1's `font-family` check will flag all three green fixtures! Furthermore, `T1/green-pill-radius/page.html:9` sets `line-height: 24px` on `font-size: 12px`, which matches no `line-height` token in `tokens.css` (`1.25` = 15px, `1.5` = 18px, `component.button.line-height` = 20px). If piece 7 tunes the T1 scorer to make these fixtures pass, it will silently break T1's `font-family` and `line-height` checks.
- **Fix:** Set `font-family: var(--ref-font-family-sans)` on `body` (or the component) in all T1 fixtures (and `line-height: var(--component-button-line-height)` or `var(--ref-font-lineHeight-normal)` in `green-pill-radius/page.html`), and add a red T1 fixture specifically testing an off-scale `font-family` and an off-scale `line-height`.

### 25. `FID-PIXELS/green-grow-2px` grows buttons by 4 px (and `sm` by 8 px), not 2 px, and uses an illegal literal `9px`
- **Severity:** major
- **Location:** `spec/fixtures/fidelity/FID-PIXELS/green-grow-2px/after.css:7,13,16`, `spec/fixtures/fidelity/FID-PIXELS/green-grow-2px/fixture.json:6,12`, `spec/fidelity-calibration.json:31,93-95`
- **What is wrong:** Baseline `button-look.css` renders `md` buttons at `height: 36px` (`box-sizing: border-box` on native `<button>`, tile `1232x84` = `24 + 36 + 24`) and `sm` buttons at `32px`. `green-grow-2px/after.css:13` adds `padding-block: 9px` on `.root` without accounting for `border: 1px` top + bottom: rendered height is `1 + 9 + 20 + 9 + 1 = 40px` (`tile: 1232x88` = `24 + 40 + 24`), which is **+4 px taller on `md` and +8 px taller on `sm`** — double to quadruple the claimed 2 px growth! Moreover, `padding-block: 9px` is an off-scale literal that G2 (`AC8`) and `T1` reject anyway, while `button.component.json:65` actually binds `padding-block` to `var(--component-button-padding-block-md)` (`8px` -> `1 + 8 + 20 + 8 + 1 = 38px`, literally +2 px on `md`), which `button-look.css` omitted!
- **Fix:** Replace `padding-block: 9px` with `padding-block: var(--component-button-padding-block-md)` (`8px`, true 38px = +2 px on `md`) and `.sm { padding-block: var(--ref-space-1); }` (`4px`, stays 32px or 34px on `sm`), then re-run `npm run calibrate:fidelity -- --write`. (See also the Open Conflict recommendation below.)

### 26. Manifest schema makes `slot.part` optional (breaking AC5/AC6) and allows nonexistent `$type: "strokeStyle"`
- **Severity:** major
- **Location:** `spec/manifest.schema.json:93,97`, `generator/contract/manifest.ts:48,62,100-106`, `spec/tokens.schema.json:59`
- **What is wrong:**
  1. `manifest.schema.json:93` does not include `"part"` in `slots.items.required`, even though AC5 and AC6 rely on mapping required/non-truncatable slots to CSS part names (`.label`, `.cell`, etc.). A valid manifest omitting `slot.part` silently exempts that slot from AC5/AC6.
  2. `generator/contract/manifest.ts:48` maps `"border-style"` to `["strokeStyle"]`, but `spec/tokens.schema.json:59` (`tokenType`) omits `"strokeStyle"`, so any `border-style` binding fails `validateManifest`.
- **Fix:** Add `"part"` to `slots.items.required` in `spec/manifest.schema.json` (and make `part: string` required in `manifest.ts:62`), and either remove `"border-style"` from `PROPERTY_KINDS`/`PROPERTY_TOKEN_TYPES`/`manifest.schema.json:161` or add `"strokeStyle"` to `tokens.schema.json` and `tokens-css.ts`.

### 27. `generator/design-md.ts` prose contradicts output (`linear()` vs `cubic-bezier()`), assumes `ref.font.family.sans`, and `tokens-css.ts` does not guard dot/hyphen collisions at runtime
- **Severity:** minor
- **Location:** `generator/design-md.ts:49,96,131,248`, `generator/contract/tokens.ts:28-32`, `generator/tokens-css.ts:16-20,58-66`
- **What is wrong:**
  1. `generator/design-md.ts:248` writes prose saying `"each spring-* entry gives its settle time and a sampled linear() easing"`, contradicting lines 49 & 96 where `springToMotion` emits `cubic-bezier(...)`.
  2. `generator/design-md.ts:131` unconditionally calls `resolve("ref.font.family.sans")`, which throws on any valid `tokens.json` lacking that path because `REQUIRED_REF_TOKENS` (`generator/contract/tokens.ts:28-32`) does not require `ref.font.family.sans`.
  3. `generator/tokens-css.ts:16-20` maps `.` to `-`, while DTCG names allow `-` (e.g. `a.b-c` and `a.b.c` both become `--a-b-c`). Only `test/scoring-spec.test.ts:178-186` checks collisions on `tokens.example.json`; `tokensToCss()` itself does not throw on a collision from an extracted site.
- **Fix:** Update `design-md.ts:248` to say `fitted cubic-bezier() easing`; add `"ref.font.family.sans"` to `REQUIRED_REF_TOKENS` in `tokens.ts:28` (or fall back in `design-md.ts:131`); assert uniqueness of `cssVarName(path)` per mode inside `tokensToCss()`.

---

## Part 4: View on the Open Conflict (5% Fidelity Limit vs `green-grow-2px` at 5.20%)

**Recommendation: Do NOT raise the whole-tile `pixelmatch` limit to 7%. Instead, keep 5% as the ceiling (after fixing the `green-grow-2px` fixture bug) OR — strongly preferred for piece 5/8 — switch G5 from whole-tile `pixelmatch` to per-instance fidelity + all-instance invariants.**

Why raising the whole-tile limit to 7% is the wrong move:
1. **The 5.20% figure is an artifact of a broken fixture (Finding 25).** `green-grow-2px/after.css` actually grew `md` buttons by **4 px** (`36 → 40px`, tile `1232×84 → 1232×88`) and `sm` buttons by **8 px** (`32 → 40px`) using an off-scale literal `9px`, and `padTo()` (`calibrate-fidelity.ts:82`) padded the baseline at the bottom, shifting every bottom edge by 4 px and every label glyph bitmap by 2 px. True 2 px growth (`padding-block: var(--component-button-padding-block-md)` = 8px on `md`, `var(--ref-space-1)` = 4px on `sm`) will measure well under 5%, and a proper `height → min-height` fix changes only `0.14%` (`fidelity-calibration.json:104`).
2. **Raising the whole-tile limit to 7% widens an existing exploit (Finding 14).** In a 9-button strip (`1232×84`), a single button is ~4.5–5% of the tile. At 7%, a fixer can completely restyle or strip an entire non-primary variant (`.danger` or `.secondary`) — or even two `.sm` variants — and stay under the pixel cap.
3. **Whole-tile `pixelmatch` % is structurally noisy across different components:**
   - **Whitespace dilution:** Sparse tiles (`Switch`, `Checkbox`, `Badge`) have mostly empty canvas, so ruining every instance changes a small % of the tile; dense tiles (`Table`, `Card`) have little canvas, so a harmless 1 px row shift cascades across rows and exceeds 10–15%.
   - **Flex-wrap cliffs:** In `fidelity-calibration.json:141,150`, `red-label-size-up` (9.81%) and `red-padding-doubled` (14.25%) only crossed 9% because one button wrapped onto a second row (`84px → 132/136px`). A valid fix that widens one showcase button by 4 px and triggers a wrap will jump straight from ~1% to ~15% and false-fail even at 7%.

**Recommended alternative measure (small code change, eliminates every flaw above):**
1. **Expand `fidelity.invariants` to every showcase instance at Rest** (not just the primary default), checking all 4 border sides/corners plus `font-size` and `font-weight` (with the per-property H4/H5 repair exemption from Finding 14). That catches `red-fill-shifted`, `red-radius-zero`, `red-serif`, `red-label-size-up`, and single-variant sabotage deterministically without relying on pixel diff at all.
2. **Replace whole-tile `pixelmatch` with per-instance center-aligned `pixelmatch` + bounding-box delta** (when Rest was passing):
   - Crop each `[data-component]` instance at Rest before and after, pad the smaller crop **symmetrically (centered)** to `max(w1, w2) × max(h1, h2)` with the canvas color, and run `pixelmatch` (`threshold: 0.15, includeAA: false`).
   - Require every instance to satisfy: `|Δheight| <= 2 px` (or `<= 8%`), `|Δwidth| <= 4 px` (or `<= 8%`), AND per-instance changed share `<= 12%` (calibrate in piece 5 against the real 10 components).
   - Center-aligned per-instance comparison removes flex-wrap cliffs, removes whitespace dilution between `Switch` and `Table`, prevents a fixer from hiding a ruined `.danger` button inside a 9-instance average, and lets a genuine 2 px symmetric height change pass without letting doubled padding (`+32px` width) or stripped fills (~90% of instance pixels) slip through.
3. **Fallback if keeping whole-tile `pixelmatch` for piece 3/5 speed:** Keep the cap at **5%** (not 7%), fix `green-grow-2px` to true 2 px growth with valid tokens, and still ship the all-instance invariants (`font-size`, `font-weight`, all 4 sides/corners) + H4/H5 repair exemption.

---

## Checked and Found Correct

- **H1 Reflow threshold (`failAtOrAbovePx: 1`, `spec/scoring.json:148`):** Matches WCAG 2.2 SC 1.4.10 (no horizontal scrolling at 320 CSS px); checking all columns and exempting `[data-scroll-container]` for data tables matches SC 1.4.10's 2D-layout exception.
- **H2 subpixel clip tolerance (`clipFailAtOrAbovePx: 3`, `spec/scoring.json:163`):** Defensible accommodation for Chromium integer `scrollWidth`/`clientWidth` rounding noise (1–2 px on healthy elements) and accurately exercised by `H2/green-subpixel-noise`.
- **H3 Overlap threshold (`failAbovePx2: 4`, `spec/scoring.json:180`) and exclusions (`178`):** Exempting ancestor/descendant pairs and open `[data-overlay]` popups over background controls is well-reasoned and matches `H3/green-open-popup-over-controls` and `H3/green-overlap-at-threshold` (`2 × 2 = 4 px²`).
- **H4 contrast ratios (`4.5:1` normal, `3.0:1` large, unrounded; `24px` = `18pt`, bold `>= 700`; `spec/scoring.json:190-194`):** Exact WCAG 2.2 SC 1.4.3 Level AA values; disabled exemption aligns with SC 1.4.3's inactive-component exemption. Verified all H4 fixture color math:
  - `H4/red-dark-badge-fill`: `#b42318` on `#f4c7c3` = **4.32:1** (`< 4.5:1`, genuinely red).
  - `H4/green-large-text`: `#8a8a94` on `#ffffff` at 24px = **3.42:1** (`>= 3.0:1`, genuinely green).
  - `H4/red-muted-text`: `#8a8a94` on `#ffffff` at 14px = **3.42:1** (`< 4.5:1`, genuinely red).
  - `H4/green-muted-text`: `#636370` on `#ffffff` at 14px = **5.92:1** (`>= 4.5:1`, genuinely green).
  - `H4/red-alpha-composited`: `#555555` on 50% black over white (`#808080`) = **1.89:1** (`< 4.5:1`, genuinely red).
- **H5 contrast ratio (`3.0:1`, `spec/scoring.json:210`) & disabled/fill exemptions (`213-214`):** Ratio matches WCAG 2.2 SC 1.4.11; exempting disabled controls and controls whose own fill already reaches `3:1` against the outside matches Understanding SC 1.4.11. Verified fixture math: `#8a8a94`/`#fff` = **3.42:1** (green), `#dcdce0`/`#fff` = **1.37:1** (red), `#2a2a30`/`#121216` = **1.31:1** (red).
- **H6 bitmap area (`perimeter × 1 px`, `3.0:1` rest-vs-focus; `spec/scoring.json:226-227`):** Choosing half of SC 2.4.13's `2 px` perimeter is justified for Level AA (SC 2.4.13 is AAA; a solid 1 px high-contrast ring passes AA SC 2.4.7 + SC 1.4.11 while a 1 px dot fails). Verified fixture math: `#2457d6`/`#fff` = **6.16:1** (green), `#dcdce0`/`#fff` = **1.37:1** (red).
- **H7 target size (`24 × 24 CSS px`), spacing circle geometry (`24 px` diameter centered on bounding box), and non-exemption of disabled controls (`spec/scoring.json:240-246`):** Accurately reflects WCAG 2.2 SC 2.5.8 Level AA normative text (subject to Finding 6's showcase-tile carve-out).
- **H8 Accessible name (`SC 4.1.2`, `SC 2.5.3`) and H9 Main landmark (`WAI-ARIA 1.2`):** Correctly classified as build-time checks (since CSS-only fixers cannot repair missing ARIA names or duplicate `<main>`), with accurate "contains visible label" SC 2.5.3 semantics.
- **200% zoom (`640 × 400`, `spec/scoring.json:31-42`):** Honestly scoped as page-zoom pressure per SC 1.4.4 (Technique G142) without falsely claiming `px`-vs-`rem` text-only zoom coverage.
- **Fidelity baseline stability (`spec/scoring.json:348,473`):** Not updating the Rest baseline after patches when Rest was already passing prevents multi-round "boiling the frog" pixel drift across rounds 1–4.
- **T1 color exclusion (`spec/scoring.json:590-593`) and CIEDE2000 choice (`584-588`):** Leaving rendered `color-mix()` state-layer colors out of T1 avoids false positives on hover/pressed tiles while leaving color literals to T2/AC8; fixing ΔE to CIEDE2000 removes formula ambiguity.
- **DTCG 2025.10 tokens contract (`spec/tokens.schema.json`, `generator/contract/tokens.ts`, `generator/tokens-css.ts`):** Value-object schemas (`oklch` + 6-digit hex within 1.5/255 per channel, `{value, unit}` dimensions/durations), alias cycle/type checks, provenance `reason_kind` enforcement (preventing `vision-read` from being labeled `measured`), and mode-less `--semantic-*` CSS custom property naming in `tokens-css.ts` are clean and well-tested.
- **G1 exact-once hunk application (`engine/src/gate/decide.ts:8-17`) and G4 unhealed-screen scoping + global green-lock (`decide.ts:36-45`):** The core wave-scoping model (allowing Wave 1 component fixes that temporarily perturb an unhealed failing Wave 3 screen while globally locking every green tile) is sound and prevents Wave-1 deadlocks (subject to Findings 15 & 16).
- **Determinism & probe setup (`spec/scoring.json:117-125`):** `reducedMotion: "reduce"`, `0s` transition/animation probe stylesheet, `requestAnimationFrame` + `document.fonts.ready` settling, and DSF 1 are well-specified for repeatable scoring.
