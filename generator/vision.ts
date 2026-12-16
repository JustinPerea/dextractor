// The vision pass: a Fireworks vision model through Nexus names what the
// pixels cannot — the type family, and what each region is (a button, a pill,
// a card). Every claim is checked against the pixels before it is used: a
// bounding box must sit inside the image and be occupied by non-background
// pixels; numeric reads must be plausible. Claims that pass are marked
// inferred (never measured); claims that fail are dropped and reported.

import { fireworksHttpError } from "./fireworks.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { differenceCiede2000, parse } from "culori";

export type VisionClaim = { kind: string; bbox: [number, number, number, number]; label?: string | null; state?: string | null };
export type VisionReadRaw = { fontFamilyGuess?: unknown; typeScalePx?: unknown; radiusPx?: unknown; spacingPx?: unknown; components?: unknown; confidence?: unknown; notes?: unknown };

export type CheckedVision = {
  read: {
    fontFamilyGuess: string | null;
    typeScalePx: Record<string, number>;
    radiusPx: Record<string, number>;
    spacingPx: Record<string, number>;
    components: VisionClaim[];
    confidence: number;
    notes: string;
  };
  dropped: { claim: string; why: string }[];
};

const KINDS = new Set(["button", "badge", "card", "input", "switch", "tab", "table", "text"]);
const STATES = new Set(["default", "disabled", "checked", "open", "hover", "pressed", "focus-visible"]);

const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function nums(o: unknown, keys: string[], lo: number, hi: number, dropped: { claim: string; why: string }[], what: string): Record<string, number> {
  const out: Record<string, number> = {};
  const src = (o && typeof o === "object" ? o : {}) as Record<string, unknown>;
  for (const k of keys) {
    const v = int(src[k]);
    if (v === null || v < lo || v > hi) {
      if (src[k] !== undefined) dropped.push({ claim: `${what}.${k} = ${JSON.stringify(src[k])}`, why: `not a plausible ${what} value (${lo}-${hi})` });
      continue;
    }
    out[k] = v;
  }
  return out;
}

/** Check a vision read against the pixels; returns the claims that survive. */
export function checkVisionRead(raw: VisionReadRaw, png: PNG, bgHex: string): CheckedVision {
  const dropped: { claim: string; why: string }[] = [];
  const w = png.width, h = png.height;

  const family = typeof raw.fontFamilyGuess === "string" && raw.fontFamilyGuess.trim() && raw.fontFamilyGuess.length <= 80 ? raw.fontFamilyGuess.trim() : null;
  if (raw.fontFamilyGuess != null && !family) dropped.push({ claim: `fontFamilyGuess = ${JSON.stringify(raw.fontFamilyGuess)}`, why: "not a short string" });
  const typeScalePx = nums(raw.typeScalePx, ["xs", "sm", "md", "lg", "xl", "2xl"], 4, 96, dropped, "typeScalePx");
  const radiusPx = nums(raw.radiusPx, ["sm", "md", "lg"], 0, 999, dropped, "radiusPx");
  const spacingPx = nums(raw.spacingPx, ["1", "2", "3", "4", "5", "6", "8", "10"], 1, 256, dropped, "spacingPx");
  const components: VisionClaim[] = [];
  const claims = Array.isArray(raw.components) ? raw.components : [];
  // occupancy: sample a grid inside the bbox; the claim needs a bbox that is
  // not just the page background. A near-white card on a near-white canvas is
  // within a few deltaE of the background, so "background" here means pixels
  // within 6 deltaE of the background colour; a bbox is occupied when fewer
  // than 85% of its samples are background.
  const occupied = (bbox: [number, number, number, number]): number => {
    const [x, y, bw, bh] = bbox;
    let bgLike = 0, n = 0;
    for (let yy = y + 2; yy < y + bh - 2 && yy < h; yy += Math.max(1, Math.floor(bh / 16))) {
      for (let xx = x + 2; xx < x + bw - 2 && xx < w; xx += Math.max(1, Math.floor(bw / 16))) {
        if (xx < 0 || yy < 0) continue;
        const i = (w * yy + xx) << 2;
        const hex = `#${[png.data[i], png.data[i + 1], png.data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
        n++;
        if (deltaOf(hex, bgHex) <= 6) bgLike++;
      }
    }
    return n ? 1 - bgLike / n : 0;
  };
  for (const c of claims as Record<string, unknown>[]) {
    const kind = typeof c.kind === "string" ? c.kind : "";
    const bbox = Array.isArray(c.bbox) ? c.bbox.map((v) => int(v)) : [];
    const state = typeof c.state === "string" && STATES.has(c.state) ? c.state : "default";
    const label = typeof c.label === "string" && c.label.trim() ? c.label.trim().slice(0, 80) : null;
    if (!KINDS.has(kind)) { dropped.push({ claim: `component kind ${JSON.stringify(c.kind)}`, why: "unknown kind" }); continue; }
    if (bbox.length !== 4 || bbox.some((v) => v === null || v === undefined)) { dropped.push({ claim: `component ${kind} bbox ${JSON.stringify(c.bbox)}`, why: "bbox is not four numbers" }); continue; }
    const [x, y, bw, bh] = bbox as [number, number, number, number];
    if (x < 0 || y < 0 || bw <= 0 || bh <= 0 || x + bw > w || y + bh > h) { dropped.push({ claim: `component ${kind} bbox [${bbox}]`, why: "bbox outside the image" }); continue; }
    if (bw * bh < 100) { dropped.push({ claim: `component ${kind} bbox [${bbox}]`, why: "bbox too small to check" }); continue; }
    const occ = occupied(bbox as [number, number, number, number]);
    if (occ < 0.15) { dropped.push({ claim: `component ${kind} at [${bbox}]${label ? ` "${label}"` : ""}`, why: `bbox is ${Math.round((1 - occ) * 100)}% background; the pixels do not show it` }); continue; }
    components.push({ kind, bbox: [x, y, bw, bh], label, state });
  }
  const confidence = clamp(typeof raw.confidence === "number" && Number.isFinite(raw.confidence) ? raw.confidence : 0.45, 0, 1);
  return { read: { fontFamilyGuess: family, typeScalePx, radiusPx, spacingPx, components, confidence, notes: typeof raw.notes === "string" ? raw.notes.slice(0, 300) : "" }, dropped };
}

function deltaOf(hex: string, bgHex: string): number {
  // cheap RGB distance in 0-100 scale, enough for "is this background"
  const a = parseInt(hex.slice(1), 16), b = parseInt(bgHex.slice(1), 16);
  return (Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255))) / 3;
}

export type VisionResult = { checked: CheckedVision; served: string; inputTokens: number; outputTokens: number; ms: number };

/** Ask a Fireworks vision model through Nexus to read the image; then check every claim against the pixels. */
export async function visionRead(opts: { base: string; key: string; model: string; png: PNG; scale: number }): Promise<VisionResult> {
  const { base, key, model, png, scale } = opts;
  // Keep the upload small: scale to 1024 px on the long side when larger.
  let shot = png;
  if (Math.max(png.width, png.height) > 1024) {
    const dir = mkdtempSync(join(tmpdir(), "dex-vision-"));
    try {
      const big = join(dir, "in.png"), small = join(dir, "small.png");
      const fs = await import("node:fs");
      fs.writeFileSync(big, PNG.sync.write(png));
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", big, "-vf", "scale='min(1024,iw)':-1", small]);
      shot = PNG.sync.read(fs.readFileSync(small));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  const b64 = PNG.sync.write(shot).toString("base64");
  const system = "You read design mockups for a token extractor. Reply with ONLY a JSON object, no prose, no code fence.";
  const user = `This design mockup is ${png.width}x${png.height} image pixels; the device scale is ${scale}, so CSS pixels are image pixels divided by ${scale}. Read it and reply with ONLY this JSON:\n{"fontFamilyGuess": "<family name or null>", "typeScalePx": {"xs": n, "sm": n, "md": n, "lg": n, "xl": n, "2xl": n}, "radiusPx": {"sm": n, "md": n, "lg": n}, "spacingPx": {"1": n, "2": n, "3": n, "4": n, "5": n, "6": n, "8": n, "10": n}, "components": [{"kind": "button|badge|card|input|switch|tab|table|text", "bbox": [x, y, w, h], "label": "<text or null>", "state": "default|disabled|checked|open"}], "confidence": <number between 0 and 1>, "notes": "<one line>"}\nAll sizes and boxes in IMAGE pixels. Only name components you can actually see.`;
  const t0 = performance.now();
  const res = await fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-fireworks-api-key": key, "anthropic-version": "2023-06-01" },
    // A model that thinks before answering spends tokens on the reasoning
    // block; 4096 was exhausted by the thinking alone on a real UI screenshot
    // and the reply carried no text. Give the answer room to follow.
    body: JSON.stringify({ model, max_tokens: 16384, messages: [{ role: "user", content: [ { type: "image", source: { type: "base64", media_type: "image/png", data: b64 } }, { type: "text", text: user } ] }], system }),
  });
  const body = await res.text();
  if (!res.ok) throw fireworksHttpError("vision", res.status, body, res.headers);
  const j = JSON.parse(body) as { model?: string; content?: { type: string; text?: string; thinking?: string }[]; usage?: { input_tokens?: number; output_tokens?: number }; stop_reason?: string };
  const text = (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  const first = text.indexOf("{"); const last = text.lastIndexOf("}");
  const snippet = (s: string) => s.replace(/\s+/g, " ").slice(0, 160);
  if (first < 0 || last <= first) {
    const types = (j.content ?? []).map((c) => `${c.type}(${String(c.text ?? c.thinking ?? "").length})`).join(", ") || "(no content)";
    throw new Error(`vision reply has no JSON object (HTTP ${res.status}, ${text.length} chars: ${snippet(text) || "(empty)"}; content: ${types}; stop: ${j.stop_reason ?? "?"})`);
  }
  let raw: VisionReadRaw;
  try { raw = JSON.parse(text.slice(first, last + 1)) as VisionReadRaw; }
  catch (e) { throw new Error(`vision reply JSON did not parse (${text.length} chars: ${snippet(text.slice(first, first + 160))})`); }
  const checked = checkVisionRead(raw, png, dominantHex(png));
  return { checked, served: j.model ?? model, inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0, ms: Math.round(performance.now() - t0) };
}

function dominantHex(png: PNG): string {
  const w = png.width;
  const i = (w * (png.height - 1)) << 2;
  return `#${[png.data[i], png.data[i + 1], png.data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
