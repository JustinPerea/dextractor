// DESIGN.md mapper (piece 2): writes Google's DESIGN.md format
// (@google/design.md, version alpha) from a Dextractor tokens.json.
//
// DTCG 2025.10 and DESIGN.md do not share a value schema, so this is its own
// serializer: colors become hex strings, dimensions become "16px" strings,
// springs become motion entries (settle time plus the closest
// cubic-bezier to the spring's curve), and every section the tokens cannot fill is
// listed under `omitted` with a reason.

import { stringify } from "yaml";
import { EXT, MODES, SEMANTIC_ROLES, aliasTarget, flattenTokens, resolveToken, type ColorValue, type Token, type TokenDoc } from "./contract/tokens.ts";

type Dim = { value: number; unit: string };
type Omitted = { section: string; reason: string };

const FONT_WEIGHT_ALIASES: Record<string, number> = {
  thin: 100, hairline: 100, "extra-light": 200, "ultra-light": 200, light: 300, normal: 400, regular: 400, book: 400,
  medium: 500, "semi-bold": 600, "demi-bold": 600, bold: 700, "extra-bold": 800, "ultra-bold": 800, black: 900, heavy: 900, "extra-black": 950, "ultra-black": 950,
};

/** Typography levels composed from the ref scale: [level, size step, weight, line height]. */
const LEVELS: [string, string, string, string][] = [
  ["label-sm", "xs", "medium", "tight"],
  ["label-md", "sm", "medium", "tight"],
  ["body-sm", "sm", "regular", "normal"],
  ["body-md", "md", "regular", "normal"],
  ["body-lg", "lg", "regular", "normal"],
  ["headline-sm", "xl", "semibold", "tight"],
  ["headline-md", "2xl", "semibold", "tight"],
];

export type SpringParams = { stiffness: number; damping: number; mass: number };

/** Point on a CSS cubic-bezier(x1, y1, x2, y2) easing at progress x. */
function bezierAt(x1: number, y1: number, x2: number, y2: number, x: number): number {
  const bx = (t: number) => 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3;
  const by = (t: number) => 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (bx(mid) < x) lo = mid; else hi = mid;
  }
  return by((lo + hi) / 2);
}

/**
 * Time for a unit step to settle within 0.1% for good, and the cubic-bezier
 * closest to the spring's curve over that time. DESIGN.md's linter accepts
 * only keyword, steps() and cubic-bezier() easings, so linear() is not used;
 * fitError is the largest gap between the fitted curve and the spring.
 */
export function springToMotion(p: SpringParams): { durationMs: number; easing: string; fitError: number } {
  const dt = 1 / 1000;
  let x = 0;
  let v = 0;
  const xs: number[] = [];
  let lastOutside = 0;
  for (let i = 0; i < 5000; i++) {
    const a = (-p.stiffness * (x - 1) - p.damping * v) / p.mass;
    v += a * dt;
    x += v * dt;
    xs.push(x);
    if (Math.abs(x - 1) > 0.001 || Math.abs(v) > 0.01) lastOutside = i + 1;
  }
  const durationMs = Math.max(1, lastOutside);
  const samples = Array.from({ length: 24 }, (_, k) => {
    const t = (k + 1) / 25;
    return [t, xs[Math.min(durationMs - 1, Math.round(t * (durationMs - 1)))]] as const;
  });
  const score = (x1: number, y1: number, x2: number, y2: number) => {
    let err = 0;
    for (const [t, target] of samples) err = Math.max(err, Math.abs(bezierAt(x1, y1, x2, y2, t) - target));
    return err;
  };
  const range = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
  const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
  // Coarse grid, then a fine grid around the best coarse point.
  let best = { err: Infinity, c: [0, 0, 0, 1] };
  for (const x1 of range(0, 0.6, 0.1))
    for (const y1 of range(0, 1.5, 0.1))
      for (const x2 of range(0.1, 1, 0.1))
        for (const y2 of range(0.8, 1.2, 0.1)) {
          const err = score(x1, y1, x2, y2);
          if (err < best.err) best = { err, c: [x1, y1, x2, y2] };
        }
  const [cx1, cy1, cx2, cy2] = best.c;
  for (const x1 of range(cx1 - 0.1, cx1 + 0.1, 0.02))
    for (const y1 of range(cy1 - 0.1, cy1 + 0.1, 0.02))
      for (const x2 of range(cx2 - 0.1, cx2 + 0.1, 0.02))
        for (const y2 of range(cy2 - 0.1, cy2 + 0.1, 0.02)) {
          const [a, b] = [clamp01(x1), clamp01(x2)];
          const err = score(a, y1, b, y2);
          if (err < best.err) best = { err, c: [a, y1, b, y2] };
        }
  const c = best.c.map((n) => Math.round(n * 100) / 100);
  return { durationMs, easing: `cubic-bezier(${c.join(", ")})`, fitError: Math.round(best.err * 1000) / 1000 };
}

const ext = (t: Token) => t.$extensions[EXT];

export type DesignMdOptions = { name: string; sourceLabel: string };

export function mapTokensToDesignMd(doc: TokenDoc, opts: DesignMdOptions): string {
  const tokens = flattenTokens(doc);
  const resolve = (path: string) => resolveToken(tokens, path).token;
  const has = (path: string) => tokens.has(path);
  const hex = (path: string) => (resolve(path).$value as ColorValue).hex.toLowerCase();
  const dimStr = (path: string) => {
    const d = resolve(path).$value as Dim;
    return `${d.value}${d.unit}`;
  };
  const children = (prefix: string) =>
    [...new Set([...tokens.keys()].filter((p) => p.startsWith(prefix + ".")).map((p) => p.slice(prefix.length + 1).split(".")[0]))];
  const roleKey = (role: string) => role.replaceAll(".", "-");
  const omitted: Omitted[] = [];

  // colors
  const colors: Record<string, unknown> = {
    primary: hex("semantic.light.accent.primary"),
    "on-primary": hex("semantic.light.accent.on-primary"),
  };
  for (const mode of MODES) {
    const group: Record<string, string> = {};
    for (const role of SEMANTIC_ROLES) if (has(`semantic.${mode}.${role}`)) group[roleKey(role)] = hex(`semantic.${mode}.${role}`);
    colors[mode] = group;
  }

  // typography
  const typography: Record<string, unknown> = {};
  const family = (() => {
    if (!has("ref.font.family.sans")) return "system-ui";
    const v = resolve("ref.font.family.sans").$value;
    return Array.isArray(v) ? (v[0] as string) : (v as string);
  })();
  for (const [level, size, weight, lh] of LEVELS) {
    const sp = `ref.font.size.${size}`, wp = `ref.font.weight.${weight}`, lp = `ref.font.lineHeight.${lh}`;
    if (!has(sp) || !has(wp) || !has(lp)) continue;
    const w = resolve(wp).$value;
    const lhv = resolve(lp).$value;
    typography[level] = {
      fontFamily: family,
      fontSize: dimStr(sp),
      fontWeight: typeof w === "number" ? w : FONT_WEIGHT_ALIASES[w as string],
      lineHeight: typeof lhv === "number" ? lhv : `${(lhv as Dim).value}${(lhv as Dim).unit}`,
    };
  }

  // rounded, spacing
  const rounded: Record<string, string> = {};
  for (const k of children("ref.radius")) rounded[k] = dimStr(`ref.radius.${k}`);
  if (!Object.keys(rounded).length) omitted.push({ section: "rounded", reason: "The source gave no corner radii." });
  const spacing: Record<string, string> = {};
  for (const k of children("ref.space")) spacing[k] = dimStr(`ref.space.${k}`);
  if (!Object.keys(spacing).length) omitted.push({ section: "spacing", reason: "The source gave no spacing scale." });

  // motion
  const motion: Record<string, unknown> = {};
  const springNames = children("ref.motion.spring");
  for (const name of springNames) {
    const get = (p: string) => resolve(`ref.motion.spring.${name}.${p}`).$value as number;
    const { durationMs, easing } = springToMotion({ stiffness: get("stiffness"), damping: get("damping"), mass: get("mass") });
    motion[`spring-${name}`] = { duration: `${durationMs}ms`, delay: "0ms", timingFunction: easing };
  }
  for (const name of children("ref.motion.duration")) {
    const d = resolve(`ref.motion.duration.${name}`).$value as Dim;
    motion[`duration-${name}`] = { duration: `${d.unit === "s" ? d.value * 1000 : d.value}ms`, delay: "0ms", timingFunction: "ease-out" };
  }
  if (!Object.keys(motion).length) omitted.push({ section: "motion", reason: "The source gave no motion, and no default springs were applied." });

  // components: only what tokens.json defines, referenced back into the YAML tree where they alias a ref token.
  const refOrLiteral = (path: string, section: "rounded" | "spacing", prefix: string) => {
    const target = aliasTarget(tokens.get(path)?.$value);
    return target?.startsWith(prefix + ".") ? `{${section}.${target.slice(prefix.length + 1)}}` : dimStr(path);
  };
  const components: Record<string, Record<string, string>> = {};
  if (has("component.button.height.md")) {
    components["button-primary"] = {
      backgroundColor: "{colors.primary}",
      textColor: "{colors.on-primary}",
      typography: "{typography.label-md}",
      height: dimStr("component.button.height.md"),
      ...(has("component.button.radius") ? { rounded: refOrLiteral("component.button.radius", "rounded", "ref.radius") } : {}),
      ...(has("component.button.padding-inline.md") ? { padding: refOrLiteral("component.button.padding-inline.md", "spacing", "ref.space") } : {}),
    };
    components["button-secondary"] = { backgroundColor: "{colors.light.bg-canvas}", textColor: "{colors.light.fg-primary}" };
    components["button-danger"] = { backgroundColor: "{colors.light.status-danger-fg}", textColor: "{colors.on-primary}" };
  }
  if (has("component.input.height")) {
    components["input"] = {
      backgroundColor: "{colors.light.bg-canvas}",
      textColor: "{colors.light.fg-primary}",
      typography: "{typography.body-sm}",
      height: dimStr("component.input.height"),
      ...(has("component.input.radius") ? { rounded: refOrLiteral("component.input.radius", "rounded", "ref.radius") } : {}),
    };
  }
  for (const tone of ["danger", "warning", "success", "info"]) {
    const fill = `component.badge.fill.${tone}`;
    components[`badge-${tone}`] = {
      backgroundColor: has(fill) ? hex(fill) : `{colors.light.status-${tone}-bg}`,
      textColor: `{colors.light.status-${tone}-fg}`,
      typography: "{typography.label-sm}",
      ...(has("component.badge.radius") ? { rounded: refOrLiteral("component.badge.radius", "rounded", "ref.radius") } : {}),
    };
  }
  components["card"] = {
    backgroundColor: "{colors.light.bg-surface}",
    textColor: "{colors.light.fg-primary}",
    ...(has("component.card.padding") ? { padding: refOrLiteral("component.card.padding", "spacing", "ref.space") } : {}),
  };
  components["text-muted"] = { backgroundColor: "{colors.light.bg-canvas}", textColor: "{colors.light.fg-muted}" };

  const front: Record<string, unknown> = {
    version: "alpha",
    name: opts.name,
    description: `Design system extracted by Dextractor from ${opts.sourceLabel}. The normative tokens, with provenance for every value, are in tokens.json.`,
    ...(omitted.length ? { omitted } : {}),
    colors,
    typography,
    ...(Object.keys(rounded).length ? { rounded } : {}),
    ...(Object.keys(spacing).length ? { spacing } : {}),
    ...(Object.keys(motion).length ? { motion } : {}),
    components,
  };

  // Prose
  const all = [...tokens.values()];
  const byKind = (k: string) => all.filter((t) => ext(t).reason_kind === k).length;
  const low = [...tokens.entries()].filter(([, t]) => Math.max(...ext(t).provenance.map((p) => p.confidence)) < 0.5).map(([p]) => p);
  const adjusted = [...tokens.entries()].filter(([, t]) => ext(t).adjusted).map(([p, t]) => `${p} (${ext(t).adjusted!.forAA.from} → ${ext(t).adjusted!.forAA.to})`);
  const mapped = [...tokens.entries()].filter(([, t]) => ext(t).mapped_from).map(([p, t]) => `${p} (mapped from ${ext(t).mapped_from})`);
  const lines: string[] = [];
  const P = (...s: string[]) => lines.push(...s, "");

  P(`# ${opts.name}`);
  P("## Overview", `Extracted from ${opts.sourceLabel}. Of ${all.length} tokens, ${byKind("measured")} were measured on the source, ${byKind("derived")} derived from measured values, ${byKind("inferred")} inferred, and ${byKind("default")} are defaults. Every value's evidence is in the \`com.justinperea.dextractor\` extension of \`@tokens.json\`.`);
  if (low.length) P(`Low-confidence tokens (below 0.5), worth a check: ${low.map((p) => `\`${p}\``).join(", ")}.`);
  P("## Colors", "Semantic roles are defined for light and dark mode under `colors.light` and `colors.dark`; `primary` is the light-mode accent. Base text and non-text pairs meet WCAG 2.2 AA in both modes.");
  for (const role of ["accent.primary", "fg.primary", "bg.canvas", "status.danger.fg"]) {
    const t = tokens.get(`semantic.light.${role}`);
    if (t) lines.push(`- **${role} (${hex(`semantic.light.${role}`)}):** ${t.$description}`);
  }
  lines.push("");
  if (adjusted.length) P(`Adjusted for contrast: ${adjusted.join("; ")}.`);
  P("## Typography", `One family, ${family}${mapped.length ? ` (${mapped.join("; ")})` : ""}. Levels are composed from the measured size, weight and line-height scales.`);
  P("## Layout", `Spacing follows the measured scale: ${Object.values(spacing).join(", ") || "none"}.`);
  P("## Elevation & Depth", children("ref.shadow").length ? `Depth uses ${children("ref.shadow").length} measured shadows (${children("ref.shadow").join(", ")}) and tonal surfaces (canvas, surface, subtle).` : "Flat: depth comes from tonal surfaces and borders, not shadows.");
  P("## Shapes", `Corner radii: ${Object.entries(rounded).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}.`);
  if (Object.keys(motion).length) P("## Motion & Micro-interaction", `Motion runs on springs (stiffness, damping, mass in \`@tokens.json\`); each \`spring-*\` entry gives its settle time and a fitted \`cubic-bezier()\` easing. Honor \`prefers-reduced-motion\`.`);
  P("## Components", "Buttons, inputs and badges take values measured on the source where they were measured; every other component derives from the scales. Component files keep their healed fixes when the reference is swapped.");
  P("## Do's and Don'ts", "- Do use component tokens through `tokens.css` custom properties, never literal values", "- Do keep text at 4.5:1 and non-text boundaries at 3:1 against what they sit on", "- Don't fix a height on a control that holds text; use a minimum height", "- Don't use physical margins or padding; use logical properties so right-to-left works");

  return `---\n${stringify(front, { lineWidth: 0 }).trimEnd()}\n---\n\n${lines.join("\n").trimEnd()}\n`;
}
