// Normalizer (piece 4): raw website signals -> tokens.json (DTCG 2025.10).
//
// Deterministic, no model. Input is a dembrandt BrandingResult (normalized to
// its tight form) plus a sourceId; output is the token document the serializers
// (generator/tokens-css.ts, generator/design-md.ts) and the component generator
// read. Every token carries provenance and a reason_kind, and every base
// semantic contrast pair is repaired to WCAG 2.2 AA in both modes before the
// document leaves here (plan 3.2).
//
// The token paths are the same set the piece-3 thin slice hand-wrote, so a real
// extraction feeds the same recipes the Button was built against.

import { clampChroma, formatHex, oklch as toOklch, rgb as toRgb, wcagContrast } from "culori";
import { EXT, aliasTarget, basePairs, validateTokens, type ColorValue, type DextractorExt, type Provenance, type TokenDoc } from "./contract/tokens.ts";

// ---- color helpers ---------------------------------------------------------

type Okl = { l: number; c: number; h: number };

/** OKLCH of a hex, with hue in degrees and a numeric hue (achromatic -> 0). */
export function oklchOf(hex: string): Okl {
  const o = toOklch(hex);
  if (!o) throw new Error(`unparseable color: ${hex}`);
  return { l: o.l ?? 0, c: o.c ?? 0, h: Number.isFinite(o.h) ? (o.h as number) : 0 };
}

/** Clamp an OKLCH color into sRGB and return its exact hex. */
export function hexOf({ l, c, h }: Okl): string {
  const clamped = clampChroma({ mode: "oklch", l: Math.max(0, Math.min(1, l)), c: Math.max(0, c), h }, "rgb");
  return formatHex(clamped)!.toLowerCase();
}

/**
 * A DTCG color value. The stored oklch components are re-derived from the final
 * hex so the hex/oklch agreement rule always holds (the contract allows 1.5/255).
 */
export function colorValue(hex: string, alpha?: number): ColorValue {
  const o = oklchOf(hex);
  const v: ColorValue = {
    colorSpace: "oklch",
    components: [round(o.l, 4), round(o.c, 4), round(o.h, 2)],
    hex: hex.toLowerCase(),
  };
  if (alpha !== undefined && alpha < 1) v.alpha = round(alpha, 3);
  return v;
}

function round(n: number, p: number): number {
  const f = 10 ** p;
  return Math.round(n * f) / f;
}

function contrast(a: string, b: string): number {
  return wcagContrast(a, b);
}

// ---- token assembly --------------------------------------------------------

type Builder = {
  set: (path: string, $type: string, $value: unknown, $description: string, ext: DextractorExt) => void;
  has: (path: string) => boolean;
  get: (path: string) => { $type: string; $value: unknown; $description: string; $extensions: Record<string, unknown> & Record<string, DextractorExt> } | undefined;
};

function makeBuilder(): Builder {
  const flat = new Map<string, any>();
  const builder: Builder & { __flat: Map<string, any> } = {
    __flat: flat,
    set(path, $type, $value, $description, ext) {
      flat.set(path, { $type, $value, $description, $extensions: { [EXT]: ext } });
    },
    has: (path) => flat.has(path),
    get: (path) => flat.get(path),
  };
  return builder;
}

/** Expand a flat path->token map into nested DTCG groups. */
function expand(flat: Map<string, any>): TokenDoc {
  const root: any = {};
  for (const [path, token] of flat) {
    const parts = path.split(".");
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      node[parts[i]] ??= {};
      node = node[parts[i]];
    }
    node[parts[parts.length - 1]] = token;
  }
  return root;
}

function prov(source: string, method: Provenance["method"], evidence: string, confidence: number, instances?: number): Provenance {
  const p: Provenance = { source, method, evidence, confidence };
  if (instances !== undefined) p.instances = instances;
  return p;
}

// How this extraction measured its source; the palette of a screenshot is a
// pixel cluster, not a computed style, and the provenance says which.
let measuredMethod: "computed-style" | "pixel-cluster" | "pdf-text" = "computed-style";
function measured(source: string, evidence: string, confidence = 0.85, instances?: number): DextractorExt {
  return { provenance: [prov(source, measuredMethod, evidence, confidence, instances)], reason_kind: "measured" };
}
function derived(evidence: string, confidence = 0.6): DextractorExt {
  return { provenance: [prov("dextractor", "derived", evidence, confidence)], reason_kind: "derived" };
}
/** A value a vision pass or the pixel type pass inferred from a picture: evidence, but weaker than a measurement. */
function inferred(evidence: string, confidence = 0.45, method: "vision-read" | "pixel-band" = "vision-read"): DextractorExt {
  return { provenance: [prov("dextractor", method, evidence, confidence)], reason_kind: "inferred" };
}
function deflt(evidence: string): DextractorExt {
  return { provenance: [prov("dextractor", "default", evidence, 0.4)], reason_kind: "default" };
}

// ---- input shape -----------------------------------------------------------

type Style = { family: string; size: string; weight: string | number; lineHeight?: string; count?: number; context?: string; fallbacks?: string[] | string };
/** What a vision pass can read from a picture, with a confidence per group. */
export type VisionRead = {
  typeSizes?: Record<string, number>;
  radius?: Record<string, number>;
  spacing?: Record<string, number>;
  density?: "compact" | "spacious";
  confidence?: number;
  note?: string;
};

export type Signal = {
  /** Optional vision read, from a Claude Code turn looking at the picture. */
  vision?: VisionRead;
  /** How the source was measured: a live page, pixels, or a PDF. */
  method?: "computed-style" | "pixel-cluster" | "pdf-text";
  /** Optional measured transition, from the motion route. */
  motion?: { durationMs: number; easing: { name: string; bezier: [number, number, number, number]; rms: number } };
  sourceId: string;
  sourceLabel: string;
  url: string;
  result: {
    colors: { palette?: { normalized: string; count: number; confidence: string }[]; semantic?: Record<string, string>; cssVariables?: Record<string, unknown> };
    typography: {
      styles: Style[];
      sources?: { googleFonts?: string[] };
      /** Type estimated from measured pixel text bands (image route): sizes and weights are inferred, never measured. */
      pixel?: {
        sizes: { bandHeightPx: number; fontSizePx: number; weight: number | null; weightBasis?: string | null; lineHeightPx: number | null; lineHeightRatio: number | null; count: number }[];
        lineHeight: { normal: number; spacingPx: number; sizePx: number; count: number } | null;
        weights: number[];
      };
    };
    spacing: { scaleType?: string; commonValues: { px: number | string; count?: number }[] };
    borderRadius: { values: { value: string; count: number }[] };
    borders?: { widths?: { value: string; count: number }[] };
    shadows?: { shadow: string; count: number }[];
    components: {
      buttons?: ButtonLike[];
      inputs?: InputLike[] | { text?: InputLike[] };
      badges?: BadgeLike[] | { all?: BadgeLike[] };
    };
    meta?: { httpStatus?: number | null; fontsReady?: boolean; contentLength?: number; degraded?: string[] };
  };
};

type ButtonLike = { box?: { height: number; lineHeight: string; minHeight: string } | null; states?: { default?: { padding?: string; borderRadius?: string; backgroundColor?: string; color?: string } }; fontSize?: string; fontWeight?: string | number };
type InputLike = { box?: { height: number; lineHeight: string } | null; padding?: string; borderRadius?: string };
type BadgeLike = { padding?: string; borderRadius?: string; backgroundColor?: string; color?: string; fontSize?: string };

// ---- parse helpers ---------------------------------------------------------

function pxOf(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v !== "string") return null;
  const m = /(-?\d+(?:\.\d+)?)\s*px/.exec(v);
  if (m) return Number(m[1]);
  const r = /(-?\d+(?:\.\d+)?)\s*rem/.exec(v);
  if (r) return Number(r[1]) * 16;
  return null;
}

function firstPx(...vals: unknown[]): number | null {
  for (const v of vals) {
    const n = pxOf(v);
    if (n !== null) return n;
  }
  return null;
}

/** The better-contrast of black and white against a fill (used when the fill is derived). */
function bestLabel(fillHex: string): string {
  return wcagContrast(fillHex, "#000000") >= wcagContrast(fillHex, "#ffffff") ? "#000000" : "#ffffff";
}

/** Parse a computed CSS color (rgb/rgba/hex) to a six-digit hex, or null when transparent. */
function hexFromCss(css: string | undefined): string | null {
  if (!css) return null;
  const s = css.trim();
  if (s === "transparent" || /rgba?\(0,\s*0,\s*0,\s*0\)/.test(s)) return null;
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  const rgb = toRgb(s);
  if (!rgb) return null;
  if (typeof rgb.alpha === "number" && rgb.alpha === 0) return null;
  const hex = formatHex(rgb);
  return hex ? hex.toLowerCase() : null;
}

/** First horizontal and vertical component of a CSS padding/border shorthand. */
function paddingParts(padding: string | undefined): { block: number; inline: number } | null {
  if (!padding) return null;
  const nums = padding.split(/\s+/).map(pxOf).filter((n): n is number => n !== null);
  if (!nums.length) return null;
  const [a, b = a, c = a, d = b] = nums; // t r b l
  return { block: a === c ? a : Math.round((a + c) / 2), inline: b === d ? b : Math.round((b + d) / 2) };
}

const NEUTRAL_STEPS = [0, 50, 100, 200, 300, 500, 600, 700, 900, 950];
// Target OKLCH lightness for each neutral step (a typical neutral ramp).
const NEUTRAL_L: Record<number, number> = { 0: 1, 50: 0.976, 100: 0.949, 200: 0.895, 300: 0.822, 500: 0.62, 600: 0.5, 700: 0.4, 900: 0.24, 950: 0.18 };

const SIZE_STEPS: [string, number][] = [["xs", 12], ["sm", 14], ["md", 16], ["lg", 18], ["xl", 20], ["2xl", 24]];
const SPACE_STEPS: [string, number][] = [["1", 4], ["2", 8], ["3", 12], ["4", 16], ["5", 20], ["6", 24], ["8", 32], ["10", 40]];
const DEFAULT_SPRINGS: Record<string, [number, number, number]> = { smooth: [180, 28, 1], quick: [300, 30, 0.8], snap: [420, 32, 0.6] };

// ---- the normalizer --------------------------------------------------------

export type NormalizeResult = { tokens: TokenDoc; stats: { total: number; measured: number; derived: number; default: number; inferred: number; repaired: number } };

export function normalize(signal: Signal): NormalizeResult {
  measuredMethod = signal.method ?? "computed-style";
  const b = makeBuilder();
  const src = signal.sourceId;
  const palette = (signal.result.colors.palette ?? []).filter((c) => c.count > 0 && /^#[0-9a-fA-F]{6}$/.test(c.normalized));
  const semanticPrimary = signal.result.colors.semantic?.primary;

  // --- neutrals -------------------------------------------------------------
  const neutrals = palette
    .map((c) => ({ hex: c.normalized.toLowerCase(), count: c.count, ...oklchOf(c.normalized) }))
    .filter((c) => c.c < 0.05)
    .sort((a, b2) => b2.l - a.l);
  const refNeutral: Record<number, string> = {};
  for (const step of NEUTRAL_STEPS) {
    const target = NEUTRAL_L[step];
    const near = neutrals.reduce<null | (typeof neutrals)[number]>((best, c) => (best === null || Math.abs(c.l - target) < Math.abs(best.l - target) ? c : best), null);
    if (near && Math.abs(near.l - target) <= 0.04) {
      refNeutral[step] = near.hex;
      b.set(`ref.color.neutral.${step}`, "color", colorValue(near.hex), `Measured neutral at OKLCH lightness ${round(near.l, 3)}, used ${near.count} times on ${signal.sourceLabel}.`, measured(src, `palette neutral ${near.hex}`, 0.8, near.count));
    } else {
      // Interpolate in OKLCH between white and the darkest measured neutral.
      const dark = neutrals[neutrals.length - 1] ?? { hex: "#111114", l: 0.18, c: 0.004, h: 286 };
      const hue = near?.h ?? dark.h;
      const chroma = near?.c ?? dark.c;
      const t = target;
      const hex = hexOf({ l: t, c: Math.min(chroma, 0.02), h: hue });
      refNeutral[step] = hex;
      b.set(`ref.color.neutral.${step}`, "color", colorValue(hex), `Neutral step ${step}, interpolated in OKLCH between measured neutrals to fill the ramp.`, derived(`oklch(l=${round(t, 3)}, c=${round(Math.min(chroma, 0.02), 3)}, h=${round(hue, 1)}) from measured neutrals`, 0.55));
    }
  }

  // --- accent ---------------------------------------------------------------
  const accents = palette
    .map((c) => ({ hex: c.normalized.toLowerCase(), count: c.count, ...oklchOf(c.normalized) }))
    .filter((c) => c.c >= 0.05)
    .sort((a, b2) => b2.c * Math.log1p(b2.count) - a.c * Math.log1p(a.count));
  const primaryHex = (semanticPrimary && /^#[0-9a-fA-F]{6}$/.test(semanticPrimary) ? semanticPrimary : accents[0]?.hex ?? "#2457d6").toLowerCase();
  const pOkl = oklchOf(primaryHex);
  const accentHue = pOkl.h;
  const accentChroma = Math.max(0.08, Math.min(0.28, pOkl.c || 0.16));
  const accentSteps: [number, number, number][] = [
    // [step, lightness, chroma factor]
    [50, 0.96, 0.18],
    [300, 0.78, 0.7],
    [600, Math.min(0.6, Math.max(0.45, pOkl.l)), 1],
    [700, Math.min(0.5, Math.max(0.36, pOkl.l - 0.08)), 1],
  ];
  const refAccent: Record<number, string> = {};
  for (const [step, l, cf] of accentSteps) {
    const isMain = step === 600;
    const fromPalette = isMain && accents.some((a) => a.hex === primaryHex);
    const hex = fromPalette ? primaryHex : hexOf({ l, c: accentChroma * cf, h: accentHue });
    refAccent[step] = hex;
    if (fromPalette) {
      b.set(`ref.color.accent.${step}`, "color", colorValue(hex), `Measured accent, the most chromatic high-frequency color on ${signal.sourceLabel}.`, measured(src, `palette accent ${hex}`, 0.85, accents.find((a) => a.hex === primaryHex)?.count));
    } else {
      b.set(`ref.color.accent.${step}`, "color", colorValue(hex), `Accent ramp step ${step}, generated from the measured accent hue ${round(accentHue, 1)}.`, derived(`oklch(l=${round(l, 3)}, c=${round(accentChroma * cf, 3)}, h=${round(accentHue, 1)}) from ${semanticPrimary && !fromPalette ? "the declared semantic primary" : "measured accent"}`, 0.6));
    }
  }

  // --- status hues (derived from the accent, fixed hue angles) --------------
  // Status roles are not classified by the extractor, so they are derived, not
  // measured. Hues follow common convention; chroma follows the accent.
  const statusHue: Record<string, number> = { danger: 25, warning: 75, success: 150, info: 255 };
  const refStatus: Record<string, Record<string, string>> = {};
  for (const [tone, hue] of Object.entries(statusHue)) {
    const c = Math.min(0.18, Math.max(0.1, accentChroma * 0.9));
    refStatus[tone] = {
      fg: hexOf({ l: 0.45, c, h: hue }),
      bg: hexOf({ l: 0.96, c: 0.03, h: hue }),
      border: hexOf({ l: 0.78, c: 0.08, h: hue }),
    };
    for (const part of ["fg", "bg", "border"] as const) {
      b.set(`ref.color.${tone}.${part}`, "color", colorValue(refStatus[tone][part]), `Status ${tone} ${part}, derived from a fixed ${hue}° hue and the measured accent chroma (status colors are not classified on the source).`, derived(`oklch with hue ${hue}° and chroma from the accent`, 0.55));
    }
  }

  // --- typography -----------------------------------------------------------
  const styles = signal.result.typography.styles ?? [];
  // dembrandt returns fallbacks sometimes as an array and sometimes as a
  // comma-separated string; a bare string must not be spread into characters.
  const parseFams = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.map(String);
    if (typeof v === "string") return v.split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    return [];
  };
  const isMono = (name: string) => /mono|courier|consolas|menlo|monaco/i.test(name);
  const GENERIC = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace"]);
  const familyCounts = new Map<string, { n: number; fallbacks: string[] }>();
  for (const s of styles) {
    if (!s.family) continue;
    const fam = String(s.family).replace(/^["']|["']$/g, "").trim();
    if (fam.length <= 1) continue; // a split font stack leaves single letters
    const cur = familyCounts.get(fam) ?? { n: 0, fallbacks: parseFams(s.fallbacks) };
    cur.n += s.count ?? 1;
    familyCounts.set(fam, cur);
  }
  const byCount = [...familyCounts.entries()].sort((a, b2) => b2[1].n - a[1].n);
  const sansEntry = byCount.find(([fam]) => !isMono(fam));
  const monoEntry = byCount.find(([fam]) => isMono(fam));
  const cleanFallbacks = (list: string[]) => list.filter((f) => f.length > 1 && !GENERIC.has(f.toLowerCase())).slice(0, 3);
  const familyValue = sansEntry ? [sansEntry[0], ...cleanFallbacks(sansEntry[1].fallbacks), "system-ui", "sans-serif"] : ["system-ui", "sans-serif"];
  b.set("ref.font.family.sans", "fontFamily", familyValue, sansEntry ? `Measured primary (non-monospace) font family on ${signal.sourceLabel}, by usage, with generic fallbacks.` : `No non-monospace font family measured; system sans assumed.`, sansEntry ? measured(src, `typography family ${sansEntry[0]}`, 0.85, sansEntry[1].n) : deflt("no sans typography family in the extraction"));
  const monoValue = monoEntry ? [monoEntry[0], ...cleanFallbacks(monoEntry[1].fallbacks), "ui-monospace", "monospace"] : ["ui-monospace", "monospace"];
  b.set("ref.font.family.mono", "fontFamily", monoValue, monoEntry ? `Measured monospace family on ${signal.sourceLabel}.` : "Monospace family for code and numeric cells.", monoEntry ? measured(src, `typography family ${monoEntry[0]}`, 0.8, monoEntry[1].n) : deflt("monospace is a stable default, not measured per site"));

  const measuredSizes = styles.map((s) => pxOf(s.size)).filter((n): n is number => n !== null);
  const pixelSizes = signal.result.typography.pixel?.sizes ?? [];
  for (const [name, target] of SIZE_STEPS) {
    const near = measuredSizes.reduce<number | null>((best, n) => (best === null || Math.abs(n - target) < Math.abs(best - target) ? n : best), null);
    const useMeasured = near !== null && Math.abs(near - target) <= 1;
    // A pixel text band gives an inferred size: the band height is measured,
    // the font size is estimated from it (0.72 cap-height ratio). The estimate
    // is only trusted to confirm a step it matches exactly (within 0.5 px):
    // moving a step by 1 px would push the default 16 px inherited text off
    // the scale and turn every such element into a T1 finding.
    const pixelNear = pixelSizes.reduce<{ s: (typeof pixelSizes)[number]; d: number } | null>((best, s) => {
      const d = Math.abs(s.fontSizePx - target);
      return d <= 0.5 && (!best || d < best.d) ? { s, d } : best;
    }, null);
    const seen = signal.vision?.typeSizes?.[name];
    const value = useMeasured ? near! : pixelNear ? pixelNear.s.fontSizePx : seen ?? target;
    const prov = useMeasured
      ? measured(src, `computed font-size ${value}px`, 0.85, measuredSizes.filter((n) => n === value).length)
      : pixelNear
        ? inferred(`measured ink band ${pixelNear.s.bandHeightPx}px tall -> estimated font size ${pixelNear.s.fontSizePx}px (0.72 cap-height ratio), ${pixelNear.s.count} band(s)`, 0.45, "pixel-band")
        : seen !== undefined
          ? inferred(`vision read of the type scale: ${name} at ${seen}px${signal.vision?.note ? ` (${signal.vision.note})` : ""}`, signal.vision?.confidence ?? 0.45)
          : deflt(`default size ${target}px`);
    b.set(`ref.font.size.${name}`, "dimension", { value, unit: "px" }, useMeasured ? `Measured type size near ${target}px on ${signal.sourceLabel}.` : pixelNear ? `Type size ${name} inferred from a measured ${pixelNear.s.bandHeightPx}px ink band in the picture; lower confidence than a measurement.` : seen !== undefined ? `Type size ${name} read from the picture by a vision pass; lower confidence than a measurement.` : `Type size ${name}, a default where the source had no matching measured size.`, prov);
  }
  const measuredWeights = styles.map((s) => (typeof s.weight === "number" ? s.weight : Number(s.weight))).filter((n) => Number.isFinite(n));
  const pixelWeights = signal.result.typography.pixel?.weights ?? [];
  const pixelWeightSizes = pixelSizes.filter((s) => s.weight !== null);
  for (const [name, target] of [["regular", 400], ["medium", 500], ["semibold", 600]] as [string, number][]) {
    const near = measuredWeights.reduce<number | null>((best, n) => (best === null || Math.abs(n - target) < Math.abs(best - target) ? n : best), null);
    const useMeasured = near !== null && Math.abs(near - target) <= 50;
    // Pixel weights are inferred from ink stroke thickness: regular (400) or
    // bold (700) only, and only when the stroke ratio separates cleanly. A
    // bold band fills the semibold step with 700 (the source has no 600).
    const pWeight = !useMeasured && target === 400 && pixelWeights.includes(400) ? 400
      : !useMeasured && target === 600 && pixelWeights.includes(600) ? 600
      : !useMeasured && target === 600 && pixelWeights.includes(700) ? 700
      : null;
    const value = useMeasured ? near! : pWeight ?? target;
    const pSize = pWeight === null ? null : pixelWeightSizes.find((s) => s.weight === pWeight);
    const prov = useMeasured
      ? measured(src, `computed font-weight ${value}`, 0.8)
      : pWeight !== null
        ? inferred(`pixel text bands: stroke thickness ${pSize?.weightBasis ?? "separates as " + pWeight} -> ${pWeight === 700 ? "bold (700)" : "regular (400)"}`, 0.45, "pixel-band")
        : deflt(`default weight ${target}`);
    b.set(`ref.font.weight.${name}`, "fontWeight", value, useMeasured ? `Measured font weight near ${target} on ${signal.sourceLabel}.` : pWeight !== null ? `Font weight ${name} inferred from measured ink stroke thickness in the picture.` : `Font weight ${name}, a default where the source had no matching measured weight.`, prov);
  }
  // Line-height as a unitless ratio derived from measured lineHeight / size.
  const ratios = styles
    .map((s) => {
      const size = pxOf(s.size);
      const lh = pxOf(s.lineHeight);
      return size && lh ? lh / size : null;
    })
    .filter((n): n is number => n !== null && n > 0.8 && n < 2.2);
  const pixelLh = signal.result.typography.pixel?.lineHeight;
  const normal = ratios.length ? round(ratios.reduce((a, n) => a + n, 0) / ratios.length, 2) : pixelLh ? pixelLh.normal : 1.5;
  const lhExt = ratios.length
    ? derived(`mean measured line-height ratio ${round(normal, 3)} over ${ratios.length} styles`, 0.7)
    : pixelLh
      ? inferred(`measured line spacing ${pixelLh.spacingPx}px over an inferred ${pixelLh.sizePx}px size, ${pixelLh.count} line pair(s)`, 0.45, "pixel-band")
      : deflt("no line-height measured; 1.5 assumed");
  b.set("ref.font.lineHeight.tight", "number", round(normal * 0.83, 2), `Tight line height, ${round(normal * 0.83, 2)}× the body ratio.`, lhExt);
  b.set("ref.font.lineHeight.normal", "number", normal, ratios.length ? `Normal line height, the mean measured line-height ratio on ${signal.sourceLabel}.` : pixelLh ? `Normal line height, inferred from the measured pixel line spacing on ${signal.sourceLabel}.` : `Normal line height, 1.5 where the source gave none.`, lhExt);

  // --- space ----------------------------------------------------------------
  const measuredSpace = (signal.result.spacing.commonValues ?? []).map((v) => pxOf(v.px)).filter((n): n is number => n !== null && n > 0);
  for (const [name, target] of SPACE_STEPS) {
    const near = measuredSpace.reduce<number | null>((best, n) => (best === null || Math.abs(n - target) < Math.abs(best - target) ? n : best), null);
    const useMeasured = near !== null && Math.abs(near - target) <= 1;
    const seen = signal.vision?.spacing?.[name];
    const value = useMeasured ? near! : seen ?? target;
    const prov = useMeasured
      ? measured(src, `computed spacing ${value}px`, 0.8, measuredSpace.filter((n) => n === value).length)
      : seen !== undefined
        ? inferred(`vision read of the spacing rhythm: step ${name} at ${seen}px`, signal.vision?.confidence ?? 0.45)
        : deflt(`default spacing ${target}px`);
    b.set(`ref.space.${name}`, "dimension", { value, unit: "px" }, useMeasured ? `Measured spacing step near ${target}px on ${signal.sourceLabel}.` : seen !== undefined ? `Spacing step ${name} read from the picture by a vision pass; lower confidence than a measurement.` : `Spacing step ${name}, a default where the source had no matching measured value.`, prov);
  }

  // --- radius ---------------------------------------------------------------
  const measuredRadius = (signal.result.borderRadius.values ?? []).map((v) => pxOf(v.value)).filter((n): n is number => n !== null && n >= 0 && n < 999).sort((a, b2) => a - b2);
  const radiusTargets: [string, number][] = [["sm", 4], ["md", 8], ["lg", 12]];
  for (const [name, target] of radiusTargets) {
    const near = measuredRadius.reduce<number | null>((best, n) => (best === null || Math.abs(n - target) < Math.abs(best - target) ? n : best), null);
    const useMeasured = near !== null && Math.abs(near - target) <= 1.5;
    const seen = signal.vision?.radius?.[name];
    const value = useMeasured ? near! : seen ?? target;
    const prov = useMeasured
      ? measured(src, `computed border-radius ${value}px`, 0.8)
      : seen !== undefined
        ? inferred(`vision read of the corner radius: ${name} at ${seen}px`, signal.vision?.confidence ?? 0.45)
        : deflt(`default radius ${target}px`);
    b.set(`ref.radius.${name}`, "dimension", { value, unit: "px" }, useMeasured ? `Measured corner radius near ${target}px on ${signal.sourceLabel}.` : seen !== undefined ? `Corner radius ${name} read from the picture by a vision pass; lower confidence than a measurement.` : `Corner radius ${name}, a default where the source had no matching measured value.`, prov);
  }
  // A measured pill (any radius at or above 999px) makes the pill token measured.
  const pillMeasured = (signal.result.borderRadius.values ?? []).some((v) => (pxOf(v.value) ?? 0) >= 999);
  b.set("ref.radius.pill", "dimension", { value: 9999, unit: "px" }, pillMeasured ? `Measured pill radius on ${signal.sourceLabel}.` : "Fully rounded radius for pills and badges.", pillMeasured ? measured(src, "computed border-radius >= 999px", 0.75) : deflt("9999px is a stable default for a pill"));

  // --- border widths --------------------------------------------------------
  const measuredBorders = (signal.result.borders?.widths ?? []).map((v) => pxOf(v.value)).filter((n): n is number => n !== null && n > 0);
  for (const [name, target] of [["thin", 1], ["thick", 2]] as [string, number][]) {
    const useMeasured = measuredBorders.includes(target);
    b.set(`ref.border.width.${name}`, "dimension", { value: target, unit: "px" }, useMeasured ? `Measured border width on ${signal.sourceLabel}.` : `Border width ${name}, a default where the source had no matching measured width.`, useMeasured ? measured(src, `computed border-width ${target}px`, 0.8) : deflt(`default border width ${target}px`));
  }

  // --- shadow ---------------------------------------------------------------
  const shadowRaw = signal.result.shadows?.[0]?.shadow;
  const parsed = shadowRaw ? parseShadow(shadowRaw) : null;
  if (parsed) {
    b.set("ref.shadow.sm", "shadow", parsed, `Measured box shadow on ${signal.sourceLabel}.`, measured(src, `computed box-shadow "${shadowRaw}"`, 0.7));
  } else {
    b.set("ref.shadow.sm", "shadow", defaultShadow(2, 1, 0.08), "Small shadow, a default where the source gave none.", deflt("no shadow measured"));
  }
  b.set("ref.shadow.md", "shadow", parsed ? parseShadow(shadowRaw!)! : defaultShadow(12, 4, 0.12), parsed ? `Measured box shadow on ${signal.sourceLabel} (also used for the medium elevation).` : "Medium shadow, a default where the source gave none.", parsed ? measured(src, `computed box-shadow "${shadowRaw}"`, 0.65) : deflt("no shadow measured"));

  // --- state opacity and springs (defaults) ---------------------------------
  b.set("ref.state.hover.opacity", "number", 0.08, "State-layer opacity for hover; a standard value, not measured per site.", deflt("state-layer opacity default"));
  b.set("ref.state.pressed.opacity", "number", 0.12, "State-layer opacity for pressed; a standard value, not measured per site.", deflt("state-layer opacity default"));
  for (const [name, [stiffness, damping, mass]] of Object.entries(DEFAULT_SPRINGS)) {
    const e = deflt(`design.justinperea.com spring ${name}`);
    b.set(`ref.motion.spring.${name}.stiffness`, "number", stiffness, `Spring ${name} stiffness (default motion).`, e);
    b.set(`ref.motion.spring.${name}.damping`, "number", damping, `Spring ${name} damping (default motion).`, e);
    b.set(`ref.motion.spring.${name}.mass`, "number", mass, `Spring ${name} mass (default motion).`, e);
  }
  const motion = signal.motion;
  b.set("ref.motion.duration.fast", "duration", { value: motion?.durationMs ?? 150, unit: "ms" },
    motion ? `Measured transition duration on ${signal.sourceLabel}.` : "Fast transition duration, a default where the source gave none.",
    motion ? measured(src, `screen recording: ${motion.durationMs} ms transition`, 0.8) : deflt("default duration 150ms"));
  b.set("ref.motion.duration.normal", "duration", { value: 250, unit: "ms" }, "Normal transition duration, a default where the source gave none.", deflt("default duration 250ms"));
  // The standard easing always exists, so a look file can name it unconditionally:
  // measured from a recording when the source gave one, the CSS ease-out curve
  // otherwise.
  b.set("ref.motion.easing.standard", "cubicBezier",
    motion ? motion.easing.bezier : [0, 0, 0.58, 1],
    motion ? `Easing fitted to the recorded transition (closest of a fixed set, rms ${motion.easing.rms}).` : "Standard easing: the CSS ease-out curve, a default where the source gave none.",
    motion ? derived(`fit of ${motion.easing.name} to the measured progress curve`, 0.6) : deflt("default easing ease-out"));

  // --- semantic roles -------------------------------------------------------
  const light = {
    "bg.canvas": refNeutral[0],
    "bg.surface": refNeutral[50],
    "bg.subtle": refNeutral[100],
    "fg.primary": refNeutral[900],
    "fg.muted": refNeutral[600],
    "border.default": refNeutral[200],
    "border.strong": refNeutral[500],
    "accent.primary": refAccent[600],
    "accent.on-primary": refNeutral[0],
    "accent.subtle": refAccent[50],
    "status.danger.fg": refStatus.danger.fg,
    "status.danger.bg": refStatus.danger.bg,
    "status.danger.border": refStatus.danger.border,
    "status.warning.fg": refStatus.warning.fg,
    "status.warning.bg": refStatus.warning.bg,
    "status.warning.border": refStatus.warning.border,
    "status.success.fg": refStatus.success.fg,
    "status.success.bg": refStatus.success.bg,
    "status.success.border": refStatus.success.border,
    "status.info.fg": refStatus.info.fg,
    "status.info.bg": refStatus.info.bg,
    "status.info.border": refStatus.info.border,
    "disabled.fg": refNeutral[500],
    "disabled.bg": refNeutral[100],
    "disabled.border": refNeutral[200],
    "focus.ring": refAccent[600],
  } as Record<string, string>;

  const ROLE_USE: Record<string, { use: DextractorExt["use"]; on?: string[] }> = {
    "bg.canvas": { use: "decorative" },
    "bg.surface": { use: "decorative" },
    "bg.subtle": { use: "decorative" },
    "fg.primary": { use: "text", on: ["bg.canvas", "bg.surface"] },
    "fg.muted": { use: "text", on: ["bg.canvas", "bg.surface"] },
    "border.default": { use: "non-text", on: ["bg.canvas", "bg.surface"] },
    "border.strong": { use: "non-text", on: ["bg.canvas", "bg.surface"] },
    "accent.primary": { use: "text", on: ["bg.canvas", "bg.surface"] },
    "accent.on-primary": { use: "text", on: ["accent.primary"] },
    "accent.subtle": { use: "decorative" },
    "disabled.fg": { use: "text", on: ["disabled.bg"] },
    "disabled.bg": { use: "decorative" },
    "disabled.border": { use: "non-text", on: ["disabled.bg"] },
    "focus.ring": { use: "non-text", on: ["bg.canvas", "bg.surface"] },
  };
  for (const tone of ["danger", "warning", "success", "info"]) {
    ROLE_USE[`status.${tone}.fg`] = { use: "text", on: [`status.${tone}.bg`, "bg.canvas"] };
    ROLE_USE[`status.${tone}.bg`] = { use: "decorative" };
    ROLE_USE[`status.${tone}.border`] = { use: "non-text", on: [`status.${tone}.bg`] };
  }

  // --- dark mode (derived bands, plan 3.2) ----------------------------------
  const darkBands: Record<string, number> = {
    "bg.canvas": 0.14, "bg.surface": 0.19, "bg.subtle": 0.24,
    "fg.primary": 0.95, "fg.muted": 0.72,
    "border.default": 0.36, "border.strong": 0.52,
  };
  const dark: Record<string, string> = {};
  const neutralHue = neutrals[0]?.h ?? 286;
  const neutralChroma = Math.min(0.012, neutrals[0]?.c ?? 0.004);
  for (const [role, l] of Object.entries(darkBands)) dark[role] = hexOf({ l, c: neutralChroma, h: neutralHue });
  const accentDarkL = 0.68;
  dark["accent.primary"] = hexOf({ l: accentDarkL, c: accentChroma * 0.9, h: accentHue });
  dark["accent.on-primary"] = hexOf({ l: accentDarkL > 0.6 ? 0.16 : 0.98, c: 0.01, h: accentHue });
  dark["accent.subtle"] = hexOf({ l: 0.24, c: accentChroma * 0.25, h: accentHue });
  for (const [tone, hue] of Object.entries(statusHue)) {
    dark[`status.${tone}.fg`] = hexOf({ l: 0.78, c: Math.min(0.14, accentChroma * 0.8), h: hue });
    dark[`status.${tone}.bg`] = hexOf({ l: 0.2, c: 0.05, h: hue });
    dark[`status.${tone}.border`] = hexOf({ l: 0.42, c: 0.08, h: hue });
  }
  dark["disabled.fg"] = hexOf({ l: 0.45, c: 0.008, h: neutralHue });
  dark["disabled.bg"] = hexOf({ l: 0.16, c: 0.008, h: neutralHue });
  dark["disabled.border"] = hexOf({ l: 0.22, c: 0.008, h: neutralHue });
  dark["focus.ring"] = dark["accent.primary"];

  // --- contrast repair ------------------------------------------------------
  const repaired: Record<string, { from: string; to: string; against: string }> = {};
  const modeColors: Record<"light" | "dark", Record<string, string>> = { light: { ...light }, dark: { ...dark } };
  const needsOf = (role: string) => (ROLE_USE[role]?.use === "text" ? 4.5 : ROLE_USE[role]?.use === "non-text" ? 3 : 0);
  const repairMode = (mode: "light" | "dark") => {
    const colors = modeColors[mode];
    // Repeat because a repair to one role can be checked against another that moved.
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      for (const role of Object.keys(colors)) {
        const need = needsOf(role);
        if (!need) continue;
        for (const on of ROLE_USE[role]?.on ?? []) {
          const bg = colors[on];
          if (!bg) continue;
          const fg = colors[role];
          if (contrast(fg, bg) >= need) continue;
          const bgL = oklchOf(bg).l;
          const fgO = oklchOf(fg);
          const dir = fgO.l <= bgL ? -1 : 1; // move away from the background
          let l = fgO.l;
          let hex = fg;
          for (let i = 0; i < 400; i++) {
            l = Math.max(0, Math.min(1, l + dir * 0.005));
            hex = hexOf({ l, c: fgO.c, h: fgO.h });
            if (contrast(hex, bg) >= need) break;
            if (l === 0 || l === 1) break;
          }
          colors[role] = hex;
          repaired[`semantic.${mode}.${role}`] = { from: fg, to: hex, against: `semantic.${mode}.${on}` };
          changed = true;
        }
      }
      if (!changed) break;
    }
  };
  repairMode("light");
  repairMode("dark");

  // A semantic role whose final hex equals a ref color becomes an alias, so a
  // swap that rewrites ref values flows through to every semantic role.
  const refByHex = new Map<string, string>();
  for (const step of NEUTRAL_STEPS) refByHex.set(refNeutral[step], `ref.color.neutral.${step}`);
  for (const [step] of accentSteps) refByHex.set(refAccent[step], `ref.color.accent.${step}`);
  for (const [tone, parts] of Object.entries(refStatus)) for (const part of ["fg", "bg", "border"] as const) refByHex.set(parts[part], `ref.color.${tone}.${part}`);
  const semanticValue = (hex: string): unknown => (refByHex.has(hex) ? `{${refByHex.get(hex)}}` : colorValue(hex));

  const semanticExt = (role: string, mode: "light" | "dark", base: DextractorExt): DextractorExt => {
    const ext: DextractorExt = { ...base, provenance: [...base.provenance], use: ROLE_USE[role]?.use };
    if (ROLE_USE[role]?.on) ext.on = ROLE_USE[role]!.on;
    const rep = repaired[`semantic.${mode}.${role}`];
    if (rep) ext.adjusted = { forAA: { from: rep.from, to: rep.to, against: rep.against } };
    return ext;
  };
  const roleDescription = (role: string, mode: "light" | "dark") => {
    if (mode === "dark") return `Dark-mode ${role}, derived from elevation-ordered lightness bands${repaired[`semantic.dark.${role}`] ? " and repaired for WCAG AA" : ""}.`;
    if (role.startsWith("status.")) return `Light-mode ${role}, a status color derived from a fixed hue and the accent.`;
    return `Light-mode ${role}${repaired[`semantic.light.${role}`] ? ", repaired for WCAG AA" : ""}.`;
  };
  for (const role of Object.keys(light)) {
    const lightVal = semanticValue(modeColors.light[role]);
    // A light role that aliases a ref token inherits that token's reason_kind,
    // so a derived ramp step is never reported as measured.
    const alias = aliasTarget(lightVal);
    const refKind = alias ? (b.get(alias)?.$extensions[EXT] as DextractorExt | undefined)?.reason_kind : undefined;
    const base: DextractorExt = repaired[`semantic.light.${role}`]
      ? derived(`repaired for WCAG AA from ${repaired[`semantic.light.${role}`].from}`, 0.6)
      : role.startsWith("status.")
        ? derived("fixed status hue with measured accent chroma", 0.55)
        : refKind === "derived"
          ? derived(`aliases ${alias}, a derived ramp step`, 0.6)
          : refKind === "default"
            ? deflt(`aliases ${alias}, a default value`)
            : measured(src, `semantic color ${role}`, 0.75);
    b.set(`semantic.light.${role}`, "color", lightVal, roleDescription(role, "light"), semanticExt(role, "light", base));
    b.set(`semantic.dark.${role}`, "color", semanticValue(modeColors.dark[role]), roleDescription(role, "dark"), semanticExt(role, "dark", derived(`elevation band for ${role}`, 0.55)));
  }

  // --- component tokens -----------------------------------------------------
  addComponents(b, signal, src, primaryHex, refNeutral[0]);

  // --- validate and assemble ------------------------------------------------
  const doc = (b as unknown as { __flat: Map<string, any> }).__flat;
  const tokens = expand(doc);
  const check = validateTokens(tokens);
  if (!check.valid) {
    const msgs = [...check.schemaErrors, ...check.issues.map((i) => `${i.path}: ${i.rule} ${i.message}`)];
    throw new Error(`normalizer produced an invalid tokens.json:\n  ${msgs.slice(0, 20).join("\n  ")}`);
  }
  const pairs = basePairs(tokens);
  const failing = pairs.filter((p) => !p.pass);
  if (failing.length) {
    throw new Error(`base semantic pairs still fail after repair:\n  ${failing.map((p) => `${p.mode} ${p.role} on ${p.on}: ${p.ratio.toFixed(2)} < ${p.needs}`).join("\n  ")}`);
  }

  const all = [...doc.values()];
  const count = (k: string) => all.filter((t) => t.$extensions[EXT].reason_kind === k).length;
  return {
    tokens,
    stats: { total: all.length, measured: count("measured"), derived: count("derived"), default: count("default"), inferred: count("inferred"), repaired: Object.keys(repaired).length },
  };
}

// ---- components ------------------------------------------------------------

function addComponents(b: Builder, signal: Signal, src: string, accentHex: string, onAccentHex: string) {
  const comp = signal.result.components;
  const buttons = Array.isArray(comp.buttons) ? comp.buttons : [];
  const inputsRaw = comp.inputs;
  const inputs = Array.isArray(inputsRaw) ? inputsRaw : inputsRaw?.text ?? [];
  const badgesRaw = comp.badges;
  const badges = Array.isArray(badgesRaw) ? badgesRaw : badgesRaw?.all ?? [];

  const btn = buttons.find((x) => x.box?.height) ?? buttons[0];
  const mdHeight = btn?.box?.height ?? 36;
  const lineHeight = firstPx(btn?.box?.lineHeight) ?? 20;
  const pad = paddingParts(btn?.states?.default?.padding);
  const btnRadius = firstPx(btn?.states?.default?.borderRadius) ?? 8;

  const heightExt = btn?.box?.height ? measured(src, `button box height ${mdHeight}px`, 0.85, buttons.length) : deflt("default button height 36px");
  b.set("component.button.height.md", "dimension", { value: Math.round(mdHeight), unit: "px" }, btn?.box?.height ? `Measured button height on ${signal.sourceLabel}.` : "Button height, a default where the source had none.", heightExt);
  const smHeight = Math.max(24, Math.round(mdHeight) - 4);
  b.set("component.button.height.sm", "dimension", { value: smHeight, unit: "px" }, "Small button height, 4px under the measured medium height.", derived(`measured medium height ${Math.round(mdHeight)}px minus 4px`, 0.6));
  b.set("component.button.line-height", "dimension", { value: lineHeight, unit: "px" }, btn?.box?.lineHeight ? `Measured button line-height on ${signal.sourceLabel}.` : "Button line-height, a default where the source had none.", btn?.box?.lineHeight ? measured(src, `button line-height ${lineHeight}px`, 0.75) : deflt("default line-height 20px"));

  const inlineExt = pad ? measured(src, `button padding "${btn?.states?.default?.padding}"`, 0.8) : deflt("default inline padding 16px");
  b.set("component.button.padding-inline.md", "dimension", { value: pad?.inline ?? 16, unit: "px" }, pad ? `Measured button inline padding on ${signal.sourceLabel}.` : "Button inline padding, a default where the source had none.", inlineExt);
  b.set("component.button.padding-block.md", "dimension", { value: pad?.block ?? 8, unit: "px" }, pad ? `Measured button block padding on ${signal.sourceLabel}.` : "Button block padding, a default where the source had none.", pad ? measured(src, `button padding "${btn?.states?.default?.padding}"`, 0.8) : deflt("default block padding 8px"));
  b.set("component.button.radius", "dimension", { value: btnRadius, unit: "px" }, `Button corner radius, measured from the reference button.`, btn?.states?.default?.borderRadius ? measured(src, `button border-radius ${btnRadius}px`, 0.8) : deflt("default button radius 8px"));
  // Measured component fills (plan 3.2): the pass-1 button uses the fill the
  // reference actually painted, not the AA-repaired semantic role.
  // Plan 3.2: a measured fill keeps the measured label. When the fill is
  // derived (the extractor gave no button background), the label is derived
  // from that fill too (the better-contrast of black and white); pairing a
  // derived fill with a label measured against a different fill would report
  // our derivation as the site's contrast defect.
  const btnFill = hexFromCss(btn?.states?.default?.backgroundColor);
  const btnText = hexFromCss(btn?.states?.default?.color);
  const fillHex = btnFill ?? accentHex;
  // A measured fill with a measured label that cannot be read (under 4.5:1) is
  // repaired to the better-contrast label of that same fill and marked derived.
  // linear.app reports a #ffffff button with a #f7f8f8 label (1.06:1); keeping
  // both would report the site pair as our contrast defect and leave no patch a
  // fixer could make, because G5 pins the Rest instance to those token values.
  const pairUnreadable = !!(btnFill && btnText && wcagContrast(btnFill, btnText) < 4.5);
  const labelHex = btnFill ? (btnText && !pairUnreadable ? btnText : bestLabel(btnFill)) : bestLabel(accentHex);
  const fillKind = btnFill ? "measured" : "derived";
  const labelKind = btnFill && btnText && !pairUnreadable ? "measured" : "derived";
  b.set("component.button.fill.primary", "color", colorValue(fillHex), btnFill ? `Measured primary button fill on ${signal.sourceLabel}.` : `Primary button fill: the extractor gave no button background, so the measured accent ${accentHex} stands in (derived).`, btnFill ? measured(src, `button background ${btnFill}`, 0.85, buttons.length) : derived(`no measured button fill; the measured accent ${accentHex} stands in`, 0.6));
  b.set("component.button.text.primary", "color", colorValue(labelHex), labelKind === "measured" ? `Measured primary button text color on ${signal.sourceLabel}.` : `Primary button text color: derived from the ${fillKind} fill ${fillHex} as the better-contrast of black and white.`, labelKind === "measured" ? measured(src, `button color ${labelHex}`, 0.85, buttons.length) : derived(`derived from the ${fillKind} fill ${fillHex}`, 0.6));

  const input = inputs.find((x) => x.box?.height) ?? inputs[0];
  const inputPad = paddingParts(input?.padding);
  b.set("component.input.height", "dimension", { value: input?.box?.height ? Math.round(input.box.height) : 36, unit: "px" }, input?.box?.height ? `Measured input height on ${signal.sourceLabel}.` : "Input height, a default where the source had none.", input?.box?.height ? measured(src, `input box height ${Math.round(input.box.height)}px`, 0.8) : deflt("default input height 36px"));
  b.set("component.input.padding-inline", "dimension", { value: inputPad?.inline ?? 12, unit: "px" }, inputPad ? `Measured input inline padding on ${signal.sourceLabel}.` : "Input inline padding, a default where the source had none.", inputPad ? measured(src, `input padding "${input?.padding}"`, 0.75) : deflt("default input padding 12px"));
  const inputRadius = firstPx(input?.borderRadius);
  b.set("component.input.radius", "dimension", { value: inputRadius ?? 4, unit: "px" }, inputRadius !== null ? `Measured input corner radius on ${signal.sourceLabel}.` : "Input corner radius, a default where the source had none.", inputRadius !== null ? measured(src, `input border-radius ${inputRadius}px`, 0.75) : deflt("default input radius 4px"));

  const badge = badges[0];
  const badgePad = paddingParts(badge?.padding);
  b.set("component.badge.padding-inline", "dimension", { value: badgePad?.inline ?? 8, unit: "px" }, badgePad ? `Measured badge inline padding on ${signal.sourceLabel}.` : "Badge inline padding, a default where the source had none.", badgePad ? measured(src, `badge padding "${badge?.padding}"`, 0.75) : deflt("default badge padding 8px"));
  const badgeRadius = firstPx(badge?.borderRadius);
  b.set("component.badge.radius", "dimension", { value: badgeRadius ?? 9999, unit: "px" }, badgeRadius !== null ? `Measured badge corner radius on ${signal.sourceLabel}.` : "Badge corner radius, a default where the source had none.", badgeRadius !== null ? measured(src, `badge border-radius ${badgeRadius}px`, 0.7) : deflt("default badge radius (pill)"));
  const badgeFill = badge?.backgroundColor && /^#/.test(badge.backgroundColor) ? badge.backgroundColor : null;
  if (badgeFill) {
    b.set("component.badge.fill.danger", "color", colorValue(badgeFill), `Measured badge fill on ${signal.sourceLabel}.`, measured(src, `badge background ${badgeFill}`, 0.7));
  } else {
    const dangerBg = "#f4c7c3";
    b.set("component.badge.fill.danger", "color", colorValue(dangerBg), "Badge danger fill, a default where the source had no measured badge.", deflt("default badge fill"));
  }

  b.set("component.table.row-height", "dimension", { value: 45, unit: "px" }, "Table row height, derived from the spacing scale (the extractor does not measure tables).", derived("spacing scale, no table measured", 0.5));
  b.set("component.card.padding", "dimension", { value: 24, unit: "px" }, "Card padding, derived from the spacing scale (the extractor does not measure cards).", derived("spacing scale, no card measured", 0.5));
}

// ---- shadow parsing --------------------------------------------------------

function defaultShadow(blur: number, y: number, alpha: number) {
  return {
    color: colorValue("#111114", alpha),
    offsetX: { value: 0, unit: "px" },
    offsetY: { value: y, unit: "px" },
    blur: { value: blur, unit: "px" },
    spread: { value: 0, unit: "px" },
  };
}

/** Best-effort parse of a CSS box-shadow into a DTCG shadow value. */
function parseShadow(css: string): ReturnType<typeof defaultShadow> | null {
  const s = css.trim();
  const colorMatch = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\))/.exec(s);
  // CSS allows a unitless 0 (a measured shadow "0 3px 5px ..."): read numbers
  // with or without px so the offsets and blur land in the right fields.
  const nums = (s.replace(colorMatch?.[0] ?? "", "").match(/-?\d+(?:\.\d+)?(?:px)?/g) ?? []).map((t) => parseFloat(t)).filter((n) => Number.isFinite(n));
  if (nums.length < 2) return null;
  const [x, y, blur = 0, spread = 0] = nums as number[];
  let hex = "#111114";
  let alpha = 0.12;
  if (colorMatch) {
    const c = colorMatch[0];
    if (c.startsWith("#")) {
      hex = c.length === 4 ? `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}` : c.slice(0, 7).toLowerCase();
      if (c.length === 9) alpha = parseInt(c.slice(7, 9), 16) / 255;
    } else {
      const o = toRgb(c);
      if (o) {
        hex = formatHex(o)!.toLowerCase();
        alpha = typeof o.alpha === "number" ? o.alpha : 1;
      }
    }
  }
  return {
    color: colorValue(hex, alpha),
    offsetX: { value: x, unit: "px" },
    offsetY: { value: y, unit: "px" },
    blur: { value: blur, unit: "px" },
    spread: { value: spread, unit: "px" },
  };
}
