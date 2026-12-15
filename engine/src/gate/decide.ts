// Pure parts of the gate (plan 3.8; spec/scoring.json gate.order), written in
// piece 2 so the G1 and G4 fixtures are executable. The engine's full gate
// (anti-cheat, Vite build, re-probe, fidelity, revert) arrives in piece 8.

export type Hunk = { old: string; new: string; reason: string };

/** G1: apply hunks in order; each old text must occur exactly once in the file as it stands. */
export function applyHunks(source: string, hunks: Hunk[]): { ok: true; result: string } | { ok: false; reason: string } {
  // An empty patch list (or an empty `old`) is never a real patch; refuse it
  // before a build and re-probe are spent, instead of letting G4 reject it later.
  if (hunks.length === 0) return { ok: false, reason: "HUNK_EMPTY" };
  let text = source;
  for (const h of hunks) {
    if (h.old === "") return { ok: false, reason: "HUNK_EMPTY" };
    const first = text.indexOf(h.old);
    if (first === -1) return { ok: false, reason: "HUNK_NOT_FOUND" };
    if (text.indexOf(h.old, first + 1) !== -1) return { ok: false, reason: "HUNK_NOT_UNIQUE" };
    text = text.slice(0, first) + h.new + text.slice(first + h.old.length);
  }
  return { ok: true, result: text };
}

/**
 * A tile's score, as the spec's scalar `10 x hard + soft`, or with the
 * breakdown the engine now passes: hard and soft counts and the per-rule hard
 * counts. The breakdown is what lets G4 refuse a patch that trades soft fixes
 * for a new hard WCAG failure (the score can fall while a hard rule rises).
 */
export type TileScore = number | { hard: number; soft: number; rules?: Record<string, number> };
export type TileScores = Record<string, TileScore>;

export type TileGateInput = {
  patchedRow: string;
  containedBy: Record<string, string[]>;
  /** Optional row normalization, e.g. { "orders-empty": "orders" }. */
  rowAliases?: Record<string, string>;
  before: TileScores;
  after: TileScores;
  /**
   * Tiles the engine was expected to re-probe. Every one must appear in
   * `after`; a missing tile is a refusal, never silently treated as unchanged.
   * Omit it in fixtures that carry a complete before/after pair.
   */
  expected?: string[];
};

const scalar = (s: TileScore): number => (typeof s === "number" ? s : 10 * s.hard + s.soft);
const hardCount = (s: TileScore): number | null => (typeof s === "number" ? null : s.hard);
const hardByRule = (s: TileScore): Record<string, number> | null => (typeof s === "number" ? null : (s.rules ?? null));

/**
 * G4: no tile of the patched component or of a composite containing it may
 * rise, no hard rule's count may rise on a scoped tile even when the total
 * score falls, no green tile anywhere may turn non-green, every expected tile
 * must be present, and at least one scoped tile must fall.
 */
export function tileGate(input: TileGateInput): { accept: true } | { accept: false; reason: string } {
  const aliases = input.rowAliases ?? {};
  const rowOf = (tile: string) => {
    const row = tile.split("@")[0];
    return (aliases[row] ?? row).toLowerCase();
  };
  const own = new Set([input.patchedRow, ...(input.containedBy[input.patchedRow] ?? [])].map((r) => r.toLowerCase()));
  const after = (t: string): TileScore | undefined => input.after[t] ?? input.before[t];
  const tiles = Object.keys(input.before);
  const scoped = tiles.filter((t) => own.has(rowOf(t)));

  // Missing tiles: a probe that dropped an affected tile must not pass.
  for (const t of input.expected ?? []) {
    if (!(t in input.after)) return { accept: false, reason: `MISSING_TILE: ${t}` };
  }

  // Scoped tiles may not rise in total score, and no hard rule's count may rise.
  for (const t of scoped) {
    const b = input.before[t];
    const a = after(t)!;
    if (scalar(a) > scalar(b)) return { accept: false, reason: `TILE_WORSE: ${t} ${scalar(b)}→${scalar(a)}` };
    const hb = hardCount(b);
    const ha = hardCount(a);
    if (hb !== null && ha !== null && ha > hb) return { accept: false, reason: `HARD_RULE_WORSE: ${t} hard ${hb}→${ha}` };
    const rb = hardByRule(b);
    const ra = hardByRule(a);
    if (rb && ra) {
      for (const rule of Object.keys(ra)) {
        const before = rb[rule] ?? 0;
        if (ra[rule] > before) return { accept: false, reason: `HARD_RULE_WORSE: ${t} ${rule} ${before}→${ra[rule]}` };
      }
    }
  }

  // Green lock, anywhere in the grid.
  for (const t of tiles) {
    const a = after(t)!;
    if (scalar(input.before[t]) === 0 && scalar(a) !== 0) return { accept: false, reason: `GREEN_LOCK: ${t}` };
  }

  if (!scoped.some((t) => scalar(after(t)!) < scalar(input.before[t]))) return { accept: false, reason: "NO_IMPROVEMENT" };
  return { accept: true };
}
