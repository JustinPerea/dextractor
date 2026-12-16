// Rebuild the source's own layout from the extraction (round 58): place the
// extracted components at the measured regions' positions and sizes, styled
// from tokens.json, so the closeness score compares like with like (a rebuild
// of the source) instead of the generic Settings screen.
//
// Every visual value comes from tokens.json (resolved through aliases): a
// region's fill is the colour token nearest to its measured colour (with the
// role token preferred for cards and buttons), its corner radius is the
// radius token nearest to the measured one, text bands and backgrounds use
// token colours, and shadows use the shadow token. Changing a token therefore
// changes the rebuild, and the loop can move the score.

import { writeFileSync } from "node:fs";
import { differenceCiede2000, parse } from "culori";
import { PNG } from "pngjs";
import { aliasTarget, flattenTokens, type TokenDoc } from "./contract/tokens.ts";
import type { ImageExtraction, Region } from "./image.ts";

const de = differenceCiede2000();
const dE = (a: string, b: string) => { try { return de(parse(a)!, parse(b)!); } catch { return Infinity; } };
const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type AnyToken = { $type: string; $value: any; $extensions?: Record<string, any> };
type Flat = Map<string, AnyToken>;

function resolveColor(path: string, flat: Flat, depth = 0): string | null {
  if (depth > 8) return null;
  const t = flat.get(path);
  if (!t) return null;
  if (typeof t.$value === "string") {
    const target = aliasTarget(t.$value);
    return target ? resolveColor(target, flat, depth + 1) : null;
  }
  if (t.$value && typeof t.$value === "object" && typeof t.$value.hex === "string") return t.$value.hex.toLowerCase();
  return null;
}

export type TokenIndex = {
  colors: { path: string; hex: string; reason: string }[];
  radii: { path: string; px: number }[];
  shadows: { path: string; css: string }[];
  fontSizes: Record<string, number>;
  spaces: Record<string, number>;
  borderThick: number;
};

/** The default scales the ratio trick compares against (a token at its default gives ratio 1). */
export const SIZE_DEFAULTS: Record<string, number> = { xs: 12, sm: 14, md: 16, lg: 18, xl: 20, "2xl": 24 };
export const SPACE_DEFAULTS: Record<string, number> = { "1": 4, "2": 8, "3": 12, "4": 16, "5": 20, "6": 24, "8": 32, "10": 40 };

/** The token values the rebuild styles from, resolved through aliases. */
export function tokenIndex(doc: TokenDoc): TokenIndex {
  const flat = flattenTokens(doc) as Flat;
  const colors: TokenIndex["colors"] = [];
  const radii: TokenIndex["radii"] = [];
  const shadows: TokenIndex["shadows"] = [];
  const fontSizes: Record<string, number> = {};
  const spaces: Record<string, number> = {};
  let borderThick = 2;
  for (const [path, t] of flat) {
    const reason = String(t.$extensions?.["com.justinperea.dextractor"]?.reason_kind ?? "?");
    if (t.$type === "color") {
      const hex = resolveColor(path, flat);
      if (hex) colors.push({ path, hex, reason });
    } else if (t.$type === "dimension" && /(^|\.)radius/.test(path) && t.$value?.unit === "px") {
      radii.push({ path, px: Number(t.$value.value) });
    } else if (t.$type === "shadow") {
      const css = shadowCss(t.$value, flat);
      if (css) shadows.push({ path, css });
    } else if (path === "ref.border.width.thick" && t.$value?.unit === "px") {
      borderThick = Number(t.$value.value);
    }
    const fs = /^ref\.font\.size\.(.+)$/.exec(path);
    if (fs && t.$type === "dimension" && t.$value?.unit === "px") fontSizes[fs[1]] = Number(t.$value.value);
    const sp = /^ref\.space\.(.+)$/.exec(path);
    if (sp && t.$type === "dimension" && t.$value?.unit === "px") spaces[sp[1]] = Number(t.$value.value);
  }
  return { colors, radii, shadows, fontSizes, spaces, borderThick };
}

function shadowCss(v: any, flat: Flat): string | null {
  const one = (s: any): string | null => {
    if (!s || typeof s !== "object") return null;
    const len = (x: any) => (typeof x === "number" ? `${x}px` : x && typeof x === "object" ? `${x.value}${x.unit}` : typeof x === "string" ? (aliasTarget(x) ? dimCss(aliasTarget(x)!, flat) : x) : null);
    let color: string | null = null;
    if (typeof s.color === "string") { const t = aliasTarget(s.color); color = t ? resolveColor(t, flat) : s.color; }
    else if (s.color && typeof s.color === "object" && typeof s.color.hex === "string") {
      const h = s.color.hex;
      const a = typeof s.color.alpha === "number" ? s.color.alpha : 1;
      const rgb = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
      color = a < 1 ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})` : h;
    }
    const parts = [len(s.offsetX), len(s.offsetY), len(s.blur), len(s.spread)].filter((x): x is string => !!x);
    if (parts.length < 4 || !color) return null;
    return `${s.inset ? "inset " : ""}${parts.join(" ")} ${color}`;
  };
  const list = Array.isArray(v) ? v.map(one).filter(Boolean) : [one(v)].filter(Boolean);
  return list.length ? (list as string[]).join(", ") : null;
}
function dimCss(path: string, flat: Flat): string | null {
  const t = flat.get(path);
  return t && t.$value && typeof t.$value === "object" ? `${t.$value.value}${t.$value.unit}` : null;
}

function nearestColour(idx: TokenIndex, hex: string, preferred: string[] = []): { path: string; hex: string; deltaE: number } {
  for (const p of preferred) {
    const t = idx.colors.find((c) => c.path === p);
    if (t) {
      const d = dE(t.hex, hex);
      if (d <= 35) return { path: t.path, hex: t.hex, deltaE: d };
    }
  }
  let best = idx.colors[0] ?? { path: "none", hex: hex, reason: "?" }, bestD = Infinity;
  for (const c of idx.colors) { const d = dE(c.hex, hex); if (d < bestD) { bestD = d; best = c; } }
  return { path: best.path, hex: best.hex, deltaE: bestD };
}

function nearestRadius(idx: TokenIndex, px: number | null): { path: string; px: number } {
  if (px === null) return { path: "none", px: 0 };
  let best = idx.radii[0] ?? { path: "none", px }, bestD = Infinity;
  for (const r of idx.radii) { const d = Math.abs(r.px - px); if (d < bestD) { bestD = d; best = r; } }
  return best;
}

function lighten(hex: string, t: number): string {
  const rgb = parse(hex) as any;
  if (!rgb) return hex;
  const to = [1, 1, 1].map((v) => Math.round((v * t + (rgb.r ?? 0) * (1 - t)) * 255));
  return `#${to.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("")}`;
}

/** Ratio of the token value to its default for the scale step nearest `px` (1 at the defaults). */
export function spaceRatio(idx: TokenIndex, px: number): number {
  let best = "1", bestD = Infinity;
  for (const [step, v] of Object.entries(SPACE_DEFAULTS)) { const d = Math.abs(v - px); if (d < bestD) { bestD = d; best = step; } }
  const tok = idx.spaces[best];
  return tok !== undefined && tok > 0 ? tok / SPACE_DEFAULTS[best] : 1;
}
/** Ratio of the font-size token to its default for the step nearest the inferred band size (1 at the defaults). */
export function fontRatio(idx: TokenIndex, bandHeight: number): number {
  const inferred = bandHeight / 0.72;
  let best = "md", bestD = Infinity;
  for (const [step, v] of Object.entries(SIZE_DEFAULTS)) { const d = Math.abs(v - inferred); if (d < bestD) { bestD = d; best = step; } }
  const tok = idx.fontSizes[best];
  return tok !== undefined && tok > 0 ? tok / SIZE_DEFAULTS[best] : 1;
}

export type RebuildMapping = { region: number; kind: string; fill: string; radius: string; glass: boolean };

/**
 * The source's layout rebuilt as one HTML page at the source's pixel size:
 * absolutely positioned regions, text bands and glass-card borders, every
 * colour, radius and shadow read from tokens.json.
 */
export function buildRebuildHtml(extraction: ImageExtraction, tokens: TokenDoc, opts: { mode?: "light" | "dark" } = {}): { html: string; mapping: RebuildMapping[] } {
  const idx = tokenIndex(tokens);
  const mode = opts.mode ?? "light";
  const w = extraction.meta.width, h = extraction.meta.height;
  const bg = extraction.background;
  let pageBg: string;
  if (!bg || bg.kind === "flat") {
    const c = nearestColour(idx, bg?.stops.top ?? extraction.meta.dominant ?? "#ffffff", [`semantic.${mode}.bg.canvas`]);
    pageBg = c.hex;
  } else {
    const top = nearestColour(idx, bg.stops.top, [`semantic.${mode}.bg.canvas`]);
    const bottom = nearestColour(idx, bg.stops.bottom);
    pageBg = `linear-gradient(180deg, ${top.hex} 0%, ${bottom.hex} 100%)`;
  }
  const shadow = idx.shadows.find((s) => s.path === "ref.shadow.sm") ?? idx.shadows[0];
  const all = (extraction.regions ?? []).map((r, i) => ({ r, i }));
  // Containment tree: the smallest other region that contains this one is its parent.
  const parentOf = new Map<number, number | null>();
  for (const { r, i } of all) {
    let best: { i: number; area: number } | null = null;
    for (const { r: o, i: j } of all) {
      if (j === i) continue;
      if (o.x <= r.x && o.y <= r.y && o.x + o.w >= r.x + r.w && o.y + o.h >= r.y + r.h && o.w * o.h > r.w * r.h) {
        const area = o.w * o.h;
        if (!best || area < best.area) best = { i: j, area };
      }
    }
    parentOf.set(i, best ? best.i : null);
  }
  // Token-driven positions: gaps between sibling regions and offsets of children
  // from their parent are scaled by the spacing token nearest to the measured
  // value (ratio 1 at the default scale, so the baseline layout is unchanged).
  const placed = new Map<number, { x: number; y: number }>();
  const roots = all.filter(({ i }) => parentOf.get(i) === null).sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x);
  let prevRoot: { i: number; r: (typeof all)[number]["r"]; y: number } | null = null;
  for (const { r, i } of roots) {
    let x = r.x, y = r.y;
    if (prevRoot) {
      const gap = r.y - (prevRoot.y + prevRoot.r.h);
      if (gap > 0) y = prevRoot.y + prevRoot.r.h + gap * spaceRatio(idx, gap);
    }
    placed.set(i, { x, y });
    prevRoot = { i, r, y };
  }
  // children after their parents (largest first so parents are placed first)
  for (const { r, i } of [...all].sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)) {
    const p = parentOf.get(i);
    if (p === null || p === undefined) continue;
    const pp = placed.get(p) ?? { x: all.find((e) => e.i === p)!.r.x, y: all.find((e) => e.i === p)!.r.y };
    const pr = all.find((e) => e.i === p)!.r;
    const ox = r.x - pr.x, oy = r.y - pr.y;
    placed.set(i, { x: pp.x + ox * spaceRatio(idx, Math.max(1, ox)), y: pp.y + oy * spaceRatio(idx, Math.max(1, oy)) });
  }
  const regions = [...all].sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h);
  const mapping: RebuildMapping[] = [];
  const parts: string[] = [];
  for (const { r, i } of regions) {
    const pos = placed.get(i) ?? { x: r.x, y: r.y };
    const preferred = r.kind === "card" ? [`semantic.${mode}.bg.surface`, "component.card.fill"] : r.kind === "button" ? ["component.button.fill.primary"] : [];
    const fill = nearestColour(idx, r.color, preferred);
    const rad = nearestRadius(idx, r.radiusPx);
    const styles = [
      `left:${pos.x}px`, `top:${pos.y}px`, `width:${r.w}px`, `height:${r.h}px`,
      `background:${fill.hex}`, `border-radius:${rad.px}px`,
    ];
    if (r.glass) styles.push(`border:${idx.borderThick}px solid ${nearestColour(idx, lighten(r.color, 0.42)).hex}`, "box-sizing:border-box");
    if (r.shadowPx || r.glow) { if (shadow) styles.push(`box-shadow:${shadow.css}`); }
    parts.push(`<div class="r" data-region="${i}" data-kind="${esc(r.kind)}" style="${styles.join(";")}"></div>`);
    mapping.push({ region: i, kind: r.kind, fill: fill.path, radius: rad.path, glass: !!r.glass });
    // text bands inside the region: positions follow the spacing tokens nearest
    // the measured offsets/gaps, heights follow the type-scale token nearest the
    // inferred size (ratio 1 at the defaults), colour is the nearest token ink.
    let prevBottom: number | null = null, prevMeasuredBottom: number | null = null;
    for (const b of r.textBands) {
      const ink = nearestColour(idx, b.ink);
      let top: number;
      if (prevBottom === null) {
        const off = Math.max(0, b.y0 - r.y);
        top = pos.y + off * spaceRatio(idx, Math.max(1, off));
      } else {
        const gap = Math.max(0, b.y0 - (prevMeasuredBottom ?? b.y0));
        top = prevBottom + gap * spaceRatio(idx, Math.max(1, gap));
      }
      const h = Math.max(1, b.height * fontRatio(idx, b.height));
      const left = pos.x + (b.x0 - r.x);
      parts.push(`<div class="t" style="left:${left}px;top:${top}px;width:${b.x1 - b.x0 + 1}px;height:${Math.round(h * 100) / 100}px;background:${ink.hex};border-radius:1px"></div>`);
      prevBottom = top + h;
      prevMeasuredBottom = b.y1 + 1;
    }
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Rebuild of the source layout</title>
<style>html,body{margin:0;padding:0;overflow:hidden;width:${w}px;height:${h}px}.r,.t{position:absolute;box-sizing:border-box}</style></head>
<body data-rebuild="1" style="background:${pageBg};position:relative;width:${w}px;height:${h}px">
${parts.join("\n")}
</body></html>`;
  return { html, mapping };
}

const RAMP: [number, [number, number, number]][] = [
  [0, [11, 16, 32]],
  [0.2, [30, 58, 138]],
  [0.45, [245, 158, 11]],
  [0.7, [239, 68, 68]],
  [1, [255, 255, 255]],
];

/** A difference heatmap between the source and a rendered image: deltaE2000 per block on a dark-to-hot ramp. */
export function differenceHeatmap(source: PNG, rendered: PNG, outPath: string, block = 4): { meanDeltaE: number; maxDeltaE: number } {
  const W = source.width, H = source.height;
  const out = new PNG({ width: W, height: H });
  const bx = Math.max(1, Math.floor(W / block)), by = Math.max(1, Math.floor(H / block));
  let sum = 0, max = 0, n = 0;
  const avg = (png: PNG, x0: number, y0: number, x1: number, y1: number) => {
    let r = 0, g = 0, b = 0, c = 0;
    for (let y = y0; y < Math.min(y1, png.height); y++) for (let x = x0; x < Math.min(x1, png.width); x++) {
      const i = (png.width * y + x) << 2;
      if (png.data[i + 3] < 128) continue;
      r += png.data[i]; g += png.data[i + 1]; b += png.data[i + 2]; c++;
    }
    return c ? [r / c, g / c, b / c] : [0, 0, 0];
  };
  const hex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
  const colourAt = (t: number): [number, number, number] => {
    for (let i = 1; i < RAMP.length; i++) {
      if (t <= RAMP[i][0]) {
        const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i];
        const k = (t - t0) / (t1 - t0);
        return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
      }
    }
    return RAMP[RAMP.length - 1][1];
  };
  for (let gy = 0; gy < by; gy++) for (let gx = 0; gx < bx; gx++) {
    const x0 = Math.floor((gx * W) / bx), x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * W) / bx));
    const y0 = Math.floor((gy * H) / by), y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * H) / by));
    const a = avg(source, x0, y0, x1, y1), b = avg(rendered, x0, y0, x1, y1);
    const d = dE(hex(a), hex(b));
    if (Number.isFinite(d)) { sum += d; n++; if (d > max) max = d; }
    const c = colourAt(Math.min(1, (Number.isFinite(d) ? d : 1) / 50)).map(Math.round);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (W * y + x) << 2;
      out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = 255;
    }
  }
  writeFileSync(outPath, PNG.sync.write(out));
  return { meanDeltaE: Math.round((sum / Math.max(1, n)) * 100) / 100, maxDeltaE: Math.round(max * 10) / 10 };
}
