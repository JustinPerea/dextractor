// PDF route (stretch 2): measure a brand-guide PDF instead of a website.
//
// pdf.js gives the page's drawing operations and its text runs. Colors come from
// the fill operations, weighted by the area each one paints; type comes from the
// text runs' font sizes. Nothing is rendered to pixels and no model is called,
// so the result is deterministic for a given file.
//
// The output is shaped like the dembrandt result the normalizer already reads
// (colors.palette, typography.styles), so a PDF source runs the same pipeline as
// a website: tokens with provenance, the library, the grid.

import { readFileSync } from "node:fs";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

export type PdfExtraction = {
  colors: {
    palette: { normalized: string; count: number }[];
    occurrences: { hex: string; paints: "fill"; area: number }[];
  };
  typography: { styles: { size: string; family: string; count: number }[] };
  // A PDF carries no computed spacing or radii; these stay empty so the
  // normalizer derives them and labels them as such.
  spacing: { commonValues: { px: number; count: number }[] };
  borderRadius: { values: { value: string; count: number }[] };
  // A PDF has no live components to measure; the recipes use their own defaults.
  components: Record<string, unknown>;
  meta: { pages: number; textItems: number; fills: number; paths: number; dominant: string | null };
};

const NAME = new Map<number, string>(Object.entries(OPS).map(([k, v]) => [v as number, k]));

/** pdf.js hands colors back either as "#rrggbb" or as three 0-1 numbers. */
function toHex(args: unknown): string | null {
  const a = args as unknown;
  if (typeof a === "string" && /^#[0-9a-f]{6}$/i.test(a)) return a.toLowerCase();
  if (Array.isArray(a) && a.length >= 3 && a.every((n) => typeof n === "number")) {
    const [r, g, b] = a as number[];
    const h = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, "0");
    return `#${h(r)}${h(g)}${h(b)}`;
  }
  return null;
}

/** constructPath carries [paintOp, coords, minMax]; minMax is [minX, minY, maxX, maxY]. */
function areaOf(args: unknown): number {
  const a = args as unknown[];
  const mm = a?.[2] as Record<number, number> | number[] | undefined;
  if (!mm) return 0;
  const v = (i: number) => (Array.isArray(mm) ? mm[i] : (mm as Record<number, number>)[i]);
  const w = Math.abs((v(2) ?? 0) - (v(0) ?? 0));
  const h = Math.abs((v(3) ?? 0) - (v(1) ?? 0));
  return w * h;
}

/** The paint operation is the path's first argument: one op code, or a list of them. */
function paintsFill(args: unknown): boolean {
  const paint = (args as unknown[])?.[0];
  const ops = typeof paint === "number" ? [paint] : Array.isArray(paint) ? (paint as number[]) : [];
  return ops.some((op) => op === OPS.fill || op === OPS.eoFill || op === OPS.fillStroke || op === OPS.eoFillStroke);
}

export async function extractPdfBranding(path: string): Promise<PdfExtraction> {
  const data = new Uint8Array(readFileSync(path));
  const doc = await getDocument({ data, useSystemFonts: true }).promise;
  const byHex = new Map<string, { count: number; area: number }>();
  const sizes = new Map<number, number>();
  let textItems = 0;
  let fills = 0;
  let paths = 0;

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const view = page.getViewport({ scale: 1 });
    const pageArea = Math.max(1, view.width * view.height);
    const ops = await page.getOperatorList();
    let fill: string | null = null;

    for (let i = 0; i < ops.fnArray.length; i++) {
      const name = NAME.get(ops.fnArray[i]) ?? "";
      const args = ops.argsArray[i];
      if (name === "setFillRGBColor") {
        fill = toHex(args?.[0]);
      } else if (name === "constructPath") {
        paths++;
        if (fill && paintsFill(args)) {
          // A path drawn under a scale transform can report a bounding box far
          // larger than the page; clamp it so one transform cannot own the palette.
          const area = Math.min(areaOf(args), pageArea);
          const cur = byHex.get(fill) ?? { count: 0, area: 0 };
          cur.count += 1;
          cur.area += area;
          byHex.set(fill, cur);
          fills++;
        }
      }
    }

    const text = await page.getTextContent();
    for (const item of text.items as { str?: string; transform?: number[] }[]) {
      if (!item.str || !item.str.trim() || !item.transform) continue;
      textItems++;
      // The text matrix's x scale is the font size in points; 1 px = 0.75 pt.
      const pt = Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0) || (item.transform[0] ?? 0);
      if (pt > 0) {
        const px = Math.round((pt / 0.75) * 10) / 10;
        sizes.set(px, (sizes.get(px) ?? 0) + 1);
      }
    }
  }

  const palette = [...byHex.entries()]
    .map(([hex, v]) => ({ normalized: hex, count: v.count, area: v.area }))
    .sort((a, b) => b.area - a.area || b.count - a.count);
  const dominant = palette[0]?.normalized ?? null;

  return {
    colors: {
      palette: palette.map(({ normalized, count }) => ({ normalized, count })),
      occurrences: palette.map(({ normalized, area }) => ({ hex: normalized, paints: "fill" as const, area })),
    },
    typography: {
      // A PDF embeds font subsets, so the family name is a generic; the normalizer
      // treats generic families as unmeasured and falls back to the system sans.
      styles: [...sizes.entries()].sort((a, b) => b[1] - a[1]).map(([px, count]) => ({ size: `${px}px`, family: "sans-serif", count })),
    },
    spacing: { commonValues: [] },
    borderRadius: { values: [] },
    components: {},
    meta: { pages: doc.numPages, textItems, fills, paths, dominant },
  };
}
