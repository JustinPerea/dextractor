// Piece 3 thin slice: the in-page probe and the tile score.
//
// The probe runs the deterministic checks the thin slice needs (H1 to H7) in
// the page and returns raw findings; scoreTile dedupes them and counts hard
// and soft findings per spec/scoring.json. The full scorer (piece 7) adds the
// bitmap H4/H6 fallbacks and T1's swatch; the thin slice reads computed
// styles only, which is enough for the Button 200% clip.

import postcss from "postcss";

export type Finding = {
  rule: string;
  component: string;
  variant: string;
  state: string;
  part: string;
  property: string;
  message: string;
  measured?: string;
  expected?: string;
};

const HARD = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "H7"]);

/** Runs inside the page. Must stay self-contained (no imports, no closures). */
export function collectFindingsInPage(): Finding[] {
  type F = { rule: string; component: string; variant: string; state: string; part: string; property: string; message: string; measured?: string; expected?: string };
  const out: F[] = [];
  const px = (n: number) => `${Math.round(n * 100) / 100}px`;

  const parseColor = (css: string): { r: number; g: number; b: number; a: number } => {
    const m = /rgba?\(([^)]+)\)/.exec(css);
    if (!m) {
      if (css === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
      return { r: 0, g: 0, b: 0, a: 1 };
    }
    const parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  };
  const over = (fg: { r: number; g: number; b: number; a: number }, bg: { r: number; g: number; b: number }) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
  });
  const lum = (c: { r: number; g: number; b: number }) => {
    const ch = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  };
  const contrast = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) => {
    const la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  /** Background painted under an element: ancestors' backgrounds composited from the canvas down. */
  const backgroundUnder = (el: Element) => {
    const chain: Element[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) chain.unshift(n);
    let acc = { r: 255, g: 255, b: 255 };
    for (const n of chain) {
      const c = parseColor(getComputedStyle(n).backgroundColor);
      acc = over(c, acc);
    }
    return acc;
  };
  const opacityOf = (el: Element) => {
    let o = 1;
    for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity || 1);
    return o;
  };
  const nearest = (el: Element, attr: string) => {
    const n = el.closest(`[${attr}]`);
    return n ? (n.getAttribute(attr) as string) : "";
  };
  const describe = (el: Element) => el.getAttribute("data-part") || el.className || el.tagName.toLowerCase();

  const components = [...document.querySelectorAll("[data-component]")];
  const controls = (root: Element) =>
    [...root.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=checkbox], [role=switch], [role=combobox], [role=link], [tabindex]")];

  // H1 reflow, plus the containment probe from the revised spec.
  const de = document.scrollingElement || document.documentElement;
  const overflow = de.scrollWidth - de.clientWidth;
  if (overflow >= 1) {
    let worst: Element | null = null;
    let worstRight = 0;
    for (const el of [...document.querySelectorAll("[data-component] *")]) {
      const r = el.getBoundingClientRect();
      const protrusion = Math.max(0, r.right - window.innerWidth, -r.left);
      if (protrusion > worstRight) { worstRight = protrusion; worst = el; }
    }
    const comp = worst ? nearest(worst, "data-component") : "page";
    out.push({ rule: "H1", component: comp || "page", variant: worst ? nearest(worst, "data-variant") : "", state: "", part: worst ? describe(worst) : "page", property: "overflow-inline", message: `document scrolls sideways by ${px(overflow)}`, measured: px(overflow), expected: "0px" });
  }

  for (const comp of components) {
    const variant = comp.getAttribute("data-variant") || "";
    const rootEl = (comp.querySelector(".root") ?? comp.firstElementChild ?? comp) as Element;
    const state = rootEl.getAttribute("data-force-state") || "rest";

    // H2: a text node's Range rect protruding beyond an ancestor box, or a clipped ancestor.
    const textEls = [...comp.querySelectorAll("*")].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent || "").trim()));
    for (const el of textEls) {
      const nodes = [...el.childNodes].filter((n) => n.nodeType === 3 && (n.textContent || "").trim());
      const range = document.createRange();
      range.setStart(nodes[0], 0);
      const last = nodes[nodes.length - 1];
      range.setEnd(last, (last.textContent || "").length);
      const rects = [...range.getClientRects()];
      let ancestor: Element | null = el;
      let clipped: { by: Element; amount: number; axis: "block" | "inline" } | null = null;
      while (ancestor && ancestor !== comp.parentElement) {
        const ar = ancestor.getBoundingClientRect();
        for (const r of rects) {
          const bottom = r.bottom - ar.bottom;
          const top = ar.top - r.top;
          const right = r.right - ar.right;
          const left = ar.left - r.left;
          if (bottom >= 3) { clipped = { by: ancestor, amount: bottom, axis: "block" }; break; }
          if (top >= 3) { clipped = { by: ancestor, amount: top, axis: "block" }; break; }
          if (right >= 3) { clipped = { by: ancestor, amount: right, axis: "inline" }; break; }
          if (left >= 3) { clipped = { by: ancestor, amount: left, axis: "inline" }; break; }
        }
        if (clipped) break;
        const cs = getComputedStyle(ancestor);
        if (cs.overflow !== "visible" && ancestor.scrollHeight - ancestor.clientHeight >= 3) {
          clipped = { by: ancestor, amount: ancestor.scrollHeight - ancestor.clientHeight, axis: "block" };
          break;
        }
        if (ancestor === comp) break;
        ancestor = ancestor.parentElement;
      }
      if (clipped) {
        out.push({ rule: "H2", component: comp.getAttribute("data-component") || "Button", variant, state, part: describe(el), property: clipped.axis === "block" ? "block-size" : "inline-size", message: `text protrudes ${px(clipped.amount)} beyond ${describe(clipped.by)}`, measured: px(clipped.amount), expected: "< 3px" });
      }
    }

    // H3: control boxes intersecting by more than 4 px^2 (excluding containment).
    const cs = controls(comp);
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const a = cs[i].getBoundingClientRect(), b = cs[j].getBoundingClientRect();
        if (a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom) continue;
        if (b.left <= a.left && b.top <= a.top && b.right >= a.right && b.bottom >= a.bottom) continue;
        const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (w * h > 4) out.push({ rule: "H3", component: comp.getAttribute("data-component") || "Button", variant, state, part: describe(cs[i]), property: "overlap", message: `controls overlap by ${Math.round(w * h)}px²`, measured: `${Math.round(w * h)}px²`, expected: "<= 4px²" });
      }
    }

    // H4: text contrast, computed with foreground alpha and ancestor backgrounds.
    for (const el of textEls) {
      if (el.closest("[disabled],[aria-disabled='true']")) continue;
      const style = getComputedStyle(el);
      const fg0 = parseColor(style.color);
      const fg = { ...fg0, a: fg0.a * opacityOf(el) };
      const bg = backgroundUnder(el);
      const ratio = contrast(over(fg, bg), bg);
      const size = parseFloat(style.fontSize);
      const weight = Number(style.fontWeight) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      if (ratio < need) out.push({ rule: "H4", component: comp.getAttribute("data-component") || "Button", variant, state, part: describe(el), property: "color", message: `text contrast ${ratio.toFixed(2)}:1`, measured: `${ratio.toFixed(2)}:1`, expected: `${need}:1` });
    }

    // H5: non-text boundary against the parent's painted background.
    for (const el of [...comp.querySelectorAll("[data-nontext]")]) {
      if (el.closest("[disabled],[aria-disabled='true']")) continue;
      const style = getComputedStyle(el);
      const border = parseColor(style.borderTopColor);
      const outside = backgroundUnder(el.parentElement ?? el);
      const fill = parseColor(style.backgroundColor);
      const boundary = border.a > 0 ? over(border, outside) : over(fill, outside);
      const ratio = contrast(boundary, outside);
      if (ratio < 3) out.push({ rule: "H5", component: comp.getAttribute("data-component") || "Button", variant, state, part: describe(el), property: "border-color", message: `boundary contrast ${ratio.toFixed(2)}:1`, measured: `${ratio.toFixed(2)}:1`, expected: "3:1" });
    }

    // H6: a focus-visible render must show an outline or ring at 3:1.
    if (state === "focus-visible" || rootEl.matches(":focus-visible")) {
      const style = getComputedStyle(rootEl);
      const width = parseFloat(style.outlineWidth) || 0;
      const ring = parseColor(style.outlineColor);
      const outside = backgroundUnder(rootEl.parentElement ?? rootEl);
      const ok = style.outlineStyle !== "none" && width >= 1 && contrast(over(ring, outside), outside) >= 3;
      if (!ok) out.push({ rule: "H6", component: comp.getAttribute("data-component") || "Button", variant, state, part: "root", property: "outline", message: `focus indicator ${style.outlineStyle} ${width}px at ${contrast(over(ring, outside), outside).toFixed(2)}:1`, measured: `${contrast(over(ring, outside), outside).toFixed(2)}:1`, expected: "solid ring, 3:1" });
    }

    // H7: a 24 x 24 hit target (own box or an associated label).
    for (const c of controls(comp)) {
      const r = c.getBoundingClientRect();
      const label = (c as HTMLInputElement).labels?.[0]?.getBoundingClientRect();
      const ok = (r.width >= 24 && r.height >= 24) || (label && label.width >= 24 && label.height >= 24);
      if (!ok) out.push({ rule: "H7", component: comp.getAttribute("data-component") || "Button", variant, state, part: describe(c), property: "target-size", message: `hit target ${px(r.width)} x ${px(r.height)}`, measured: `${px(r.width)} x ${px(r.height)}`, expected: ">= 24 x 24" });
    }
  }
  return out;
}

const SOFT = new Set(["T2", "RTL"]);

export type TileScore = { score: number; hard: number; soft: number; rules: Record<string, number>; findings: Finding[] };

const key = (f: Finding) => [f.rule, f.component, f.variant, f.state, f.part, f.property].join("|");

export function scoreFindings(findings: Finding[]): TileScore {
  const seen = new Map<string, Finding>();
  for (const f of findings) if (!seen.has(key(f))) seen.set(key(f), f);
  const unique = [...seen.values()];
  const rules: Record<string, number> = {};
  let hard = 0, soft = 0;
  for (const f of unique) {
    if (HARD.has(f.rule)) { hard++; rules[f.rule] = (rules[f.rule] ?? 0) + 1; }
    else if (SOFT.has(f.rule)) soft++;
  }
  return { score: 10 * hard + soft, hard, soft, rules, findings: unique };
}

/** T2: a literal length or color in the look file that equals a token. Soft. */
export function t2Findings(css: string, tokenValues: { lengths: Set<number>; colors: Set<string> }): Finding[] {
  const out: Finding[] = [];
  const root = postcss.parse(css);
  root.walkDecls((decl) => {
    if (decl.parent?.type === "atrule" && /media|container/.test((decl.parent as postcss.AtRule).name)) return;
    const value = decl.value;
    if (/\bvar\(/.test(value)) return;
    const hexes = value.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    for (const hex of hexes) {
      const norm = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex.slice(0, 7).toLowerCase();
      if (tokenValues.colors.has(norm)) out.push({ rule: "T2", component: "Button", variant: "", state: "", part: "", property: decl.prop, message: `literal ${hex} equals a token` });
    }
    const lens = value.match(/\b\d+(?:\.\d+)?(?:px|rem)\b/g) ?? [];
    for (const len of lens) {
      const n = parseFloat(len) * (len.endsWith("rem") ? 16 : 1);
      if (n !== 0 && tokenValues.lengths.has(Math.round(n * 100) / 100)) out.push({ rule: "T2", component: "Button", variant: "", state: "", part: "", property: decl.prop, message: `literal ${len} equals a token` });
    }
  });
  return out;
}
