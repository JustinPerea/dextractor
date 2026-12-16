// Closeness loop helpers (round 57): a Fireworks model proposes token changes
// after a demo screen is scored against the source image; each change is
// applied only if the re-rendered closeness goes up and every measured value
// stays within its pixel tolerance, otherwise it is refused the way the gate
// refuses a patch.

import { differenceCiede2000, parse } from "culori";
import { EXT, flattenTokens, validateTokens, type TokenDoc } from "./contract/tokens.ts";
import { colorValue } from "./normalize.ts";

const de = differenceCiede2000();
const dE = (a: string, b: string) => { try { return de(parse(a)!, parse(b)!); } catch { return Infinity; } };

/** How far a measured (or pixel-inferred) value may move from its measured value. */
export const PIXEL_TOLERANCE = {
  /** CIEDE2000 between the measured colour and the proposed one. */
  colourDeltaE: 2,
  /** Pixels for a measured or inferred dimension (radius, spacing, type size). */
  dimensionPx: 1,
  /** Font weight steps. */
  weight: 100,
  /** Unitless ratios (line height). */
  ratio: 0.05,
};

export type ToleranceViolation = { path: string; why: string };

type AnyToken = { $type: string; $value: any; $description?: string; $extensions?: Record<string, any> };

function extOf(token: AnyToken) {
  return token.$extensions?.[EXT] ?? {};
}

/**
 * Check every measured (and pixel-inferred) value of the original token set
 * against the candidate: colours within deltaE 2, dimensions within 1 px,
 * weights within 100, ratios within 0.05, aliases and other measured values
 * unchanged. Derived and default tokens are free to move.
 */
export function checkMeasuredTolerance(original: TokenDoc, candidate: TokenDoc): { ok: boolean; violations: ToleranceViolation[] } {
  const orig = flattenTokens(original), cand = flattenTokens(candidate);
  const violations: ToleranceViolation[] = [];
  for (const [path, token] of orig) {
    const ext = extOf(token as AnyToken);
    const kind = ext.reason_kind;
    if (kind !== "measured" && kind !== "inferred") continue;
    const other = cand.get(path) as AnyToken | undefined;
    if (!other) { violations.push({ path, why: "token was removed" }); continue; }
    const a = (token as AnyToken).$value, b = other.$value;
    if (typeof a === "string") {
      // an alias: its target is checked on its own; the alias itself must stay
      if (a !== b) violations.push({ path, why: `alias changed from ${a} to ${String(b)}` });
      continue;
    }
    if (a && typeof a === "object" && typeof a.hex === "string") {
      const bh = b && typeof b === "object" ? b.hex : null;
      if (typeof bh !== "string") { violations.push({ path, why: "colour value missing" }); continue; }
      const d = dE(a.hex, bh);
      if (!(d <= PIXEL_TOLERANCE.colourDeltaE)) violations.push({ path, why: `colour moved deltaE ${d.toFixed(2)} (tolerance ${PIXEL_TOLERANCE.colourDeltaE}) from measured ${a.hex}` });
      continue;
    }
    if (a && typeof a === "object" && typeof a.value === "number" && a.unit === "px") {
      const bv = b && typeof b === "object" && b.unit === "px" ? b.value : NaN;
      if (!(Math.abs(bv - a.value) <= PIXEL_TOLERANCE.dimensionPx)) violations.push({ path, why: `dimension moved ${a.value}px -> ${bv}px (tolerance ${PIXEL_TOLERANCE.dimensionPx}px)` });
      continue;
    }
    if (typeof a === "number") {
      if (token.$type === "fontWeight") {
        if (!(typeof b === "number" && Math.abs(b - a) <= PIXEL_TOLERANCE.weight)) violations.push({ path, why: `weight moved ${a} -> ${b} (tolerance ${PIXEL_TOLERANCE.weight})` });
      } else if (!(typeof b === "number" && Math.abs(b - a) <= PIXEL_TOLERANCE.ratio)) violations.push({ path, why: `number moved ${a} -> ${b} (tolerance ${PIXEL_TOLERANCE.ratio})` });
      continue;
    }
    if (JSON.stringify(a) !== JSON.stringify(b)) violations.push({ path, why: `measured value changed (${JSON.stringify(a).slice(0, 40)} -> ${JSON.stringify(b).slice(0, 40)})` });
  }
  return { ok: violations.length === 0, violations };
}

export type TokenChange = { path: string; value: unknown; why?: string };

function findToken(doc: TokenDoc, path: string): AnyToken | null {
  const parts = path.split(".");
  let node: any = doc;
  for (const p of parts) {
    if (!node || typeof node !== "object") return null;
    node = node[p];
  }
  return node && typeof node === "object" && "$value" in node ? (node as AnyToken) : null;
}

/**
 * Apply one proposed token change to a copy of the token document. Only direct
 * values can change: a colour (hex string), a dimension in px (number or
 * "16px"), a number or a font weight. Aliases, families, shadows and unknown
 * paths are refused. The result must pass validateTokens.
 */
export function applyTokenChange(doc: TokenDoc, change: TokenChange): { ok: true; tokens: TokenDoc } | { ok: false; why: string } {
  const path = String(change?.path ?? "");
  if (!path) return { ok: false, why: "missing path" };
  const next = structuredClone(doc) as TokenDoc;
  const token = findToken(next, path);
  if (!token) return { ok: false, why: `unknown token path ${path}` };
  if (typeof token.$value === "string") return { ok: false, why: `${path} is an alias; change the referenced token instead` };
  const type = token.$type;
  const raw = change.value;
  if (type === "color") {
    const hex = typeof raw === "string" ? raw.trim() : raw && typeof raw === "object" && typeof (raw as any).hex === "string" ? String((raw as any).hex).trim() : "";
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return { ok: false, why: `value for ${path} is not a six-digit hex colour` };
    const oldHex = token.$value?.hex;
    token.$value = colorValue(hex.toLowerCase());
    token.$description = `${token.$description ?? ""}`.trim();
    void oldHex;
  } else if (type === "dimension") {
    const v = typeof raw === "number" ? raw : typeof raw === "string" ? parseFloat(raw) : raw && typeof raw === "object" ? Number((raw as any).value) : NaN;
    if (!Number.isFinite(v) || v < 0) return { ok: false, why: `value for ${path} is not a non-negative number of px` };
    if (token.$value?.unit !== "px") return { ok: false, why: `${path} is not a px dimension` };
    token.$value = { value: Math.round(v * 100) / 100, unit: "px" };
  } else if (type === "fontWeight" || type === "number") {
    const v = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(v)) return { ok: false, why: `value for ${path} is not a number` };
    token.$value = v;
  } else {
    return { ok: false, why: `${type} token ${path} cannot be changed by the loop` };
  }
  const check = validateTokens(next);
  if (!check.valid) {
    const why = [...check.schemaErrors, ...check.issues.map((i) => `${i.path}: ${i.rule} ${i.message}`)].slice(0, 3).join("; ");
    return { ok: false, why: `tokens.json would be invalid: ${why}` };
  }
  return { ok: true, tokens: next };
}

/** The direct-value tokens a model may propose changes to, with their provenance. */
export function editableTokens(doc: TokenDoc): { path: string; type: string; value: string; reason: string; tolerance: string }[] {
  const out: { path: string; type: string; value: string; reason: string; tolerance: string }[] = [];
  for (const [path, token] of flattenTokens(doc)) {
    const t = token as AnyToken;
    if (typeof t.$value === "string") continue;
    if (!["color", "dimension", "fontWeight", "number"].includes(t.$type)) continue;
    const ext = extOf(t);
    const reason = String(ext.reason_kind ?? "?");
    const anchored = reason === "measured" || reason === "inferred";
    const tolerance = !anchored ? "free (derived/default)" : t.$type === "color" ? `deltaE <= ${PIXEL_TOLERANCE.colourDeltaE} from the measured value` : t.$type === "dimension" ? `+/- ${PIXEL_TOLERANCE.dimensionPx}px from the measured value` : t.$type === "fontWeight" ? `+/- ${PIXEL_TOLERANCE.weight}` : `+/- ${PIXEL_TOLERANCE.ratio}`;
    const value = t.$type === "color" ? String(t.$value.hex) : t.$type === "dimension" ? `${t.$value.value}px` : String(t.$value);
    out.push({ path, type: t.$type, value, reason, tolerance });
  }
  return out;
}

/**
 * A model reply that carried no JSON object even after the JSON-only retry is
 * recorded as a refusal, naming the model that served the reply.
 */
export function noJsonRefusal(served: string, note: string): { path: string; value: null; why: string; served: string } {
  const model = served || "unknown model";
  return { path: "(reply)", value: null, why: `no JSON object in the reply from ${model} after a retry (${note})`, served: model };
}
