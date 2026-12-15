// Contract checks for component.json (piece 2): spec/manifest.schema.json
// for the shape, then the cross-field rules below. With a tokens document,
// every binding's tokens must exist and have a type that fits the property.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";
import { flattenTokens, MODES, type TokenDoc, type Issue } from "./tokens.ts";

const addFormats = addFormatsModule as unknown as (ajv: Ajv2020) => Ajv2020;

/** Which quantum kinds may carry each property. */
export const PROPERTY_KINDS: Record<string, readonly string[]> = {
  "background-color": ["fill"],
  opacity: ["fill", "symbol"],
  "border-color": ["line"],
  "border-width": ["line"],
  "border-style": ["line"],
  "border-radius": ["fill", "line", "image"],
  "outline-color": ["line"],
  "outline-width": ["line"],
  "outline-offset": ["line"],
  color: ["text", "symbol"],
  "font-family": ["text"],
  "font-size": ["text"],
  "font-weight": ["text"],
  "line-height": ["text"],
  "letter-spacing": ["text"],
  width: ["symbol", "image"],
  height: ["fill", "symbol", "image"],
  "min-height": ["fill"],
  "min-width": ["fill"],
  "padding-inline": ["fill"],
  "padding-block": ["fill"],
  gap: ["fill"],
  "box-shadow": ["shadow"],
  motion: ["fill", "line", "symbol", "shadow"],
};

/** Which token $types fit each property. */
export const PROPERTY_TOKEN_TYPES: Record<string, readonly string[]> = {
  "background-color": ["color"], "border-color": ["color"], "outline-color": ["color"], color: ["color"],
  opacity: ["number"],
  "border-width": ["dimension"], "border-radius": ["dimension"], "outline-width": ["dimension"], "outline-offset": ["dimension"],
  "font-size": ["dimension"], "letter-spacing": ["dimension"], width: ["dimension"], height: ["dimension"],
  "min-height": ["dimension"], "min-width": ["dimension"], "padding-inline": ["dimension"], "padding-block": ["dimension"], gap: ["dimension"],
  "border-style": ["strokeStyle"],
  "font-family": ["fontFamily"],
  "font-weight": ["fontWeight"],
  "line-height": ["number", "dimension"],
  "box-shadow": ["shadow"],
  motion: ["spring"],
};

export type Manifest = {
  name: string;
  tier: "leaf" | "composite";
  contains?: string[];
  function: { base: string; parts: { name: string; element: string }[] };
  quanta: { name: string; kind: string; part: string; required?: boolean }[];
  slots: { name: string; takes: string; required: boolean; part: string; limit: { maxLength?: number; minLength?: number; enum?: string[]; minimum?: number; maximum?: number }; count?: { min: number; max: number }; truncate: boolean }[];
  variants: Record<string, { values: string[]; default: string }>;
  states: string[];
  bindings: { quantum: string; property: string; when?: Record<string, string>; tokens: string[]; combine: "direct" | "state-layer"; reason: string }[];
  showcase: { instances: { variant: Record<string, string>; state: string; slots: Record<string, unknown> }[] };
  reasons: unknown[];
};

const schemaPath = fileURLToPath(new URL("../../spec/manifest.schema.json", import.meta.url));
const ajv = addFormats(new Ajv2020({ allErrors: true, strict: true, strictRequired: false, allowUnionTypes: true }));
const validateShape = ajv.compile(JSON.parse(readFileSync(schemaPath, "utf8")));

/** The type a binding's token path has, mode-relative for semantic paths. Null if it does not exist. */
function tokenTypeAt(tokens: ReturnType<typeof flattenTokens>, path: string): string | null {
  if (path.startsWith("ref.motion.spring.")) {
    const ok = ["stiffness", "damping", "mass"].every((p) => tokens.get(`${path}.${p}`)?.$type === "number");
    return ok ? "spring" : null;
  }
  if (path.startsWith("semantic.")) {
    const role = path.slice("semantic.".length);
    const types = MODES.map((m) => tokens.get(`semantic.${m}.${role}`)?.$type ?? null);
    return types.every((t) => t !== null && t === types[0]) ? types[0] : null;
  }
  return tokens.get(path)?.$type ?? null;
}

export function checkManifestRules(m: Manifest, tokensDoc?: TokenDoc): Issue[] {
  const issues: Issue[] = [];
  const add = (path: string, rule: string, message: string) => issues.push({ path, rule, message });
  const parts = new Set(m.function.parts.map((p) => p.name));
  const quanta = new Map(m.quanta.map((q) => [q.name, q]));
  const states = new Set(m.states);

  if (!states.has("rest") && !states.has("entering")) add("states", "states-rest", "every component has a rest state");
  if (m.tier === "composite" && !(m.contains?.length)) add("contains", "composite-contains", "a composite names the components it contains");
  if (m.tier === "leaf" && m.contains?.length) add("contains", "composite-contains", "a leaf contains no library components");

  for (const q of m.quanta) if (!parts.has(q.part)) add(`quanta.${q.name}`, "quantum-part", `part ${q.part} is not a function part`);
  for (const s of m.slots) {
    // AC5 and AC6 map required/non-truncatable slots to CSS part names, so a
    // slot without a part would silently escape both rules.
    if (!s.part) add(`slots.${s.name}`, "slot-part", "a slot names the part it renders into");
    else if (!parts.has(s.part)) add(`slots.${s.name}`, "slot-part", `part ${s.part} is not a function part`);
    if (s.takes === "text" && s.limit.maxLength === undefined && s.limit.enum === undefined) add(`slots.${s.name}`, "slot-limit", "a text slot needs maxLength or enum");
    if ((s.takes === "number" || s.takes === "date") && (s.limit.minimum === undefined || s.limit.maximum === undefined) && s.limit.enum === undefined) add(`slots.${s.name}`, "slot-limit", "a number or date slot needs minimum and maximum");
    if (s.count && s.count.max < s.count.min) add(`slots.${s.name}`, "slot-count", "count.max is below count.min");
    if (s.limit.minLength !== undefined && s.limit.maxLength !== undefined && s.limit.maxLength < s.limit.minLength) add(`slots.${s.name}`, "slot-limit", "maxLength is below minLength");
  }
  for (const [axis, v] of Object.entries(m.variants)) if (!v.values.includes(v.default)) add(`variants.${axis}`, "variant-default", `default ${v.default} is not a value`);

  const checkWhen = (where: string, when: Record<string, string>) => {
    for (const [k, v] of Object.entries(when)) {
      if (k === "state") {
        if (!states.has(v)) add(where, "when-state", `state ${v} is not in states`);
      } else if (!m.variants[k]) add(where, "when-variant", `variant axis ${k} does not exist`);
      else if (!m.variants[k].values.includes(v)) add(where, "when-variant", `${k}=${v} is not a value`);
    }
  };

  const tokens = tokensDoc ? flattenTokens(tokensDoc) : null;
  const bound = new Set<string>();
  m.bindings.forEach((b, i) => {
    const where = `bindings[${i}]`;
    const q = quanta.get(b.quantum);
    if (!q) return add(where, "binding-quantum", `quantum ${b.quantum} does not exist`);
    bound.add(b.quantum);
    if (!PROPERTY_KINDS[b.property]?.includes(q.kind)) add(where, "binding-property", `${b.property} does not apply to a ${q.kind} quantum`);
    if (b.when) checkWhen(where, b.when);
    if (b.combine === "state-layer" && b.tokens.length !== 2) add(where, "binding-combine", "state-layer takes a color and an opacity");
    if (b.combine === "direct" && b.tokens.length !== 1) add(where, "binding-combine", "direct takes one token");
    if (tokens) {
      b.tokens.forEach((path, j) => {
        const type = tokenTypeAt(tokens, path);
        if (type === null) return add(where, "binding-token", `token ${path} does not exist (in every mode, for semantic roles)`);
        const allowed = b.combine === "state-layer" ? (j === 0 ? ["color"] : ["number"]) : PROPERTY_TOKEN_TYPES[b.property];
        if (!allowed.includes(type)) add(where, "binding-token-type", `${path} is a ${type}; ${b.property} takes ${allowed.join(" or ")}`);
      });
    }
  });
  for (const q of m.quanta) if (!bound.has(q.name)) add(`quanta.${q.name}`, "quantum-bound", "every quantum has at least one binding");

  // Showcase: valid instances, slot fills within limits, full coverage of variant values and states.
  const n = m.showcase.instances.length;
  if (n < 6 || n > 10) add("showcase", "showcase-size", `the strip has ${n} instances; the plan asks for about 6 to 10`);
  const seenStates = new Set<string>();
  const seenValues = new Map(Object.keys(m.variants).map((k) => [k, new Set<string>()]));
  m.showcase.instances.forEach((inst, i) => {
    const where = `showcase.instances[${i}]`;
    checkWhen(where, { ...inst.variant, state: inst.state });
    seenStates.add(inst.state);
    for (const [k, v] of Object.entries(inst.variant)) seenValues.get(k)?.add(v);
    for (const s of m.slots) {
      const fill = inst.slots[s.name];
      if (fill === undefined) {
        if (s.required) add(where, "showcase-slot", `required slot ${s.name} is empty`);
        continue;
      }
      if (typeof fill === "string") {
        if (s.limit.maxLength !== undefined && [...fill].length > s.limit.maxLength) add(where, "showcase-slot", `${s.name} is longer than maxLength ${s.limit.maxLength}`);
        if (s.limit.enum && !s.limit.enum.includes(fill)) add(where, "showcase-slot", `${s.name}=${fill} is not in its enum`);
      }
    }
    for (const k of Object.keys(inst.slots)) if (!m.slots.some((s) => s.name === k)) add(where, "showcase-slot", `unknown slot ${k}`);
  });
  for (const st of m.states) if (!seenStates.has(st)) add("showcase", "showcase-coverage", `no instance shows state ${st}`);
  for (const [axis, v] of Object.entries(m.variants)) for (const val of v.values) if (!seenValues.get(axis)!.has(val)) add("showcase", "showcase-coverage", `no instance shows ${axis}=${val}`);

  return issues;
}

export function validateManifest(doc: unknown, tokensDoc?: TokenDoc) {
  const ok = validateShape(doc);
  const schemaErrors = ok ? [] : (validateShape.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message}`);
  const issues = ok ? checkManifestRules(doc as Manifest, tokensDoc) : [];
  return { valid: ok && issues.length === 0, schemaErrors, issues };
}
