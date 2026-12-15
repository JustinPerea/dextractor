// Piece 3 thin slice: the fidelity gate (G5) measured per instance, as the
// revised spec requires. The Rest tile's [data-component] instances are
// captured before and after a patch; each instance's changed share and box
// delta must stay under the limits, and its token invariants must hold.

import type { Page } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { differenceCiede2000, parse, formatHex } from "culori";

const deltaE = differenceCiede2000();

export type Style = Record<string, string | string[]>;
export type InstanceShot = { png: PNG; style: Style };

export async function captureRestInstances(page: Page, component?: string): Promise<InstanceShot[]> {
  const selector = component ? `[data-tile][data-component="${component}"]` : "[data-component]";
  const boxes = await page.$$eval(selector, (els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: Math.round(r.width), height: Math.round(r.height) };
    }),
  );
  const out: InstanceShot[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.width <= 0 || b.height <= 0) continue;
    try {
    const buf = await page.screenshot({ clip: b, animations: "disabled", fullPage: true });
    const style = await page.evaluate(({ selector, i }) => {
      const el = document.querySelectorAll(selector)[i] as HTMLElement;
      const root = (el.firstElementChild ?? el) as HTMLElement;
      const label = (el.querySelector('[data-part="label"], [data-slot="label"], .label') ?? root) as HTMLElement;
      const cs = getComputedStyle(root);
      const ls = getComputedStyle(label);
      return {
        "background-color": cs.backgroundColor,
        color: ls.color,
        "border-color": [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor],
        "border-radius": [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius],
        "font-family": ls.fontFamily,
        "font-size": ls.fontSize,
        "font-weight": ls.fontWeight,
      } as Style;
    }, { selector, i });
    out.push({ png: PNG.sync.read(buf), style });
    } catch { continue; }
  }
  return out;
}

function padCentered(img: PNG, w: number, h: number, bg: [number, number, number]): PNG {
  if (img.width === w && img.height === h) return img;
  const out = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) out.data.set([...bg, 255], i * 4);
  PNG.bitblt(img, out, 0, 0, img.width, img.height, Math.floor((w - img.width) / 2), Math.floor((h - img.height) / 2));
  return out;
}

function flatten(css: string, canvas: string): string {
  const c = parse(css), bg = parse(canvas);
  if (!c || !bg) return css;
  const rc = c as any, rb = bg as any;
  const a = rc.alpha ?? 1;
  return formatHex({ mode: "rgb", r: rc.r * a + rb.r * (1 - a), g: rc.g * a + rb.g * (1 - a), b: rc.b * a + rb.b * (1 - a) });
}
const fam = (s: string) => s.split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase();
const num = (s: string) => parseFloat(s);

export type FidelityLimits = { maxChangedShare: number; maxBoxDeltaHeightPx: number; maxBoxDeltaWidthPx: number; colorDeltaE2000Max: number; radiusTolerancePx: number; fontSizeTolerancePx: number };

/** Returns refusal reasons; empty means the patch passes G5. */
export function fidelityViolations(before: InstanceShot[], after: InstanceShot[], canvas: string, limits: FidelityLimits, opts: { pixel?: boolean } = {}): string[] {
  const pixel = opts.pixel !== false;
  const out: string[] = [];
  const n = Math.min(before.length, after.length);
  if (n !== before.length || n !== after.length) out.push(`instance count changed ${before.length} → ${after.length}`);
  const cr = parse(canvas) as any;
  const bg: [number, number, number] = [Math.round(cr.r * 255), Math.round(cr.g * 255), Math.round(cr.b * 255)];
  for (let i = 0; i < n; i++) {
    const b = before[i], a = after[i];
    const w = Math.max(b.png.width, a.png.width), h = Math.max(b.png.height, a.png.height);
    const dH = Math.abs(b.png.height - a.png.height), dW = Math.abs(b.png.width - a.png.width);
    if (pixel) {
      if (dH > limits.maxBoxDeltaHeightPx) out.push(`instance ${i}: height grew ${dH}px`);
      if (dW > limits.maxBoxDeltaWidthPx) out.push(`instance ${i}: width grew ${dW}px`);
      const changed = pixelmatch(padCentered(b.png, w, h, bg).data, padCentered(a.png, w, h, bg).data, undefined, w, h, { threshold: 0.15, includeAA: false });
      const share = changed / (w * h);
      if (share > limits.maxChangedShare) out.push(`instance ${i}: ${(share * 100).toFixed(1)}% changed`);
    }
    for (const prop of ["background-color", "color"]) {
      const d = deltaE(flatten(b.style[prop] as string, canvas), flatten(a.style[prop] as string, canvas));
      if (d > limits.colorDeltaE2000Max) out.push(`instance ${i}: ${prop} ΔE2000 ${d.toFixed(2)}`);
    }
    const bc = b.style["border-color"] as string[], ac = a.style["border-color"] as string[];
    for (let k = 0; k < 4; k++) {
      const d = deltaE(flatten(bc[k], canvas), flatten(ac[k], canvas));
      if (d > limits.colorDeltaE2000Max) out.push(`instance ${i}: border-color[${k}] ΔE2000 ${d.toFixed(2)}`);
    }
    const br = b.style["border-radius"] as string[], ar = a.style["border-radius"] as string[];
    for (let k = 0; k < 4; k++) if (Math.abs(num(br[k]) - num(ar[k])) > limits.radiusTolerancePx) out.push(`instance ${i}: border-radius[${k}] ${br[k]} → ${ar[k]}`);
    if (fam(b.style["font-family"] as string) !== fam(a.style["font-family"] as string)) out.push(`instance ${i}: font-family changed`);
    if (Math.abs(num(b.style["font-size"] as string) - num(a.style["font-size"] as string)) > limits.fontSizeTolerancePx) out.push(`instance ${i}: font-size changed`);
    if (b.style["font-weight"] !== a.style["font-weight"]) out.push(`instance ${i}: font-weight changed`);
  }
  return out;
}
