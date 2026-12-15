// Build-time checks for the generated library (piece 5):
//   T2  no literal color or length in a look file that a token already covers
//   H8  every control has an accessible name that holds its visible label
//   H9  exactly one <main> on the showcase page
//   popup containment: an open Select popup stays inside its tile
// Runs against a dev server the caller has already started (default 127.0.0.1:5173)
// and saves the showcase screenshot.
//
//   tsx scripts/check-library.ts [--url http://127.0.0.1:5173] [--shot path.png]

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const LIB = join(root, "app/src/generated/library");

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
const url = arg("--url", "http://127.0.0.1:5173")!;
const shotPath = arg("--shot", join(root, "docs/assets/piece-5-showcase.png"))!;

// ---- T2 --------------------------------------------------------------------
// Only properties whose values a token kind covers (color, length, duration).
// Animation angles (rotate(360deg)) and transforms are not token kinds.
const T2_PROPS = /^(color|background(-color)?|border(-(top|right|bottom|left))?(-color|-width|-style)?|outline(-color|-width|-offset)?|box-shadow|padding|padding-(inline|block|top|right|bottom|left)|margin|margin-(inline|block|top|right|bottom|left)|gap|row-gap|column-gap|border-radius|font-size|font-family|font-weight|line-height|letter-spacing|width|height|min-width|min-height|max-width|max-height|transition-duration|animation-duration|inset|top|right|bottom|left)$/;
const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\(/;
const LENGTH = /(?<![\w-])-?\d*\.?\d+(?:px|rem|em|ms|s)\b/;
const ALLOWED = /^(0|auto|none|inherit|initial|unset|currentColor|transparent|100%|50%|1fr)$/;

function t2Findings(): string[] {
  const out: string[] = [];
  for (const name of readdirSync(LIB)) {
    const file = join(LIB, name, "look.module.css");
    const css = readFileSync(file, "utf8");
    const rootNode = postcss.parse(css);
    rootNode.walkDecls((decl) => {
      if (decl.prop.startsWith("--")) return;
      if (!T2_PROPS.test(decl.prop)) return;
      // Strip var(...) and calc(...) internals: their literals are tokens or math.
      const value = decl.value.replace(/var\([^)]*\)/g, "").replace(/calc\([^)]*\)/g, "");
      const tokens = value.split(/[\s,]+/).filter(Boolean);
      for (const t of tokens) {
        if (ALLOWED.test(t)) continue;
        if (COLOR.test(t) || LENGTH.test(t)) out.push(`T2 ${name} ${decl.prop}: ${decl.value} (literal ${t})`);
      }
    });
  }
  return out;
}

// ---- H8, H9, popup containment, screenshot ---------------------------------
async function browserChecks(): Promise<{ findings: string[]; mainCount: number }> {
  // Wait for the dev server to answer (the caller may start it just before us).
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(url, { redirect: "follow" });
      if (r.ok) break;
    } catch {}
    await new Promise((res) => setTimeout(res, 300));
    if (i === 99) throw new Error(`dev server at ${url} did not answer`);
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  // tsx/esbuild wraps named functions with a `__name` helper; define a no-op in
  // the page before serialized evaluate code runs.
  await page.addInitScript("globalThis.__name = function (f) { return f; };");
  const findings: string[] = [];
  try {
    await page.goto(url, { waitUntil: "networkidle" });
    await page.evaluate(async () => { await document.fonts.ready; });
    const result = await page.evaluate(() => {
      const nameOf = (el: Element): string => {
        const aria = el.getAttribute("aria-label");
        if (aria) return aria.trim();
        const labelledby = el.getAttribute("aria-labelledby");
        if (labelledby) {
          const text = labelledby.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ").trim();
          if (text) return text;
        }
        const labels = (el as HTMLInputElement).labels;
        if (labels && labels.length) {
          const text = [...labels].map((l) => l.textContent ?? "").join(" ").trim();
          if (text) return text;
        }
        return (el.textContent ?? "").trim();
      };
      const clean = (s: string) => s.replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
      const controls = [...document.querySelectorAll("button, input, [role=button], [role=checkbox], [role=switch], [role=tab], [role=combobox]")].filter((el) => {
        if (el.getAttribute("type") === "hidden" || el.getAttribute("aria-hidden") === "true") return false;
        return el.getClientRects().length > 0; // skip Base UI's hidden form inputs
      });
      const h8: string[] = [];
      for (const el of controls) {
        const name = nameOf(el);
        if (!name) { h8.push(`H8 ${el.tagName.toLowerCase()}${el.getAttribute("data-component") ? `[${el.getAttribute("data-component")}]` : ""} has no accessible name`); continue; }
        const role = el.getAttribute("role") ?? el.tagName.toLowerCase();
        const popupTrigger = el.getAttribute("aria-haspopup") !== null || el.getAttribute("aria-expanded") !== null;
        // Label-in-name applies where the control's own text, or its wrapping
        // label's text, is the visible label. A combobox or text input takes its
        // name from the field label and its value is not a label.
        let visible = "";
        if (role === "checkbox" || role === "switch") {
          const lab = el.closest("label");
          visible = clean(lab?.querySelector('[data-slot="label"]')?.textContent ?? lab?.textContent ?? "");
        } else if (!popupTrigger && (role === "button" || role === "tab" || el.tagName.toLowerCase() === "button")) {
          visible = clean(el.textContent ?? "");
        }
        if (visible && !clean(name).toLowerCase().includes(visible.toLowerCase())) h8.push(`H8 name "${name}" does not hold visible label "${visible}"`);
      }
      const mainCount = document.querySelectorAll("main").length;
      const h9 = mainCount === 1 ? [] : [`H9 the page has ${mainCount} <main> landmarks`];
      // Open Select popup must stay inside its tile.
      const popup: string[] = [];
      const openTile = document.querySelector('.tile[data-component="Select"][data-state="open"]');
      if (openTile) {
        const listbox = openTile.querySelector('[data-part="popup"]');
        if (listbox) {
          const t = openTile.getBoundingClientRect();
          const p = listbox.getBoundingClientRect();
          const inside = p.left >= t.left - 1 && p.right <= t.right + 1 && p.top >= t.top - 1 && p.bottom <= t.bottom + 1;
          if (!inside) popup.push(`POPUP the open Select popup leaves its tile (tile ${Math.round(t.width)}x${Math.round(t.height)}, popup ${Math.round(p.width)}x${Math.round(p.height)})`);
        }
      }
      return { h8, h9, popup, mainCount };
    });
    findings.push(...result.h8, ...result.h9, ...result.popup);
    mkdirSync(dirname(shotPath), { recursive: true });
    await page.screenshot({ path: shotPath, fullPage: true });
    return { findings, mainCount: result.mainCount };
  } finally {
    await browser.close();
  }
}

// ---- font stack ------------------------------------------------------------
// A sans stack that does not end in a generic family falls back to the browser
// serif when the named font is not installed (it is not bundled).
const GENERIC = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace"]);
function fontStackFindings(): string[] {
  const css = readFileSync(join(root, "app/src/generated/tokens.css"), "utf8");
  const m = /--ref-font-family-sans:\s*([^;]+);/.exec(css);
  if (!m) return ["FONT --ref-font-family-sans is missing"];
  const stack = m[1].split(",").map((f) => f.trim().replace(/^["']|["']$/g, "").toLowerCase());
  const last = stack[stack.length - 1];
  return GENERIC.has(last) ? [] : [`FONT sans stack has no generic tail: ${stack.join(", ")}`];
}

const t2 = t2Findings();
const { findings, mainCount } = await browserChecks();
const all = [...t2, ...fontStackFindings(), ...findings];
console.log(`T2: ${t2.length} finding(s)`);
console.log(`H8/H9/popup: ${findings.length} finding(s), main landmarks: ${mainCount}`);
console.log(`font stack: ${fontStackFindings().length} finding(s)`);
console.log(`screenshot: ${shotPath}`);
if (all.length) {
  for (const f of all) console.log("  " + f);
  process.exit(1);
}
console.log("library checks pass: T2 = 0, H8 = 0, H9 = 1 main, popup contained");
