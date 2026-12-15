// CSS-text rules (piece 7): T2 (raw value) and RTL (physical property), plus
// the token table T1/T2 compare against. These read the look file / tokens.css
// with postcss; they never need a browser.

import postcss from "postcss";
import { differenceCiede2000, rgb as toRgb } from "culori";
import type { Finding, T1Table } from "./probe.ts";

const de = differenceCiede2000();

export type TokenTable = {
  colors: string[];
  lengths: number[];
  durations: number[];
  families: string[];
  t1: T1Table;
};

function pxOf(v: string): number | null {
  const m = /^(-?\d*\.?\d+)(px|rem)$/.exec(v.trim());
  if (!m) return null;
  return parseFloat(m[1]) * (m[2] === "rem" ? 16 : 1);
}

/** Build the token table (colors, lengths, durations, families) from tokens.css. */
export function buildTokenTable(tokensCss: string): TokenTable {
  const root = postcss.parse(tokensCss);
  const colors: string[] = [];
  const lengths: number[] = [];
  const durations: number[] = [];
  const families: string[] = [];
  const spaces: number[] = [];
  const radii: number[] = [];
  const fontSizes: number[] = [];
  const lineHeights: number[] = [];
  const fontWeights: number[] = [];
  const borderWidths: number[] = [];
  const componentPaddings: number[] = [];
  const componentLineHeights: number[] = [];
  const componentRadii: number[] = [];
  root.walkDecls((d) => {
    if (!d.prop.startsWith("--")) return;
    const name = d.prop.slice(2);
    const v = d.value.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(v)) colors.push(v.toLowerCase());
    const px = pxOf(v);
    if (px !== null) {
      lengths.push(px);
      if (/ref-space/.test(name)) spaces.push(px);
      if (/radius/.test(name)) radii.push(px);
      if (/font-size/.test(name)) fontSizes.push(px);
      if (/border-width/.test(name)) borderWidths.push(px);
      if (/^component-.*padding/.test(name)) componentPaddings.push(px);
      if (/^component-.*radius/.test(name)) componentRadii.push(px);
    }
    const ms = /^(\d*\.?\d+)(ms|s)$/.exec(v);
    if (ms) durations.push(parseFloat(ms[1]) * (ms[2] === "s" ? 1000 : 1));
    if (/^--ref-font-lineHeight/.test(d.prop)) lineHeights.push(parseFloat(v));
    if (/^--component-.*line-height/.test(d.prop)) componentLineHeights.push(pxOf(v) ?? parseFloat(v));
    if (/^--ref-font-weight/.test(d.prop)) fontWeights.push(Number(v));
    if (/^--ref-font-family/.test(d.prop)) {
      for (const f of v.split(",")) {
        const name2 = f.trim().replace(/["']/g, "");
        if (name2) families.push(name2);
      }
    }
  });
  return {
    colors,
    lengths,
    durations,
    families,
    t1: {
      spaces,
      radii,
      fontSizes,
      lineHeights,
      fontWeights,
      fontFamilies: families,
      durations,
      borderWidths,
      componentPaddings,
      componentLineHeights,
      componentRadii,
    },
  };
}

function colorOf(hex: string) {
  return toRgb(hex);
}

/** T2: a literal length, color or duration in a look file that equals a token. */
export function t2Findings(css: string, table: TokenTable): Finding[] {
  const out: Finding[] = [];
  const root = postcss.parse(css);
  const norm = (hex: string) => {
    let h = hex.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length === 4) h = h.split("").map((c) => c + c).join("");
    return `#${h.slice(0, 6).toLowerCase()}`;
  };
  root.walkDecls((d) => {
    if (d.prop.startsWith("--")) return;
    if (d.parent?.type === "atrule") {
      const at = d.parent as postcss.AtRule;
      if (/^(media|container)$/.test(at.name)) {
        // Declarations inside @media are judged normally; only the prelude is exempt.
      }
    }
    // Strip var(...) internals so a literal elsewhere in the same shorthand is
    // still seen (e.g. border: 1px solid var(--x)).
    const value = d.value.replace(/var\([^)]*\)/g, " ");
    const emit = (kind: string, literal: string) =>
      out.push({ rule: "T2", component: "look", variant: "", state: "rest", part: "", property: d.prop, message: `literal ${literal} equals a ${kind} token`, measured: literal, expected: `var(--token)` });

    for (const hex of value.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
      const n = norm(hex);
      const a = colorOf(n);
      if (!a) continue;
      for (const t of table.colors) {
        const b = colorOf(t);
        if (b && de(a, b) <= 2.0) { emit("color", hex); break; }
      }
    }
    for (const rgb of value.match(/rgba?\([^)]*\)/g) ?? []) {
      const a = toRgb(rgb);
      if (!a) continue;
      for (const t of table.colors) { const b = colorOf(t); if (b && de(a, b) <= 2.0) { emit("color", rgb); break; } }
    }
    for (const len of value.match(/(?<![\w-])-?\d*\.?\d+(?:px|rem)\b/g) ?? []) {
      const n = pxOf(len);
      if (n === null || n === 0) continue;
      if (table.lengths.some((t) => Math.abs(t - n) <= 0.5)) emit("length", len);
    }
    for (const dur of value.match(/(?<![\w-])\d*\.?\d+(?:ms|s)\b/g) ?? []) {
      const ms = /ms$/.test(dur) ? parseFloat(dur) : parseFloat(dur) * 1000;
      if (ms !== 0 && table.durations.some((t) => Math.abs(t - ms) <= 1)) emit("duration", dur);
    }
  });
  return out;
}

const PHYSICAL_PROP = /^(margin|padding|border|scroll-margin|scroll-padding)-(left|right)(-|$)|^(left|right)$|^border-(top|bottom)-(left|right)-radius$/;
const PHYSICAL_VALUE = /^(text-align|float|clear)$/;

/** RTL: physical declarations in a look file, with the [dir] pair exemption. */
export function rtlFindings(css: string): Finding[] {
  const out: Finding[] = [];
  const root = postcss.parse(css);
  const ruleSetsBoth = (rule: postcss.Rule, prop: string): boolean => {
    const base = prop.replace(/-(left|right)/, "");
    const has = (p: string) => rule.nodes.some((n) => n.type === "decl" && n.prop === p);
    return has(`${base}-left`) && has(`${base}-right`);
  };
  root.walkRules((rule) => {
    // Only an explicit [dir="rtl"] or [dir="ltr"] qualifies; a bare [dir]
    // matches in both directions and must never exempt physical properties.
    const inDir = /\[dir=["']?(rtl|ltr)["']?\]/.test(rule.selector);
    rule.walkDecls((d) => {
      const physicalProp = PHYSICAL_PROP.test(d.prop) && d.prop !== "left" || d.prop === "left" || d.prop === "right";
      const physicalValue = PHYSICAL_VALUE.test(d.prop) && /^(left|right)$/.test(d.value.trim());
      if (!physicalProp && !physicalValue) return;
      // Exemption: inside a [dir] rule that sets both sides explicitly.
      if (inDir && PHYSICAL_PROP.test(d.prop) && ruleSetsBoth(rule, d.prop)) return;
      if (inDir && (d.prop === "left" || d.prop === "right")) {
        const other = d.prop === "left" ? "right" : "left";
        if (rule.nodes.some((n) => n.type === "decl" && n.prop === other)) return;
      }
      const logical = d.prop
        .replace(/left/, "inline-start").replace(/right/, "inline-end")
        .replace(/^text-align$/, "text-align");
      out.push({ rule: "RTL", component: "look", variant: "", state: "rtl", part: "", property: d.prop, message: `${d.prop} is physical; use ${logical}`, measured: `${d.prop}: ${d.value}`, expected: logical });
    });
  });
  return out;
}
