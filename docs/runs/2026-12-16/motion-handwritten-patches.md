# Hand-written motion patches (round 54), kept apart from the model's patches

The motion column (round 53) added rules M1 (motion off the token) and M2 (reduced motion). Model patches came from live heal rounds under nexus claude with the author's key (`heal:live`, recorded in `heal-live.json`, `heal-live-mantine.json` and the fixpack files they saved). Where a third-party library's own transitions could not be reached by a model patch, the hunks below were written by hand. They went through the same gate (`submit_patch`, with the same M1/M2 rules, anti-cheat and tile recheck) and each carries a `/* Hand-written motion patch (round 54, not a model patch): ... */` comment at the end of its fixpack file. No figure in this repository counts them as model patches.

## Adapter change that made the look files win (Mantine)

`@mantine/core` stylesheets are imported in their `.layer.css` form inside `@layer mantine`, so an unlayered look-file class already beats them; what the adapter did not do was put a look class on the elements that transition. Three Mantine rows now map the element Mantine animates to a look class (recorded as an adapter change):

- `app/src/adapters/mantine/Button/function.tsx`: `classNames.inner` → `styles.inner` (Mantine's inner span, `transition: transform 150ms ease, opacity 100ms ease` in its stylesheet).
- `app/src/adapters/mantine/Checkbox/function.tsx`: `classNames.icon` → `styles.icon` (Mantine's icon span, `transition: transform 100ms ease, opacity 100ms ease`).
- `app/src/adapters/mantine/Select/function.tsx`: `scrollAreaProps={{ classNames: { thumb: styles.thumb } }}` (the dropdown's scrollbar thumb, `transition: background-color 150ms ease`).

No library stylesheet was removed or un-imported; Mantine's own rules still load and still apply to every element a look file does not override.

## Hand-written hunks (all accepted through the gate)

| Fixpack file | Rule added | Why by hand |
| --- | --- | --- |
| `spec/fixtures/fixpack-mantine/Button.css` | `.inner` transition on the motion tokens; `none` under reduced motion | The adapter now maps Mantine's inner span to `.inner`; the model's round did not know that class. |
| `spec/fixtures/fixpack-mantine/Checkbox.css` | `.icon` transition on the motion tokens; `none` under reduced motion | Same, for Mantine's icon span. |
| `spec/fixtures/fixpack-mantine/Select.css` | `.thumb` transition on the motion tokens; `none` under reduced motion | Same, for the dropdown's scrollbar thumb. |
| `spec/fixtures/fixpack-chakra/Button.css` | `.root` transition on the motion tokens; `none` under reduced motion | Chakra's layered recipe transitions `background-color 200ms ease` on the button root; the look class is already on that element, so an unlayered rule wins. |
| `spec/fixtures/fixpack-chakra/Switch.css` | `.track` and `.thumb` transitions on the motion tokens; `none` under reduced motion | Chakra's Switch recipe transitions the track (`background`, cubic-bezier(0.4, 0, 0.2, 1)) and the thumb (`translate`, ease). |
| `spec/fixtures/fixpack-chakra/Select.css` | `.popup` keeps Chakra's `slide-from-top` keyframes on the motion tokens; `animation: none` under reduced motion | Chakra's popup slides in with its own 150ms ease animation. |
| `spec/fixtures/fixpack-rcswitch/Switch.css` | `.track[data-part]` transition on the motion tokens; `none` under reduced motion | rc-switch's own stylesheet transitions `all` for 0.3s with its own curve; its single class outranked the look class, so the selector adds the adapter's `data-part` mark (still anchored under the local class). |

The Mantine live-accepted files (`Checkbox.css`, `Select.css`, `Switch.css`, `TextField.css`) came from the model round recorded in `heal-live-mantine.json` and are not hand-written; the hand-written hunks were appended after them.

## Motion tiles that stay red after a fair attempt

- **Mantine `Button@motion` (12):** Mantine's Button loader span animates through Mantine's own `Transition` component with an inline style (`duration: 150`, easing `ease`). An inline style cannot be overridden by a look-file class without `!important`, which the gate forbids (AC), and Mantine exposes no prop for that wrapper's transition. Left red; not waived.
- **Radix `Button@motion` (12):** Radix's Button loading spinner leaves (`rt-SpinnerLeaf`, 800ms fade) are Radix-internal elements the adapter cannot put a look class on. Left red.
- **Radix `Switch@motion` (43) and `settings@motion` (15):** Radix's Switch thumb (`rt-SwitchThumb`, `transform 140ms cubic-bezier(0.45, 0.05, 0.55, 0.95)`) is rendered by Radix internally; its API has no class hook for the thumb, and a look file may not name a library class. Left red.
- **Chakra `Button@motion` (12):** Chakra's Button loading spinner (`chakra-spinner`, 500ms spin) is Chakra-internal. Left red.
- **rc-switch `Switch@motion` (96) and `settings@motion` (24):** rc-switch's inner spans (`rc-switch-inner-checked`, `rc-switch-inner-unchecked`, `transition: left 0.3s`) are rc-switch's own elements with no hook for a look class. Left red. (The other red motion tiles in the rc-switch demo — `Tabs@motion`, `orders@motion`, `Checkbox@motion` — are the library's pass-1 rows, which that demo does not heal.)
