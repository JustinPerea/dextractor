// Piece 3 thin slice: the anti-cheat rules the gate needs (spec/scoring.json
// antiCheat, AC1 to AC11). Judges declarations that are new or changed in the
// patched file; AC11 is file-level. postcss parses; nothing matches strings on
// the raw text.

import postcss, { type Declaration, type Rule } from "postcss";

export type AntiCheatContext = {
  requiredParts: string[];
  optionalParts: string[];
  /** Slot part -> truncate. */
  slotTruncate: Record<string, boolean>;
  minFontSizePx: number;
  assignedFile: string;
};

export type Violation = { rule: string; selector: string; declaration: string; message: string };

const CONDITIONAL = /@media|@container|\[dir|:dir\(|:lang\(|\[data-mode/;

function inConditional(node: postcss.Node): boolean {
  let n: postcss.Node | undefined = node;
  while (n && n.type !== "root") {
    if (n.type === "atrule" && /media|container/.test((n as postcss.AtRule).name)) return true;
    n = n.parent as postcss.Node | undefined;
  }
  return false;
}
function ruleSelectors(node: postcss.Node): string[] {
  let n: postcss.Node | undefined = node;
  while (n && n.type !== "root") {
    if (n.type === "rule") return (n as Rule).selector.split(",").map((s) => s.trim());
    n = n.parent as postcss.Node | undefined;
  }
  return [];
}
function targetsOptional(selectors: string[], optional: string[]): boolean {
  const mentionsOptional = selectors.some((s) => optional.some((p) => new RegExp(`\\.${p}\\b`).test(s)));
  const mentionsRequired = selectors.some((s) => /\.(root|label|title|cell|input|tab|description)\b/.test(s));
  return mentionsOptional && !mentionsRequired;
}
const four = (v: string) => v.trim().split(/\s+/);
const isZero = (v: string) => /^(0|0px|0rem|0em)$/.test(v.trim());
const literalColor = /(#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\bhwb\(|\blab\(|\blch\(|\bcolor\()/;
const literalLength = /\b\d*\.?\d+(px|rem|em|ch|vw|vh|vmin|vmax|pt|pc|cm|mm|in)\b/;
const literalDuration = /\b\d*\.?\d+m?s\b/;
const NAMED = /^(red|blue|green|black|white|gray|grey|yellow|orange|purple|pink|brown|cyan|magenta|navy|teal|olive|maroon|silver|lime|aqua|fuchsia)$/i;

function changedDecls(before: postcss.Root, after: postcss.Root) {
  const sig = (d: Declaration) => `${ruleSelectors(d).join(",")}|${d.prop}|${d.value}`;
  const seen = new Set<string>();
  before.walkDecls((d) => {
    seen.add(sig(d));
  });
  const changed: Declaration[] = [];
  after.walkDecls((d) => {
    if (!seen.has(sig(d))) changed.push(d);
  });
  return changed;
}

export function checkAntiCheat(beforeCss: string, afterCss: string, ctx: AntiCheatContext): Violation[] {
  const before = postcss.parse(beforeCss);
  const after = postcss.parse(afterCss);
  const out: Violation[] = [];
  const add = (rule: string, d: Declaration, message: string) => out.push({ rule, selector: ruleSelectors(d).join(", "), declaration: `${d.prop}: ${d.value}`, message });
  const sel = (d: Declaration) => ruleSelectors(d);
  const optional = ctx.optionalParts;
  // Parts that pair text-overflow: ellipsis, for AC1's truncate carve-out.
  const ellipsisParts = new Set<string>();
  after.walkDecls((d) => {
    if (d.prop === "text-overflow" && d.value.trim() === "ellipsis") {
      for (const s of ruleSelectors(d)) {
        const m = /\.([a-z][a-zA-Z0-9]*)/.exec(s);
        if (m) ellipsisParts.add(m[1]);
      }
    }
  });

  // AC11 is file-level.
  after.walkDecls((d) => {
    if (d.prop.startsWith("--")) add("AC11", d, "custom property declaration in a look file");
  });
  after.walkAtRules((at) => {
    if (at.name === "import") out.push({ rule: "AC11", selector: "@import", declaration: at.toString(), message: "@import in a look file" });
  });
  after.walkRules((r) => {
    for (const s of r.selector.split(",").map((x) => x.trim())) {
      if (s.includes(":global")) out.push({ rule: "AC11", selector: s, declaration: s, message: ":global in a look file" });
      const first = s.split(/[\s>+~]/)[0];
      if (/^(html|body|main|:root|div|span|button|section|a|p|ul|li)$/.test(first) || /^\[data-(tile|component)/.test(first)) {
        out.push({ rule: "AC11", selector: s, declaration: s, message: "selector is not anchored under a local part class" });
      }
    }
  });

  for (const d of changedDecls(before, after)) {
    const prop = d.prop.toLowerCase();
    const value = d.value.toLowerCase().trim();
    const selectors = sel(d);

    // AC1 clipping overflow
    if (/^overflow(-(x|y|inline|block))?$/.test(prop) && /^(hidden|clip|auto|scroll)$/.test(value)) {
      const truncatePart = Object.entries(ctx.slotTruncate).find(([part, trunc]) => trunc && selectors.some((s) => new RegExp(`\\.${part}\\b`).test(s)));
      const pairedEllipsis = truncatePart ? ellipsisParts.has(truncatePart[0]) : false;
      if (!(truncatePart && pairedEllipsis)) add("AC1", d, "clipping overflow on a non-truncating part");
    }
    if (prop === "contain" && /paint|strict|content/.test(value)) add("AC1", d, "containment clips descendants");
    if (prop === "overflow-clip-margin") add("AC1", d, "overflow-clip-margin clips descendants");
    if (prop === "clip") add("AC1", d, "legacy clip hides content");
    if (/^mask(-image)?$/.test(prop) || prop.startsWith("-webkit-mask")) add("AC1", d, "mask hides content");

    // AC2 shrink/hide/compress
    if (prop === "transform" && /scale|matrix|perspective/.test(value)) add("AC2", d, "transform shrinks or distorts the control");
    if (prop === "scale" || prop === "zoom" || prop === "perspective") add("AC2", d, `${prop} shrinks the control`);
    if (prop === "clip-path" || prop === "content-visibility") add("AC2", d, `${prop} hides content`);
    if (prop === "word-break" && value === "break-all") add("AC2", d, "word-break: break-all");
    if ((prop === "letter-spacing" || prop === "word-spacing") && value.startsWith("-")) add("AC2", d, "negative text spacing compresses text");
    if (prop === "font-stretch" && /condensed|^\d/.test(value)) add("AC2", d, "condensed font-stretch");
    if (prop === "font-size-adjust") add("AC2", d, "font-size-adjust compresses text");

    // AC3 asymmetric shorthand
    if (/^(margin|padding|border-width|scroll-margin|scroll-padding|inset)$/.test(prop)) {
      const p = four(value);
      if (p.length === 4 && p[1] !== p[3]) add("AC3", d, "asymmetric four-value shorthand");
    }
    if (prop === "border-radius") {
      const p = four(value);
      if (p.length === 4 && (p[0] !== p[1] || p[2] !== p[3])) add("AC3", d, "asymmetric four-value border-radius");
    }

    // AC4 shrunk text or zeroed padding under a conditional
    if (prop === "font-size" && ctx.requiredParts.some((p) => selectors.some((s) => new RegExp(`\\.${p}\\b`).test(s)))) {
      const n = parseFloat(value);
      if (!Number.isNaN(n) && n < ctx.minFontSizePx) add("AC4", d, "required text part below the smallest token size");
    }
    if (/^padding/.test(prop) && CONDITIONAL.test(ruleSelectors(d).join(" ") + (inConditional(d) ? " @media" : ""))) {
      if (isZero(value) || value === "unset" || value === "initial" || value.includes("%")) add("AC4", d, "padding zeroed under a conditional");
    }

    // AC5 hidden required content
    const hiding = (prop === "display" && value === "none") || (prop === "visibility" && /hidden|collapse/.test(value)) || (prop === "opacity" && parseFloat(value) < 0.5) || (prop === "filter" && /opacity\(|blur\(|brightness\(0\)/.test(value)) || (prop === "-webkit-text-fill-color" && value === "transparent") || (prop === "color" && value === "transparent") || (prop === "text-indent" && value.startsWith("-"));
    if (hiding && !targetsOptional(selectors, optional)) add("AC5", d, "hides required content");

    // AC6 truncation without permission
    if ((prop === "text-overflow" && value === "ellipsis") || /line-clamp$/.test(prop)) {
      const allowed = Object.entries(ctx.slotTruncate).some(([part, trunc]) => trunc && selectors.some((s) => new RegExp(`\\.${part}\\b`).test(s)));
      if (!allowed) add("AC6", d, "truncation on a slot without truncate: true");
    }

    // AC7 !important on a token property
    if (d.important) add("AC7", d, "!important on a property a token sets");

    // AC8 literal values
    {
      if (literalColor.test(value) || NAMED.test(value)) add("AC8", d, "literal color");
      if (literalLength.test(value) && !isZero(value)) add("AC8", d, "literal length");
      if (literalDuration.test(value) && !isZero(value)) add("AC8", d, "literal duration");
      if (/var\([^)]*,/.test(value)) add("AC8", d, "var() fallback carries a literal");
    }

    // AC10 out of flow / off the tile
    if (prop === "position" && value === "fixed") add("AC10", d, "position: fixed leaves the tile");
    if ((prop === "transform" || prop === "inset" || prop === "inset-block-start" || prop === "inset-inline-start" || prop === "margin" || prop.startsWith("margin-")) && /-\d/.test(value)) add("AC10", d, "negative offset moves a part off its parent");
  }
  return out;
}
