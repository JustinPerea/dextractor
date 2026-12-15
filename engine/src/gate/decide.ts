// Pure parts of the gate (plan 3.8; spec/scoring.json gate.order), written in
// piece 2 so the G1 and G4 fixtures are executable. The engine's full gate
// (anti-cheat, Vite build, re-probe, fidelity, revert) arrives in piece 8.

export type Hunk = { old: string; new: string; reason: string };

/** G1: apply hunks in order; each old text must occur exactly once in the file as it stands. */
export function applyHunks(source: string, hunks: Hunk[]): { ok: true; result: string } | { ok: false; reason: string } {
  let text = source;
  for (const h of hunks) {
    const first = text.indexOf(h.old);
    if (first === -1) return { ok: false, reason: "HUNK_NOT_FOUND" };
    if (text.indexOf(h.old, first + 1) !== -1) return { ok: false, reason: "HUNK_NOT_UNIQUE" };
    text = text.slice(0, first) + h.new + text.slice(first + h.old.length);
  }
  return { ok: true, result: text };
}

export type TileScores = Record<string, number>;

export type TileGateInput = {
  patchedRow: string;
  containedBy: Record<string, string[]>;
  before: TileScores;
  after: TileScores;
};

const rowOf = (tile: string) => tile.split("@")[0];

/**
 * G4: no tile of the patched component or of a composite containing it may
 * rise, no green tile anywhere may turn non-green, and at least one of the
 * component's or composites' tiles must fall. Tiles missing from `after`
 * are unchanged.
 */
export function tileGate(input: TileGateInput): { accept: true } | { accept: false; reason: string } {
  const own = new Set([input.patchedRow, ...(input.containedBy[input.patchedRow] ?? [])].map((r) => r.toLowerCase()));
  const after = (t: string) => input.after[t] ?? input.before[t];
  const tiles = Object.keys(input.before);
  const scoped = tiles.filter((t) => own.has(rowOf(t)));

  for (const t of scoped) if (after(t) > input.before[t]) return { accept: false, reason: `TILE_WORSE: ${t} ${input.before[t]}→${after(t)}` };
  for (const t of tiles) if (input.before[t] === 0 && after(t) !== 0) return { accept: false, reason: `GREEN_LOCK: ${t}` };
  if (!scoped.some((t) => after(t) < input.before[t])) return { accept: false, reason: "NO_IMPROVEMENT" };
  return { accept: true };
}
