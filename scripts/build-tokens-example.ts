// Writes spec/examples/tokens.example.json from the hand-picked values below.
// Run: npx tsx scripts/build-tokens-example.ts spec/examples/tokens.example.json
// Only the oklch conversion of each hand-picked hex is mechanical.
import { oklch, formatHex, wcagContrast } from "culori";
import { writeFileSync } from "node:fs";

const SRC = "src_example_a";
const EXT = "com.justinperea.dextractor";
const r4 = (n: number) => Math.round(n * 10000) / 10000;

function colorFromHex(hex: string) {
  const c = oklch(hex)!;
  return { colorSpace: "oklch", components: [r4(c.l), r4(c.c ?? 0), r4(c.h ?? 0)], hex };
}
function colorFromOklch(l: number, c: number, h: number) {
  const hex = formatHex({ mode: "oklch", l, c, h })!;
  return colorFromHex(hex);
}
type Prov = { source: string; method: string; evidence: string; confidence: number; instances?: number };
const measured = (evidence: string, instances: number, confidence = 0.9): Prov => ({ source: SRC, method: "computed-style", evidence, confidence, instances });
const derived = (evidence: string, confidence = 0.7): Prov => ({ source: "dextractor", method: "derived", evidence, confidence });
const dflt = (evidence: string): Prov => ({ source: "dextractor", method: "default", evidence, confidence: 0.3 });

function tok(type: string, value: unknown, description: string, prov: Prov[], extra: Record<string, unknown> = {}) {
  const kind = prov[0].method === "derived" ? "derived" : prov[0].method === "default" ? "default" : "measured";
  return { $type: type, $value: value, $description: description, $extensions: { [EXT]: { provenance: prov, reason_kind: kind, ...extra } } };
}
const dim = (v: number, unit = "px") => ({ value: v, unit });

// ---- ref ----------------------------------------------------------------
const neutral: Record<string, string> = { "0": "#ffffff", "50": "#f7f7f8", "100": "#eeeef0", "200": "#dcdce0", "300": "#c4c4ca", "500": "#8a8a94", "600": "#636370", "700": "#4a4a53", "900": "#1c1c21", "950": "#111114" };
const blue: Record<string, string> = { "50": "#eef4ff", "300": "#9cb8f0", "600": "#2457d6", "700": "#1d47b0" };
const red: Record<string, string> = { "50": "#fdeeee", "300": "#f0a3a3", "700": "#b42318" };
const amber: Record<string, string> = { "50": "#fff6e5", "300": "#f5c56b", "800": "#8a4b00" };
const green: Record<string, string> = { "50": "#eaf7ee", "300": "#8fd0a4", "700": "#18794e" };

function ramp(name: string, values: Record<string, string>, where: string) {
  const g: Record<string, unknown> = {};
  for (const [step, hex] of Object.entries(values)) {
    g[step] = tok("color", colorFromHex(hex), `Measured as a ${name} used on ${where} of the reference.`, [measured(where === "text" ? "body, p" : `[class*=${name}]`, 6, 0.8)]);
  }
  return g;
}

const ref = {
  color: {
    neutral: ramp("neutral", neutral, "surfaces and text"),
    blue: ramp("blue", blue, "links and the primary button"),
    red: ramp("red", red, "error messages"),
    amber: ramp("amber", amber, "warning notices"),
    green: ramp("green", green, "success notices"),
  },
  font: {
    family: {
      sans: tok("fontFamily", ["Inter", "system-ui", "sans-serif"], "Measured as the body and button font family on the reference, 41 of 41 text elements.", [measured("body, button", 41, 0.95)]),
      mono: tok("fontFamily", ["JetBrains Mono", "ui-monospace", "monospace"], "Default monospace family; the reference shows no code text.", [dflt("no monospace text found")]),
    },
    size: {
      xs: tok("dimension", dim(12), "Measured as the badge and caption font size.", [measured(".badge, small", 9)]),
      sm: tok("dimension", dim(14), "Measured as the button and input font size.", [measured("button, input", 14)]),
      md: tok("dimension", dim(16), "Measured as the body font size.", [measured("body", 1, 0.95)]),
      lg: tok("dimension", dim(18), "Measured as the lead paragraph font size.", [measured(".lead", 2, 0.7)]),
      xl: tok("dimension", dim(20), "Measured as the h3 font size.", [measured("h3", 4)]),
      "2xl": tok("dimension", dim(24), "Measured as the h2 font size.", [measured("h2", 3)]),
    },
    lineHeight: {
      tight: tok("number", 1.25, "Measured as the heading and control line height, as a multiple of font size.", [measured("h2, h3, button", 21, 0.85)]),
      normal: tok("number", 1.5, "Measured as the body line height, as a multiple of font size.", [measured("body", 1, 0.95)]),
    },
    weight: {
      regular: tok("fontWeight", 400, "Measured as the body font weight.", [measured("body", 1, 0.95)]),
      medium: tok("fontWeight", 500, "Measured as the button and label font weight.", [measured("button, label", 18)]),
      semibold: tok("fontWeight", 600, "Measured as the heading font weight.", [measured("h2, h3", 7)]),
    },
  },
  space: Object.fromEntries(
    ([["1", 4], ["2", 8], ["3", 12], ["4", 16], ["5", 20], ["6", 24], ["8", 32], ["10", 40]] as const).map(([k, v]) => [
      k,
      tok("dimension", dim(v), `Measured as a padding or gap of ${v}px on the reference.`, [measured("padding, gap", 5 + v / 4, 0.75)]),
    ]),
  ),
  radius: {
    sm: tok("dimension", dim(4), "Measured as the input and badge corner radius.", [measured("input", 4)]),
    md: tok("dimension", dim(8), "Measured as the button corner radius.", [measured("button", 14)]),
    lg: tok("dimension", dim(12), "Measured as the card corner radius.", [measured(".card", 3, 0.7)]),
    pill: tok("dimension", dim(9999), "Default pill radius for fully rounded shapes; any radius at or above half the box counts as this token.", [dflt("pill convention")]),
  },
  border: {
    width: {
      thin: tok("dimension", dim(1), "Measured as the input and card border width.", [measured("input, .card", 7)]),
      thick: tok("dimension", dim(2), "Derived as twice the thin border width, for focus rings.", [derived("2 x ref.border.width.thin")]),
    },
  },
  shadow: {
    sm: tok("shadow", { color: { ...colorFromHex("#111114"), alpha: 0.08 }, offsetX: dim(0), offsetY: dim(1), blur: dim(2), spread: dim(0) }, "Measured as the card shadow.", [measured(".card", 3, 0.7)]),
    md: tok("shadow", { color: { ...colorFromHex("#111114"), alpha: 0.12 }, offsetX: dim(0), offsetY: dim(4), blur: dim(12), spread: dim(0) }, "Measured as the dropdown shadow.", [measured("[role=listbox]", 1, 0.5)]),
  },
  state: {
    hover: { opacity: tok("number", 0.08, "Default hover state-layer opacity over a fill.", [dflt("Material 3 state layer")]) },
    pressed: { opacity: tok("number", 0.12, "Default pressed state-layer opacity over a fill.", [dflt("Material 3 state layer")]) },
  },
  motion: {
    spring: Object.fromEntries(
      ([["smooth", 180, 28, 1], ["quick", 300, 30, 0.8], ["snap", 420, 32, 0.6]] as const).map(([n, s, d, m]) => [
        n,
        {
          stiffness: tok("number", s, `Default ${n} spring stiffness from design.justinperea.com.`, [dflt("design.justinperea.com springs")]),
          damping: tok("number", d, `Default ${n} spring damping from design.justinperea.com.`, [dflt("design.justinperea.com springs")]),
          mass: tok("number", m, `Default ${n} spring mass from design.justinperea.com.`, [dflt("design.justinperea.com springs")]),
        },
      ]),
    ),
    duration: {
      fast: tok("duration", { value: 150, unit: "ms" }, "Default duration for small state changes when a spring is not used.", [dflt("no transition durations measured")]),
      normal: tok("duration", { value: 250, unit: "ms" }, "Default duration for surfaces entering.", [dflt("no transition durations measured")]),
    },
  },
};

// ---- semantic -------------------------------------------------------------
type RoleSpec = { alias?: string; hex?: string; use: string; on?: string[]; why: string };
const L: Record<string, RoleSpec> = {
  "bg.canvas": { alias: "ref.color.neutral.0", use: "decorative", why: "the page background" },
  "bg.surface": { alias: "ref.color.neutral.50", use: "decorative", why: "card and panel backgrounds" },
  "bg.subtle": { alias: "ref.color.neutral.100", use: "decorative", why: "table header and hover backgrounds" },
  "fg.primary": { alias: "ref.color.neutral.900", use: "text", on: ["bg.canvas", "bg.surface", "bg.subtle"], why: "body text" },
  "fg.muted": { alias: "ref.color.neutral.600", use: "text", on: ["bg.canvas", "bg.surface", "bg.subtle"], why: "secondary text and captions" },
  "border.default": { alias: "ref.color.neutral.200", use: "decorative", why: "card and divider borders" },
  "border.strong": { alias: "ref.color.neutral.500", use: "non-text", on: ["bg.canvas", "bg.surface"], why: "input borders" },
  "accent.primary": { alias: "ref.color.blue.600", use: "text", on: ["bg.canvas", "bg.surface"], why: "the primary button fill and links; a ghost button's text binds to it, so it must clear 4.5:1 as text" },
  "accent.on-primary": { alias: "ref.color.neutral.0", use: "text", on: ["accent.primary", "status.danger.fg"], why: "text on the primary button and on the danger button fill" },
  "accent.subtle": { alias: "ref.color.blue.50", use: "decorative", why: "selected rows and tab backgrounds" },
  "status.danger.fg": { alias: "ref.color.red.700", use: "text", on: ["status.danger.bg", "bg.canvas", "bg.surface"], why: "error text" },
  "status.danger.bg": { alias: "ref.color.red.50", use: "decorative", why: "error notice backgrounds" },
  "status.danger.border": { alias: "ref.color.red.300", use: "decorative", why: "error notice borders" },
  "status.warning.fg": { alias: "ref.color.amber.800", use: "text", on: ["status.warning.bg", "bg.canvas", "bg.surface"], why: "warning text" },
  "status.warning.bg": { alias: "ref.color.amber.50", use: "decorative", why: "warning notice backgrounds" },
  "status.warning.border": { alias: "ref.color.amber.300", use: "decorative", why: "warning notice borders" },
  "status.success.fg": { alias: "ref.color.green.700", use: "text", on: ["status.success.bg", "bg.canvas", "bg.surface"], why: "success text" },
  "status.success.bg": { alias: "ref.color.green.50", use: "decorative", why: "success notice backgrounds" },
  "status.success.border": { alias: "ref.color.green.300", use: "decorative", why: "success notice borders" },
  "status.info.fg": { alias: "ref.color.blue.700", use: "text", on: ["status.info.bg", "bg.canvas", "bg.surface"], why: "info text" },
  "status.info.bg": { alias: "ref.color.blue.50", use: "decorative", why: "info notice backgrounds" },
  "status.info.border": { alias: "ref.color.blue.300", use: "decorative", why: "info notice borders" },
  "disabled.fg": { alias: "ref.color.neutral.500", use: "decorative", why: "disabled text (exempt from contrast)" },
  "disabled.bg": { alias: "ref.color.neutral.100", use: "decorative", why: "disabled fills" },
  "disabled.border": { alias: "ref.color.neutral.200", use: "decorative", why: "disabled borders" },
  "focus.ring": { alias: "ref.color.blue.600", use: "non-text", on: ["bg.canvas", "bg.surface"], why: "the focus ring" },
};
const darkBands: Record<string, [number, number, number]> = {
  "bg.canvas": [0.14, 0.005, 270], "bg.surface": [0.19, 0.005, 270], "bg.subtle": [0.24, 0.006, 270],
  "fg.primary": [0.95, 0.003, 270], "fg.muted": [0.72, 0.008, 270], "border.default": [0.36, 0.008, 270], "border.strong": [0.52, 0.01, 270],
  "accent.primary": [0.68, 0.15, 262], "accent.on-primary": [0.16, 0.02, 262], "accent.subtle": [0.28, 0.05, 262],
  "status.danger.fg": [0.78, 0.12, 25], "status.danger.bg": [0.25, 0.06, 25], "status.danger.border": [0.45, 0.1, 25],
  "status.warning.fg": [0.84, 0.12, 75], "status.warning.bg": [0.26, 0.05, 75], "status.warning.border": [0.5, 0.09, 75],
  "status.success.fg": [0.8, 0.12, 150], "status.success.bg": [0.25, 0.05, 150], "status.success.border": [0.48, 0.09, 150],
  "status.info.fg": [0.8, 0.1, 255], "status.info.bg": [0.26, 0.05, 255], "status.info.border": [0.5, 0.09, 255],
  "disabled.fg": [0.5, 0.005, 270], "disabled.bg": [0.22, 0.005, 270], "disabled.border": [0.3, 0.005, 270],
  "focus.ring": [0.72, 0.14, 262],
};

function setPath(obj: Record<string, any>, path: string, value: unknown) {
  const parts = path.split(".");
  let o = obj;
  for (const p of parts.slice(0, -1)) o = o[p] ??= {};
  o[parts.at(-1)!] = value;
}
function lookupHex(path: string): string {
  let o: any = { ref };
  for (const p of path.split(".")) o = o[p];
  return o.$value.hex;
}

const light: Record<string, any> = {};
const dark: Record<string, any> = {};
const darkHex: Record<string, string> = {};
for (const [role, s] of Object.entries(L)) {
  const extra: Record<string, unknown> = { use: s.use, ...(s.on ? { on: s.on } : {}) };
  setPath(light, role, tok("color", `{${s.alias}}`, `Measured as ${s.why} on the reference (light mode).`, [measured(`role: ${role}`, 8, 0.8)], extra));
  const [l, c, h] = darkBands[role];
  const value = colorFromOklch(l, c, h);
  darkHex[role] = value.hex;
  setPath(dark, role, tok("color", value, `Derived for dark mode as ${s.why}: lightness band ${l}, hue kept from light mode.`, [derived(`dark band L=${l}, C=${c}, H=${h}`)], extra));
}

// Sanity: every pair meets its threshold in both modes.
for (const [mode, get] of [["light", (r: string) => lookupHex(L[r].alias!)], ["dark", (r: string) => darkHex[r]]] as const) {
  for (const [role, s] of Object.entries(L)) {
    for (const on of s.on ?? []) {
      const ratio = wcagContrast(get(role), get(on));
      const need = s.use === "text" ? 4.5 : 3;
      if (ratio < need) throw new Error(`${mode} ${role} on ${on}: ${ratio.toFixed(2)} < ${need}`);
    }
  }
}

// ---- component ------------------------------------------------------------
const component = {
  button: {
    height: {
      sm: tok("dimension", dim(32), "Measured as the small button's rendered height, 4 of 4 instances.", [measured("button.btn-sm", 4)]),
      md: tok("dimension", dim(36), "Measured as the primary button's rendered height, 10 of 10 instances.", [measured("button.btn-primary", 10)]),
    },
    "line-height": tok("dimension", dim(20), "Measured as the button label line height.", [measured("button", 14)]),
    "padding-inline": { md: tok("dimension", "{ref.space.4}", "Measured as the button's horizontal padding; equals ref.space.4.", [measured("button.btn-primary", 10)]) },
    "padding-block": { md: tok("dimension", "{ref.space.2}", "Measured as the button's vertical padding; equals ref.space.2.", [measured("button.btn-primary", 10)]) },
    radius: tok("dimension", "{ref.radius.md}", "Measured as the button corner radius; equals ref.radius.md.", [measured("button", 14)]),
  },
  input: {
    height: tok("dimension", dim(36), "Measured as the text input's rendered height.", [measured("input[type=text]", 5)]),
    "padding-inline": tok("dimension", "{ref.space.3}", "Measured as the input's horizontal padding; equals ref.space.3.", [measured("input[type=text]", 5)]),
    radius: tok("dimension", "{ref.radius.sm}", "Measured as the input corner radius; equals ref.radius.sm.", [measured("input[type=text]", 5)]),
  },
  badge: {
    "padding-inline": tok("dimension", "{ref.space.2}", "Measured as the badge's horizontal padding; equals ref.space.2.", [measured(".badge", 9)]),
    radius: tok("dimension", "{ref.radius.pill}", "Measured as the badge radius: at or above half its height, so the pill token.", [measured(".badge", 9)]),
    fill: { danger: tok("color", colorFromHex("#f4c7c3"), "Measured as the danger badge's fill; kept faithful to the reference, not contrast-repaired.", [measured(".badge-danger", 3)]) },
  },
  table: { "row-height": tok("dimension", dim(45), "Derived as ref.font.size.sm x ref.font.lineHeight.normal + 2 x ref.space.3; dembrandt does not measure tables.", [derived("14 * 1.5 + 2 * 12 = 45")]) },
  card: { padding: tok("dimension", "{ref.space.6}", "Derived as ref.space.6; dembrandt does not measure cards.", [derived("card padding = ref.space.6")]) },
};

const doc = {
  $schema: "../tokens.schema.json",
  $description: "Hand-written example tokens.json for the contract tests (piece 2). Values are plausible for a compact, light reference; they were not extracted from a real site.",
  ref,
  semantic: { light, dark },
  component,
};
writeFileSync(process.argv[2], JSON.stringify(doc, null, 2) + "\n");
console.log("wrote", process.argv[2]);
