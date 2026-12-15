# Dextractor in 60 seconds

## Run it

```sh
npm install
npx playwright install chromium
npm run demo
```

`npm run demo` starts the app and the full engine on ports of its own and prints the grid page URL. Open it, type any `http(s)` URL whose robots.txt allows a crawl into the Source field, and press Run. The page extracts that site's design system, generates the ten components and two screens, and scores 85 tiles. No keys, no accounts, no model calls.

If you would rather not open a page, `npm run demo:extract` runs the same pipeline headless on a bundled demo site and prints the numbers.

## What to look at

1. **The grid.** Ten components and two screens across seven conditions: rest, 320 px, 200% zoom, long copy, RTL, dark, maximum data. Red tiles carry the rule that failed. The page says how many tiles are green and how many the gate accepted or refused.
2. **A tile.** Hover one to see its score and rules; the preview pane follows the last component a fixer touched.
3. **The heal.** With a Claude Code session attached through `.mcp.json`, the fixer subagents patch the failing look files and every patch goes through the gate. The gate log shows each decision, and the Diff button shows the accepted hunks line by line.

## What is measured, and where the numbers come from

Every value in `tokens.json` carries its reason: `measured` (the extractor saw it), `derived` (computed from measurements), or `default` (a standard fallback). `npm run explain -- component.button.fill.primary` prints the provenance of any token.

The run logs behind the video and the page are in `docs/runs/2026-12-15/`.

## The checks

```sh
npm test                 # 131 tests
npm run check:fixtures   # every red rule fixture fails and every green one passes
npm run check:screens    # the two screens use only library parts
npm run check:motion     # transitions name the motion tokens, not literals
npm run check:roundtrip  # the MCP adapter reaches the engine
```

## Limits a judge should know

- Extraction needs network access to the site you type; the bundled demo site in `npm run demo:extract` does not.
- The heal needs a Claude Code session with the MCP server registered, because the fixers are Claude Code subagents. Without one, the grid still extracts and scores.
- A brand-guide PDF is a source too: `npm run extract:pdf -- spec/fixtures/brand-guide/brand-guide.pdf brand-guide`, then build and score it like any extraction.
- A screen recording is a source: `npm run extract:video -- spec/fixtures/mood-board/mood-board.mp4 mood-board-video` takes colours from six keyframes and the transition from the clip.
- A vision pass can fill what a picture abstains on: pass `--vision extractions/stripe/vision.json` to `extract:image` and the type scale, radii and spacing rhythm become inferred tokens at 0.45 confidence instead of defaults.
- A screenshot or mood board is a source: `npm run extract:image -- spec/fixtures/mood-board/mood-board.png mood-board`. Colours are measured from the pixels; type, spacing and radii cannot be, so they abstain and the tokens say default.
- Several sources merge into one system: `npm run merge:tokens -- merged stripe mood-board` writes every token with the source it came from (`chosen_source`, `merged_from`).
- A design-token JSON export is a third source: `npm run extract:tokens -- spec/fixtures/tokens-source/design-tokens.json token-source`, then build and score it like any extraction. A clean export passes the grid at pass 1, which is the right answer for a clean source.
- Motion is measured from a recording: `npm run record:motion` writes `footage/raw/motion-harness.mp4`, `npm run extract:motion -- footage/raw/motion-harness.mp4 motion-demo` measures its duration and easing, and passing `--motion extractions/motion-demo/motion.json` to an extraction puts those values in the tokens. The image and Figma sources are not shipped.
