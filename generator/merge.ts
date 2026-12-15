// Merge route (stretch 4): several sources into one system, with every token
// saying which source it came from.
//
// The rule is the same one the normalizer uses everywhere: the value with the
// strongest evidence wins. Each candidate token carries provenance entries with
// a confidence; the merged token takes the value whose best confidence is
// highest, keeps that provenance, and records the other sources it was chosen
// over. A tie goes to the earlier source, so the result is deterministic.

export type TokenDoc = Record<string, unknown>;

type Provenance = { source?: string; method?: string; evidence?: string; confidence?: number };
type TokenNode = { $value: unknown; $type?: string; $description?: string; $extensions?: Record<string, { provenance?: Provenance[]; reason_kind?: string; [k: string]: unknown }> };

const EXT = "com.justinperea.dextractor";

export function isTokenNode(n: unknown): n is TokenNode {
  return !!n && typeof n === "object" && "$value" in (n as Record<string, unknown>);
}

export function walkTokens(node: unknown, path: string[], out: { path: string; token: TokenNode }[]): void {
  if (!node || typeof node !== "object") return;
  if (isTokenNode(node)) { out.push({ path: path.join("."), token: node }); return; }
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k.startsWith("$")) continue;
    walkTokens(v, [...path, k], out);
  }
}

/** The strongest evidence a token carries, 0 when it carries none. */
export function confidenceOf(token: TokenNode): number {
  const prov = token.$extensions?.[EXT]?.provenance ?? [];
  return prov.reduce((best, p) => Math.max(best, typeof p.confidence === "number" ? p.confidence : 0), 0);
}

function setPath(doc: TokenDoc, path: string, value: unknown): void {
  const parts = path.split(".");
  let node = doc as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) {
    node[part] ??= {};
    node = node[part] as Record<string, unknown>;
  }
  node[parts[parts.length - 1]] = value;
}

export type MergeResult = {
  tokens: TokenDoc;
  chosen: { path: string; source: string; confidence: number; alternatives: { source: string; confidence: number }[] }[];
};

export function mergeTokenDocs(sources: { id: string; doc: TokenDoc }[]): MergeResult {
  const perSource = sources.map((s) => {
    const flat: { path: string; token: TokenNode }[] = [];
    walkTokens(s.doc, [], flat);
    return { id: s.id, flat: new Map(flat.map((f) => [f.path, f.token])) };
  });

  const paths = new Set<string>();
  for (const s of perSource) for (const p of s.flat.keys()) paths.add(p);

  const merged: TokenDoc = {};
  const chosen: MergeResult["chosen"] = [];
  for (const path of [...paths].sort()) {
    const candidates = perSource
      .map((s) => ({ source: s.id, token: s.flat.get(path), confidence: s.flat.get(path) ? confidenceOf(s.flat.get(path)!) : -1 }))
      .filter((c) => c.token);
    if (!candidates.length) continue;
    // Highest confidence wins; a tie keeps the earlier source.
    const winner = candidates.reduce((best, c) => (c.confidence > best.confidence ? c : best), candidates[0]);
    const token = structuredClone(winner.token!) as TokenNode;
    token.$extensions ??= {};
    const ext = (token.$extensions[EXT] ??= {});
    ext.merged_from = candidates.map((c) => c.source);
    ext.chosen_source = winner.source;
    setPath(merged, path, token);
    chosen.push({
      path,
      source: winner.source,
      confidence: winner.confidence,
      alternatives: candidates.filter((c) => c.source !== winner.source).map((c) => ({ source: c.source, confidence: c.confidence })),
    });
  }
  return { tokens: merged, chosen };
}
