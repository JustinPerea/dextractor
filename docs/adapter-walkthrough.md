# Bring your own components: the adapter walkthrough

Dextractor scores ten fixed rows on its grid (Button, TextField, Select, Checkbox, Switch, Tabs, Badge, Card, Table, EmptyState). There are two ways to put your own code in them.

## A. Your own look file

If your component already follows our part classes (the CSS module of one generated row, or one of your own written against it), copy it into a folder named after the row and score it:

```sh
npm run adapter -- score path/to/repo Button     # scores Button/look.module.css from that folder on the 85 tiles
npm run adapter -- pr OWNER/REPO --branch heal-button --title "Heal: Button look file"
```

`score` copies the file into the library, reloads the engine and prints the row's failing tiles. `pr` commits the healed library file to a branch of your repository and opens a pull request with `gh`.

## B. Mount an outside library

If your library has its own components, classes and CSS, mount it under the adapter contract. Three are written (Mantine, Radix Themes, Chakra UI); the contract is the same for all of them, and a new one is four small files under `app/src/adapters/<lib>/`:

1. **`adapter.json`**: the library's name, package, version, licence and homepage, and which of our rows it fills:
   ```json
   { "library": "rc-switch", "package": "rc-switch", "version": "4.1.0", "license": "MIT",
     "rows": { "Switch": "Switch" } }
   ```
2. **`shared.tsx`**: the library's CSS imports, any provider, and the token bridge (for libraries with CSS variables, map the library's variables onto `--adapter-*` names, which the look files define from the reference's tokens).
3. **`<Row>/function.tsx`**: the same exports as our row (`export type <Row>Props`, `export function <Row>`), with `data-component="<Row>"` on the root and `data-part` / `data-slot` on the parts the probes measure (put them on the library's own elements through `className` and any prop pass-through it has).
4. **`<Row>/look.module.css`**: a local class for each element the heal may patch, attached through `className`. The gate's anti-cheat rules apply to this file as to every look file: only tokens, no literals, no library-generated class names, no doubled selectors.

Then:

```sh
npm run adapter -- mount rcswitch        # copies the row into the library and rewrites its ../shared import
npm run engine:full & npm run dev &      # or npm run demo for both on their own ports
curl -s -X POST localhost:4317/reload    # the engine re-reads the look files
curl -s -X POST -H 'content-type: application/json' -d '{}' localhost:4317/tool/run_grid
npm run adapter -- unmount               # regenerates our own rows
```

`test/adapter-contract.test.ts` checks every mapped row: same exports as ours, a `data-component` mark, and an AC11-clean look file.

## Worked example: rc-switch (MIT, 4.1.0) in the Switch row

`rc-switch` is a small public MIT React switch with plain CSS classes (`rc-switch`, `rc-switch-checked`), 1.7 MB unpacked, React 19 compatible. It is the sample this walkthrough was checked on, from a fresh clone of the public repository (`npm run check:walkthrough`).

1. `npm install rc-switch@4.1.0`.
2. Write `app/src/adapters/rcswitch/` (four files, as above). The whole adapter is about 60 lines: `shared.tsx` imports `rc-switch/assets/index.css`; `Switch/function.tsx` renders `<RcSwitch className={styles.track} {...part("track", "track")} />` inside our label with `data-component="Switch"`; `look.module.css` has `.root`, `.track`, `.label`.
3. `npm run adapter -- mount rcswitch` prints `adapter: mounted rc-switch 4.1.0 into 1 rows: Switch`.
4. Score it against justinperea.com's tokens: the Switch row fails at 42 on six columns and 12 at 200% zoom, because rc-switch paints with literals and its own scale: a 44 × 22 px track (hit target), no focus indicator, Arial at 13.33 px. The settings screen that embeds Switch picks up 2.
5. Heal through the gate: one fixer, two accepted patches (4 refused along the way), on `.track`: `min-width`/`min-height: var(--ref-space-6)`, the reference font, size and line height, and a focus ring on the button's real and forced focus states. `outline` longhand was needed because rc-switch's own rule resets the shorthand. All seven Switch tiles and the settings screen go to 0.
6. The healed file is `spec/fixtures/fixpack-rcswitch/Switch.css`; `npm run check:walkthrough` mounts the adapter, scores the row at 42, submits that file through the gate (accepted) and checks the row at 0, then restores the tree.

The log of the run is `docs/runs/2026-12-15/adapter/rcswitch-walkthrough.json`.

## C. A Storybook story (the generic adapter)

If your components already have Storybook stories, a row can be a story instead of a hand-written wrapper. The adapter is one folder, `app/src/adapters/storybook/`, and it is the same for every library:

1. **Stories** (`stories/<Row>.stories.tsx`): ordinary CSF3 modules (`Meta`, `StoryObj`) importing your components. The story the grid mounts must accept the row's props as args (`label`, `tone`, `size`, `forceState`, `className`, `classNames`, ...), because the adapter passes them straight through.
2. **`adapter.json`**: `"storybook": true`, the mapped rows, and for each row the story file and export:
   ```json
   { "rows": { "Button": "Button" },
     "stories": { "Button": { "file": "stories/Button.stories.tsx", "export": "Rest" } } }
   ```
   A row may also list extra type exports our screens import (`rowTypes`).
3. **`<Row>/look.module.css`**: the same part classes as any adapter, seeded empty. The shared `StoryRow` passes the look file's classes to the story as args: `className` is `.root` (the component's root element) and `classNames` holds the other classes (`.label`, `.track`, ...), which the story forwards to its component's part props. The row's marks (`data-component`, `data-variant`, `data-force-state`) ride in the args too and land on the library's own root element, so the probe and the gate's G5 invariant capture name that element, not a wrapper. The look file is imported last in the generated row, so its single local class comes after the library's stylesheet in the bundle and wins a specificity tie.

Then `npm run adapter -- mount storybook` generates each mapped row's `function.tsx` from `adapter.json` (no hand-written wrapper per row) and copies its look file; `npm run adapter -- unmount` puts our rows back.

The bundled sample kit (`kit/`, MIT, plain CSS with literal values, every selector in `:where()` so it has zero specificity and a look file's single local class wins regardless of stylesheet order) is the worked example: all ten stories (Button, Badge, TextField, Checkbox, Switch, Select, Tabs, Card, Table, EmptyState). `npm run check:storybook` mounts them and scores pass 1: 85 red of 85 — the kit's literals are off the scale (10 px and 18 px padding, 6 px and 10 px gaps, 20 px line-heights, 2 px padding on the badge), its small buttons and its checkbox, switch and table checkboxes are under the 24 px hit target, the focus rings are missing, its help and description text is 3.09:1 on white, and in dark mode its literal text colours sit on the dark tile. Log: `docs/runs/2026-12-16/storybook-pass1.json`.

Healing follows the same gate as any adapter: the ten healed look files are `spec/fixtures/fixpack-storybook/` (one hunk each, tokens only; G5 freezes the kit's Rest colours, type and radius, so the Badge's pill colours and the Card's outline surface stay the kit's and the heal fixes their padding and gaps). The Card is an outlined card (a transparent surface), so in dark mode its title and body move onto semantic tokens with a dark-scoped `:is([data-mode="dark"] *)` rule, and the rows inside it keep the tokens that read on the page's own surface. `npm run demo:storybook` mounts all ten stories, scores pass 1 (85 red), submits the ten files through the gate (10 accepted, 0 refused) and checks all ten rows and both screens at 0: 85 of 85. Log and grid screenshot: `docs/runs/2026-12-16/storybook-heal/`. One gate quirk showed up on the way: AC10's negative-offset test matched the digit in token names (`--ref-space-3`), refusing a legitimate `transform: translateX(var(--ref-space-3))`; `engine/src/anticheat.ts` now strips `var()` names before that test.
