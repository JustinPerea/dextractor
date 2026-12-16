// Token-file route (stretch 4): read a design-token JSON export instead of a
// website or a PDF. Every design-system team has one of these: a Figma variable
// export, a Style Dictionary build, or a hand-written DTCG file.
//
// The file carries no usage frequency and no computed styles, so colours enter
// the palette with equal weight, type comes from the font-size tokens, and the
// spacing and corner-radius scales come from the dimension tokens whose paths
// name them (space/spacing/gap/padding, radius/corner). That is stated rather
// than guessed: the normalizer marks what it derives.

import { readFileSync } from "node:fs";
import { formatHex, parse } from "culori";

export type TokenJsonExtraction = {
  colors: { palette: { normalized: string; count: number }[]; occurrences: { hex: string; paints: "fill"; area: number }[]; semantic?: { primary?: string } };
  typography: { styles: { size: string; family: string; count: number }[] };
  spacing: { commonValues: { px: number; count: number }[] };
  borderRadius: { values: { value: string; count: number }[] };
  components: Record<string, unknown>;
  meta: { tokens: number; colors: number; sizes: number; spaces: number; radii: number; dominant: string | null };
};

type Node = Record<string, unknown>;

function isToken(n: unknown): n is { $value: unknown; $type?: string } {
  return !!n && typeof n === "object" && "$value" in (n as Node);
}

function walk(node: Node, path: string[], out: { path: string; $value: unknown; $type?: string }[], inherited?: string): void {
  const groupType = typeof node.$type === "string" ? node.$type : inherited;
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    if (isToken(value)) out.push({ path: [...path, key].join("."), $value: value.$value, $type: value.$type ?? groupType });
    else if (value && typeof value === "object") walk(value as Node, [...path, key], out, groupType);
  }
}

/** A colour token's value can be a hex string, an oklch object, or an alias. */
function colorOf(value: unknown): string | null {
  let raw: unknown = value;
  if (raw && typeof raw === "object" && "hex" in (raw as Node)) raw = (raw as Node).hex;
  if (typeof raw !== "string") return null;
  if (/^\{.*\}$/.test(raw)) return null; // an alias to another token
  const parsed = parse(raw);
  return parsed ? formatHex(parsed).toLowerCase() : null;
}

function pxOf(value: unknown): number | null {
  if (value && typeof value === "object" && "value" in (value as Node)) {
    const v = value as { value: number; unit?: string };
    if (v.unit === "px" || v.unit === undefined) return v.value;
    return null;
  }
  if (typeof value === "string") {
    const m = /^([\d.]+)px$/.exec(value.trim());
    return m ? Number(m[1]) : null;
  }
  if (typeof value === "number") return value;
  return null;
}

export function extractTokenJson(path: string): TokenJsonExtraction {
  const doc = JSON.parse(readFileSync(path, "utf8")) as Node;
  const tokens: { path: string; $value: unknown; $type?: string }[] = [];
  walk(doc, [], tokens);

  const colors: string[] = [];
  const sizes: number[] = [];
  const spaces: number[] = [];
  const radii: number[] = [];
  let primary: string | undefined;
  for (const t of tokens) {
    const type = t.$type ?? (t.$value && typeof t.$value === "object" && "colorSpace" in (t.$value as Node) ? "color" : undefined);
    if (type === "color") {
      const hex = colorOf(t.$value);
      if (hex) {
        colors.push(hex);
        if (!primary && /accent|primary|brand/i.test(t.path)) primary = hex;
      }
    } else if (type === "dimension" && /(font|type).?(size|scale)/i.test(t.path)) {
      const px = pxOf(t.$value);
      if (px && px > 0) sizes.push(px);
    } else if (type === "dimension" && /(space|spacing|gap|padding)/i.test(t.path)) {
      const px = pxOf(t.$value);
      if (px && px > 0) spaces.push(px);
    } else if (type === "dimension" && /(radius|corner)/i.test(t.path)) {
      const px = pxOf(t.$value);
      if (px !== null && px >= 0) radii.push(px);
    }
  }

  const counts = new Map<string, number>();
  for (const hex of colors) counts.set(hex, (counts.get(hex) ?? 0) + 1);
  const palette = [...counts.entries()].map(([hex, count]) => ({ normalized: hex, count }));
  const spaceCounts = new Map<number, number>();
  for (const px of spaces) spaceCounts.set(px, (spaceCounts.get(px) ?? 0) + 1);
  const radiusCounts = new Map<number, number>();
  for (const px of radii) radiusCounts.set(px, (radiusCounts.get(px) ?? 0) + 1);

  return {
    colors: {
      palette,
      occurrences: palette.map(({ normalized }) => ({ hex: normalized, paints: "fill" as const, area: 0 })),
      ...(primary ? { semantic: { primary } } : {}),
    },
    typography: {
      styles: sizes.map((px) => ({ size: `${px}px`, family: "sans-serif", count: 1 })),
    },
    spacing: { commonValues: [...spaceCounts.entries()].sort((a, b) => a[0] - b[0]).map(([px, count]) => ({ px, count })) },
    borderRadius: { values: [...radiusCounts.entries()].sort((a, b) => a[0] - b[0]).map(([px, count]) => ({ value: `${px}px`, count })) },
    components: {},
    meta: { tokens: tokens.length, colors: colors.length, sizes: sizes.length, spaces: spaces.length, radii: radii.length, dominant: palette[0]?.normalized ?? null },
  };
}
