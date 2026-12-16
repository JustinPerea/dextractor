// Contract checks for tokens.json (piece 2).
//
// Two layers: spec/tokens.schema.json (shape, DTCG 2025.10 value objects,
// the Dextractor extension) and the cross-token rules below, which JSON
// Schema cannot express. validateTokens() runs both.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import { rgb as toRgb, wcagContrast } from "culori";

export const EXT = "com.justinperea.dextractor";

/** The semantic roles every mode must define (plan 3.2). */
export const SEMANTIC_ROLES = [
  "bg.canvas", "bg.surface", "bg.subtle",
  "fg.primary", "fg.muted",
  "border.default", "border.strong",
  "accent.primary", "accent.on-primary", "accent.subtle",
  ...["danger", "warning", "success", "info"].flatMap((s) => ["fg", "bg", "border"].map((p) => `status.${s}.${p}`)),
  "disabled.fg", "disabled.bg", "disabled.border",
  "focus.ring",
] as const;

export const MODES = ["light", "dark"] as const;

/** ref tokens other contracts depend on by name. */
export const REQUIRED_REF_TOKENS = [
  "ref.font.family.sans", // DESIGN.md's typography section names one family
  "ref.font.size.sm", // anti-cheat: a primary label may not go below it
  "ref.state.hover.opacity",
  "ref.state.pressed.opacity",
] as const;

const MEASURED_METHODS = new Set(["computed-style", "pixel-cluster", "pdf-text"]);
// A guess read from a picture: a vision model (vision-read) or the pixel type
// pass estimating font size and weight from measured ink bands (pixel-band).
const INFERRED_METHODS = new Set(["vision-read", "pixel-band"]);

export type Provenance = { source: string; method: string; evidence: string; confidence: number; instances?: number };
export type DextractorExt = {
  provenance: Provenance[];
  reason_kind: "measured" | "derived" | "inferred" | "default";
  adjusted?: { forAA: { from: string; to: string; against?: string } };
  on?: string[];
  use?: "text" | "large-text" | "non-text" | "decorative";
  mapped_from?: string;
};
export type Token = { $type: string; $value: unknown; $description: string; $extensions: Record<string, unknown> & { [EXT]: DextractorExt } };
export type TokenDoc = Record<string, unknown>;
export type ColorValue = { colorSpace: "oklch"; components: [number | "none", number | "none", number | "none"]; alpha?: number; hex: string };

const schemaPath = fileURLToPath(new URL("../../spec/tokens.schema.json", import.meta.url));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, allowUnionTypes: true });
const validateShape = ajv.compile(JSON.parse(readFileSync(schemaPath, "utf8")));

export function isToken(node: unknown): node is Token {
  return typeof node === "object" && node !== null && "$value" in node;
}

/** Every token in the document, keyed by its full dotted path. */
export function flattenTokens(doc: TokenDoc): Map<string, Token> {
  const out = new Map<string, Token>();
  const walk = (node: unknown, path: string[]) => {
    if (isToken(node)) {
      out.set(path.join("."), node);
      return;
    }
    if (typeof node !== "object" || node === null) return;
    for (const [k, v] of Object.entries(node)) if (!k.startsWith("$")) walk(v, [...path, k]);
  };
  walk(doc, []);
  return out;
}

const ALIAS = /^\{([^{}]+)\}$/;
export function aliasTarget(value: unknown): string | null {
  return typeof value === "string" ? (ALIAS.exec(value)?.[1] ?? null) : null;
}

/** Follows aliases to the final token. Throws on a dangling alias or a cycle. */
export function resolveToken(tokens: Map<string, Token>, path: string): { path: string; token: Token } {
  const seen: string[] = [];
  let current = path;
  for (;;) {
    if (seen.includes(current)) throw new Error(`alias cycle: ${[...seen, current].join(" -> ")}`);
    seen.push(current);
    const token = tokens.get(current);
    if (!token) throw new Error(`dangling alias: ${seen.join(" -> ")}`);
    const next = aliasTarget(token.$value);
    if (next === null) return { path: current, token };
    current = next;
  }
}

export type Issue = { path: string; rule: string; message: string };

export function checkCrossTokenRules(doc: TokenDoc): Issue[] {
  const issues: Issue[] = [];
  const tokens = flattenTokens(doc);
  const add = (path: string, rule: string, message: string) => issues.push({ path, rule, message });

  for (const [path, token] of tokens) {
    const ext = token.$extensions[EXT];

    // Aliases resolve, without cycles, to a token of the same $type.
    if (aliasTarget(token.$value) !== null) {
      try {
        const { token: target, path: targetPath } = resolveToken(tokens, path);
        if (target.$type !== token.$type) add(path, "alias-type", `${token.$type} aliases ${targetPath}, a ${target.$type}`);
      } catch (err) {
        add(path, "alias-resolves", (err as Error).message);
      }
    }

    // A color's hex fallback agrees with its oklch components (8-bit rounding).
    if (token.$type === "color" && typeof token.$value === "object") {
      const v = token.$value as ColorValue;
      const [l, c, h] = v.components.map((x) => (x === "none" ? 0 : x));
      const fromOklch = toRgb({ mode: "oklch", l, c, h });
      const fromHex = toRgb(v.hex);
      if (fromOklch && fromHex) {
        const worst = Math.max(...(["r", "g", "b"] as const).map((ch) => Math.abs(fromOklch[ch] - fromHex[ch]) * 255));
        if (worst > 1.5) add(path, "hex-matches-oklch", `hex ${v.hex} is ${worst.toFixed(1)}/255 away from its oklch components`);
      }
    }

    // reason_kind agrees with the methods; a guess is never "measured".
    const methods = ext.provenance.map((p) => p.method);
    const kind = ext.reason_kind;
    if (kind === "measured" && !methods.some((m) => MEASURED_METHODS.has(m))) add(path, "reason-kind", "measured needs a computed-style, pixel-cluster or pdf-text entry");
    if (kind === "inferred" && !methods.some((m) => INFERRED_METHODS.has(m))) add(path, "reason-kind", "inferred needs a vision-read or pixel-band entry");
    if (kind === "derived" && !methods.includes("derived")) add(path, "reason-kind", "derived needs a derived entry");
    if (kind === "default" && methods.some((m) => m !== "default")) add(path, "reason-kind", "default allows only default entries");
    if (methods.some((m) => INFERRED_METHODS.has(m)) && kind === "measured") add(path, "reason-kind", "a vision-read or pixel-band value is a guess and cannot be measured");
  }

  // Semantic roles: the same full set in every mode, colors with `use`, `on` targets that exist.
  for (const mode of MODES) {
    const prefix = `semantic.${mode}.`;
    const roles = [...tokens.keys()].filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
    for (const role of SEMANTIC_ROLES) if (!roles.includes(role)) add(prefix + role, "semantic-roles", `missing role ${role} in ${mode}`);
    for (const role of roles) {
      if (!(SEMANTIC_ROLES as readonly string[]).includes(role)) add(prefix + role, "semantic-roles", `unknown role ${role}`);
      const token = tokens.get(prefix + role)!;
      if (token.$type !== "color") add(prefix + role, "semantic-roles", "semantic roles are colors");
      // roleHex() and basePairs() read the hex; a semantic role with alpha < 1
      // would be checked as if it were opaque. Keep semantic roles opaque.
      const value = token.$value;
      if (typeof value === "object" && value !== null && "alpha" in value && (value as ColorValue).alpha !== undefined && (value as ColorValue).alpha !== 1) {
        add(prefix + role, "semantic-alpha", "a semantic color role must be opaque (alpha 1); alpha is for ref colors and shadows");
      }
      const ext = token.$extensions[EXT];
      if (!ext.use) add(prefix + role, "semantic-use", "a semantic color needs `use`");
      for (const on of ext.on ?? []) if (!tokens.has(prefix + on)) add(prefix + role, "semantic-on", `on names ${on}, which ${mode} does not define`);
      if ((ext.use === "text" || ext.use === "large-text" || ext.use === "non-text") && !(ext.on?.length)) add(prefix + role, "semantic-on", `use ${ext.use} needs at least one \`on\` role to pair with`);
    }
  }

  for (const path of REQUIRED_REF_TOKENS) if (!tokens.has(path)) add(path, "required-ref", `missing ${path}`);

  // Springs: groups of three number tokens.
  const springs = new Set([...tokens.keys()].filter((p) => p.startsWith("ref.motion.spring.")).map((p) => p.split(".")[3]));
  if (springs.size === 0) add("ref.motion.spring", "springs", "at least one spring is required (defaults count)");
  for (const name of springs) {
    for (const part of ["stiffness", "damping", "mass"]) {
      const t = tokens.get(`ref.motion.spring.${name}.${part}`);
      if (!t || t.$type !== "number") add(`ref.motion.spring.${name}.${part}`, "springs", "each spring needs stiffness, damping and mass number tokens");
    }
  }
  return issues;
}

export type ValidationResult = { valid: boolean; schemaErrors: string[]; issues: Issue[] };

export function validateTokens(doc: unknown): ValidationResult {
  const ok = validateShape(doc);
  const schemaErrors = ok ? [] : (validateShape.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message}`);
  // Cross-token rules assume the shape; run them only on a well-shaped document.
  const issues = ok ? checkCrossTokenRules(doc as TokenDoc) : [];
  return { valid: ok && issues.length === 0, schemaErrors, issues };
}

/** The resolved hex of a semantic role in a mode. */
export function roleHex(doc: TokenDoc, mode: string, role: string): string {
  const tokens = flattenTokens(doc);
  const { token } = resolveToken(tokens, `semantic.${mode}.${role}`);
  return (token.$value as ColorValue).hex;
}

export type PairResult = { mode: string; role: string; on: string; ratio: number; needs: number; pass: boolean };

/** Every base semantic contrast pair (plan 3.2), from `on` and `use`. */
export function basePairs(doc: TokenDoc): PairResult[] {
  const tokens = flattenTokens(doc);
  const out: PairResult[] = [];
  for (const mode of MODES) {
    for (const role of SEMANTIC_ROLES) {
      const token = tokens.get(`semantic.${mode}.${role}`);
      if (!token) continue;
      const { use, on } = token.$extensions[EXT];
      const needs = use === "text" ? 4.5 : use === "large-text" || use === "non-text" ? 3 : 0;
      if (!needs) continue;
      for (const bg of on ?? []) {
        const ratio = wcagContrast(roleHex(doc, mode, role), roleHex(doc, mode, bg));
        out.push({ mode, role, on: bg, ratio, needs, pass: ratio >= needs });
      }
    }
  }
  return out;
}

