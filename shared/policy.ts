// policy.json: intentional deviations a team accepts.
//
// A waiver never hides a finding. A tile whose findings are all covered by an
// accepted entry is shown as accepted (with the reason) instead of red, and is
// never counted green; a tile with even one uncovered finding stays red.

export type PolicyEntry = {
  component: string;
  rules: string[];
  properties?: string[];
  reason: string;
  decidedBy?: string;
  decidedOn?: string;
};

export type Policy = { version: number; accepted: PolicyEntry[] };

export type PolicyFinding = { rule: string; component?: string; property?: string; message?: string };

export type PolicyVerdict =
  | { accepted: true; reason: string; entries: PolicyEntry[]; covered: PolicyFinding[] }
  | { accepted: false; uncovered: PolicyFinding[] };

const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Problems with a policy object, each a short sentence; empty when valid. */
export function validatePolicy(doc: unknown): string[] {
  const out: string[] = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return ["policy must be a JSON object"];
  const d = doc as Record<string, unknown>;
  if (d.version !== 1) out.push("version must be 1");
  if (!Array.isArray(d.accepted)) {
    out.push("accepted must be an array");
    return out;
  }
  d.accepted.forEach((raw, i) => {
    const at = `accepted[${i}]`;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { out.push(`${at} must be an object`); return; }
    const e = raw as Record<string, unknown>;
    if (!isStr(e.component)) out.push(`${at}.component must be a component name`);
    if (!Array.isArray(e.rules) || !e.rules.length || !e.rules.every(isStr)) out.push(`${at}.rules must be a non-empty array of rule ids (for example "T1")`);
    if (e.properties !== undefined && (!Array.isArray(e.properties) || !e.properties.every(isStr))) out.push(`${at}.properties must be an array of property names when present`);
    if (!isStr(e.reason)) out.push(`${at}.reason must say why the deviation is accepted`);
    if (e.decidedBy !== undefined && !isStr(e.decidedBy)) out.push(`${at}.decidedBy must be a non-empty string when present`);
    if (e.decidedOn !== undefined && !isStr(e.decidedOn)) out.push(`${at}.decidedOn must be a non-empty string when present`);
  });
  return out;
}

export function parsePolicy(text: string): Policy {
  let doc: unknown;
  try { doc = JSON.parse(text); } catch (err) { throw new Error(`policy.json is not valid JSON: ${(err as Error).message}`); }
  const problems = validatePolicy(doc);
  if (problems.length) throw new Error(`policy.json is invalid: ${problems.join("; ")}`);
  return doc as Policy;
}

/** The accepted entries, or an empty policy when the file is absent. */
export function emptyPolicy(): Policy {
  return { version: 1, accepted: [] };
}

function entryCovers(entry: PolicyEntry, f: PolicyFinding): boolean {
  if (!f.component || entry.component !== f.component) return false;
  if (!entry.rules.includes(f.rule)) return false;
  if (entry.properties && !entry.properties.includes(f.property ?? "")) return false;
  return true;
}

/** Whether every finding of a tile is covered by the policy. */
export function verdictOf(policy: Policy | null, findings: PolicyFinding[]): PolicyVerdict {
  if (!policy || !findings.length) return { accepted: false, uncovered: findings };
  const entries: PolicyEntry[] = [];
  const uncovered: PolicyFinding[] = [];
  for (const f of findings) {
    const hit = policy.accepted.find((e) => entryCovers(e, f));
    if (hit) { if (!entries.includes(hit)) entries.push(hit); } else uncovered.push(f);
  }
  if (uncovered.length || !entries.length) return { accepted: false, uncovered };
  const reasons = [...new Set(entries.map((e) => e.reason))];
  return { accepted: true, reason: reasons.join(" "), entries, covered: findings };
}
