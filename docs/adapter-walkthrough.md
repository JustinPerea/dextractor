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
