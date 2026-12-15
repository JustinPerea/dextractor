# spec

The contract (piece 2). The engine, the generator and the scorer build against these files, and each file is tested by `npm test`.

| File | What it is | Checked by |
|---|---|---|
| `tokens.schema.json` | JSON Schema (2020-12) for `tokens.json`: a stricter profile of DTCG 2025.10 with value objects, oklch colors with a hex fallback, and provenance on every token | `generator/contract/tokens.ts`, `test/tokens-contract.test.ts` |
| `manifest.schema.json` | JSON Schema for each component's `component.json`: function, quanta, slots, variants, states, bindings, showcase, reasons | `generator/contract/manifest.ts`, `test/manifest-contract.test.ts` |
| `scoring.json` | The scoring spec: grid, rules H1 to H9, T1, T2 and RTL, score, fidelity, anti-cheat AC1 to AC11, gate G1 to G5, waves, rounds, packet, and the thresholds chosen | `test/scoring-spec.test.ts` |
| `scoring.md` | The same spec in prose, with the per-instance calibration results and the resolved Neon questions | — |
| `fixture.schema.json` | The shape of every `fixtures/**/fixture.json` | `test/scoring-spec.test.ts` |
| `fidelity-calibration.json` | Measured per-instance pixel shares, box deltas and invariant results behind the fidelity limits | written by `npm run calibrate:fidelity -- --write` |
| `examples/tokens.example.json` | Hand-picked example tokens: valid DTCG (also by dembrandt's validator), and every base contrast pair passes | written by `scripts/build-tokens-example.ts` |
| `examples/button.component.json` | A hand-written Button manifest as the generator's first pass would emit it | `test/manifest-contract.test.ts` |
| `fixtures/` | Red and green fixtures: `rules/` (pages and look files), `anticheat/` (before and after CSS), `fidelity/` (Button strip patches), `gate/` (G1, G3, G4 scenarios), `shared/tokens.css` | `test/scoring-spec.test.ts`; run for real by the scorer in piece 7 and the gate in piece 8 |

The DESIGN.md mapper is `generator/design-md.ts`. Its output lints with 0 errors through both `@google/design.md`'s API and its CLI (`test/design-md.test.ts`).
