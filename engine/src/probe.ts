// In-page probe (piece 7): H1 to H9 and T1, the rules that read rendered DOM.
// T2 and RTL read CSS text and live in css-rules.ts. The probe returns raw
// findings; scoreFindings() dedupes and counts them per spec/scoring.json.
//
// collectFindingsInPage is serialized into the page by Playwright, so it must
// stay self-contained: no imports and no outer references.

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
  selector?: string;
};

export type T1Table = {
  spaces: number[];
  radii: number[];
  fontSizes: number[];
  lineHeights: number[];
  fontWeights: number[];
  fontFamilies: string[];
  durations: number[];
  borderWidths: number[];
  componentPaddings: number[];
  componentLineHeights: number[];
  componentRadii: number[];
};

export type ProbeOptions = { pageKind: "showcase" | "screen" | "fixture"; t1?: T1Table };

const HARD = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "H7", "M2"]);
const SOFT = new Set(["T1", "T2", "RTL", "M1"]);

/** Runs inside the page. Self-contained. */
export function collectFindingsInPage(opts: ProbeOptions): Finding[] {
  type F = Finding;
  const out: F[] = [];
  const px = (n: number) => `${Math.round(n * 100) / 100}px`;
  const TOL = 0.5;
  const near = (n: number, list: number[], tol = TOL) => list.some((t) => Math.abs(t - n) <= tol);

  // ---- colors --------------------------------------------------------------
  type RGB = { r: number; g: number; b: number; a: number };
  const clamp = (n: number) => Math.max(0, Math.min(255, n));
  const parseColor = (css: string): RGB => {
    const s = css.trim();
    if (!s || s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
    if (s.startsWith("#")) {
      let h = s.slice(1);
      if (h.length === 3) h = h.split("").map((c) => c + c).join("");
      if (h.length === 4) h = h.split("").map((c) => c + c).join("");
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }
    const m = /rgba?\(([^)]+)\)/.exec(s);
    if (m) {
      const parts = m[1].split(/[ ,/]+/).filter(Boolean);
      const num = (x: string) => (x.endsWith("%") ? (parseFloat(x) / 100) * 255 : parseFloat(x));
      return { r: num(parts[0]), g: num(parts[1]), b: num(parts[2]), a: parts.length > 3 ? parseFloat(parts[3]) : 1 };
    }
    // Named colors used by fixtures.
    const named: Record<string, RGB> = {
      white: { r: 255, g: 255, b: 255, a: 1 }, black: { r: 0, g: 0, b: 0, a: 1 },
      red: { r: 255, g: 0, b: 0, a: 1 }, green: { r: 0, g: 128, b: 0, a: 1 }, blue: { r: 0, g: 0, b: 255, a: 1 },
      gray: { r: 128, g: 128, b: 128, a: 1 }, grey: { r: 128, g: 128, b: 128, a: 1 },
    };
    return named[s.toLowerCase()] ?? { r: 0, g: 0, b: 0, a: 1 };
  };
  const over = (fg: RGB, bg: RGB): RGB => ({
    r: clamp(fg.r * fg.a + bg.r * (1 - fg.a)),
    g: clamp(fg.g * fg.a + bg.g * (1 - fg.a)),
    b: clamp(fg.b * fg.a + bg.b * (1 - fg.a)),
    a: 1,
  });
  const lum = (c: RGB) => {
    const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  };
  const contrast = (a: RGB, b: RGB) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
  const opacityOf = (el: Element) => { let o = 1; for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity || 1); return o; };
  /** Painted background under an element: ancestors' backgrounds from the canvas down, with opacity. */
  const backgroundUnder = (el: Element | null): RGB => {
    const chain: Element[] = [];
    for (let n = el; n; n = n.parentElement) chain.unshift(n);
    let acc: RGB = { r: 255, g: 255, b: 255, a: 1 };
    for (const n of chain) {
      const cs = getComputedStyle(n);
      const c = parseColor(cs.backgroundColor);
      const o = Number(cs.opacity || 1);
      if (c.a > 0) acc = over({ ...c, a: c.a * o }, acc);
    }
    return acc;
  };
  const visible = (el: Element) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    // A 1x1 clipped element is a visually hidden form input or an sr-only label.
    // Effective opacity, through ancestors: text inside a transparent wrapper
    // (a library hiding a loading button's label that way) is not visible.
    return cs.display !== "none" && cs.visibility !== "hidden" && opacityOf(el) >= 0.5 && r.width > 1 && r.height > 1;
  };
  // WCAG 1.4.3 exempts text that is part of an inactive control. That includes
  // a <label> naming a disabled control, whether it wraps the control or names
  // it with for= (as a library that styles a native input does).
  const disabled = (el: Element) => {
    if (el.closest("[disabled],[aria-disabled='true'],:disabled,fieldset[disabled]")) return true;
    const label = el.closest("label") as HTMLLabelElement | null;
    const control = label?.control as (HTMLElement & { disabled?: boolean }) | null | undefined;
    return !!control && (control.disabled === true || control.getAttribute("aria-disabled") === "true");
  };
  const nearestAttr = (el: Element, attr: string) => { const n = el.closest(`[${attr}]`); return n ? (n.getAttribute(attr) as string) || "" : ""; };
  const partOf = (el: Element) => el.getAttribute("data-part") || (el.getAttribute("class") || "").split(/\s+/)[0] || el.tagName.toLowerCase();
  const sel = (el: Element) => {
    const comp = el.closest("[data-component]");
    const part = el.getAttribute("data-part");
    return `${comp ? `[data-component="${comp.getAttribute("data-component")}"] ` : ""}${part ? `[data-part="${part}"]` : el.tagName.toLowerCase()}`;
  };
  const emit = (rule: string, el: Element | null, property: string, message: string, measured: string, expected: string) => {
    const comp = el?.closest("[data-component]") ?? null;
    out.push({
      rule,
      component: comp ? (comp.getAttribute("data-component") as string) : "page",
      variant: comp ? (comp.getAttribute("data-variant") as string) || "" : "",
      state: comp ? ((comp.getAttribute("data-force-state") as string) || (comp.querySelector("[data-force-state]")?.getAttribute("data-force-state") as string) || "rest") : "rest",
      part: el ? partOf(el) : "page",
      property,
      message,
      measured,
      expected,
      selector: el ? sel(el) : "document",
    });
  };

  // Canonical control list shared by H3, H6, H7, H8.
  const CONTROL = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=checkbox], [role=switch], [role=combobox], [role=option], [role=radio], [role=menuitem], [role=slider], [role=link], [tabindex]:not([tabindex='-1'])";
  const controlsIn = (root: ParentNode, includeDisabled = false) => [...root.querySelectorAll(CONTROL)].filter((el) => {
    if ((el as HTMLInputElement).disabled || el.getAttribute("type") === "hidden") return false;
    if (!includeDisabled && disabled(el)) return false;
    const r = el.getBoundingClientRect();
    // A visually hidden form input (Base UI renders a 1x1 one) is not a control.
    return !(r.width <= 1 && r.height <= 1);
  });
  const overlayOf = (el: Element) => el.closest('[data-overlay],[role=listbox],[data-part="popup"]');

  // ---- H1: reflow + containment -------------------------------------------
  const de = document.scrollingElement || document.documentElement;
  const docOverflow = de.scrollWidth - de.clientWidth;
  if (docOverflow >= 1) {
    let worst: Element | null = null, worstP = 0;
    for (const el of [...document.querySelectorAll("[data-component] *, [data-component]")]) {
      if (el.closest("[data-scroll-container]")) continue;
      const r = el.getBoundingClientRect();
      const p = Math.max(0, r.right - window.innerWidth, -r.left);
      if (p > worstP) { worstP = p; worst = el; }
    }
    emit("H1", worst, "overflow-inline", `document scrolls sideways by ${px(docOverflow)}`, px(docOverflow), "0px");
  }
  // Containment: one finding per tile (or per component when there are no
  // tiles), covering the component and its required parts and slots.
  const tilesAll = [...document.querySelectorAll("[data-tile]")];
  const containmentRoots = tilesAll.length ? tilesAll : [...document.querySelectorAll("[data-component]")];
  for (const el of containmentRoots) {
    if (el.closest("[data-scroll-container]")) continue;
    const r = el.getBoundingClientRect();
    const tile = el.closest("[data-tile]") as HTMLElement | null;
    const t = tile?.getBoundingClientRect();
    const escapes = (box: DOMRect) => box.left < -1 || box.right > window.innerWidth + 1 || (!!t && (box.left < t.left - 1 || box.right > t.right + 1 || box.top < t.top - 1 || box.bottom > t.bottom + 1));
    if (r.width <= 1 || r.height <= 1) { emit("H1", el, "rendered", "component has zero size", "0", "> 0"); continue; }
    let bad = escapes(r);
    let which = "component";
    if (!bad) {
      for (const p of [...el.querySelectorAll("[data-part],[data-slot]")]) {
        if (p.closest("[data-scroll-container]")) continue;
        // A part that is not drawn cannot be seen escaping (a library moves a
        // loading button's label out under a transparent wrapper). A look file
        // cannot hide a part this way: anti-cheat refuses it (AC1, AC5).
        if (!visible(p)) continue;
        const pr = p.getBoundingClientRect();
        if (pr.width > 1 && escapes(pr)) { bad = true; which = p.getAttribute("data-part") || p.getAttribute("data-slot") || "part"; break; }
      }
    }
    if (bad) emit("H1", el, "containment", `${which} escapes ${t && escapes(r) ? "its tile" : "the viewport"}`, `${px(r.left)}..${px(r.right)}`, "inside");
  }

  const components = [...document.querySelectorAll("[data-component]")];
  const tiles = [...document.querySelectorAll("[data-tile]")];
  const scope: Element[] = tiles.length ? tiles : components.length ? components : [document.body];

  // ---- per component: H2, H3, H4, H5, H6, H7 ------------------------------
  for (const comp of scope) {
    const textEls = [...comp.querySelectorAll("*")].filter((el) => {
      if (!visible(el)) return false;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3 && (n.textContent || "").trim());
      if (own.length) return true;
      const tag = el.tagName.toLowerCase();
      // An input's value counts as text only where the browser renders it: a
      // native checkbox's value ("on") or a radio's is never drawn, so those
      // are not text (a library that styles a native checkbox, like Mantine,
      // would otherwise be read as text in the browser's default black).
      const nonText = tag === "input" && /^(checkbox|radio|range|color|file|hidden)$/i.test((el as HTMLInputElement).type);
      if ((tag === "input" || tag === "textarea") && !nonText && ((el as HTMLInputElement).value || (el as HTMLInputElement).placeholder)) return true;
      return false;
    });

    // H2 (a) range rects vs ancestors; (b) ellipsis/clamp.
    for (const el of textEls) {
      const truncate = !!el.closest('[data-truncate="true"]');
      const nodes = [...el.childNodes].filter((n) => n.nodeType === 3 && (n.textContent || "").trim());
      if (nodes.length) {
        const range = document.createRange();
        range.setStart(nodes[0], 0);
        const last = nodes[nodes.length - 1] as Text;
        range.setEnd(last, (last.textContent || "").length);
        const rects = [...range.getClientRects()];
        let clipped: { by: Element; amount: number } | null = null;
        for (let a: Element | null = el; a && a !== comp.parentElement; a = a.parentElement) {
          const cs = getComputedStyle(a);
          // A text rect beyond a visible-overflow box is normal for inline and
          // flex content, not a clip. A scroll container scrolls, so its
          // horizontal overflow is not a clip either.
          const scrollAxis = ["auto", "scroll"].includes(cs.overflowX) || ["auto", "scroll"].includes(cs.overflowY);
          if (cs.overflow !== "visible" && !scrollAxis && !a.closest("[data-scroll-container]")) {
            const ar = a.getBoundingClientRect();
            for (const r of rects) {
              const amt = Math.max(r.bottom - ar.bottom, ar.top - r.top, r.right - ar.right, ar.left - r.left);
              if (amt >= 3) { clipped = { by: a, amount: amt }; break; }
            }
            if (clipped) break;
          }
          const overV = a.scrollHeight - a.clientHeight;
          const overH = a.scrollWidth - a.clientWidth;
          const scrollable = cs.overflow === "auto" || cs.overflow === "scroll" || !!a.closest("[data-scroll-container]");
          if (!scrollable && Math.max(overV, overH) >= 3) { clipped = { by: a, amount: Math.max(overV, overH) }; break; }
          if (a === comp) break;
        }
        if (clipped && !truncate) emit("H2", el, "block-size", `text protrudes ${px(clipped.amount)} beyond ${partOf(clipped.by)}`, px(clipped.amount), "< 3px");
      }
      const cs = getComputedStyle(el);
      if (!truncate) {
        if (cs.textOverflow === "ellipsis" && el.scrollWidth - el.clientWidth > 0) emit("H2", el, "text-overflow", "ellipsis truncates without permission", px(el.scrollWidth - el.clientWidth), "no truncation");
        if ((cs.webkitLineClamp && cs.webkitLineClamp !== "none") && el.scrollHeight - el.clientHeight > 0) emit("H2", el, "line-clamp", "line-clamp truncates without permission", px(el.scrollHeight - el.clientHeight), "no clamp");
      }
    }

    // H3 is document-wide (below) so a pair across two components on a screen
    // is caught too.

    // H2 (c): a text box intersecting another text box or control by > 4 px².
    {
      const textSet = new Set(textEls);
      const boxes = [...textEls, ...controlsIn(comp)].filter(visible).map((el) => ({ el, r: el.getBoundingClientRect() }));
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const A = boxes[i], B = boxes[j];
        if (!textSet.has(A.el) && !textSet.has(B.el)) continue;
        if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
        if (!!overlayOf(A.el) !== !!overlayOf(B.el)) continue;
        const w = Math.max(0, Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left));
        const h = Math.max(0, Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top));
        if (w * h > 4) emit("H2", A.el, "overlap", `text overlaps another box by ${Math.round(w * h)}px²`, `${Math.round(w * h)}px²`, "<= 4px²");
      }
    }

    // H4: text contrast.
    for (const el of textEls) {
      if (disabled(el)) continue;
      const cs = getComputedStyle(el);
      const bg = backgroundUnder(el);
      const size = parseFloat(cs.fontSize) || 14;
      const weight = Number(cs.fontWeight) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      const check = (colorCss: string) => {
        const fg0 = parseColor(colorCss);
        if (fg0.a === 0) return;
        const fg = { ...fg0, a: fg0.a * opacityOf(el) };
        const ratio = contrast(over(fg, bg), bg);
        if (ratio < need) emit("H4", el, "color", `text contrast ${ratio.toFixed(2)}:1`, `${ratio.toFixed(2)}:1`, `${need}:1`);
      };
      check(cs.color);
      const tag = el.tagName.toLowerCase();
      if ((tag === "input" || tag === "textarea")) {
        const val = (el as HTMLInputElement).value;
        if (!val && (el as HTMLInputElement).placeholder) check(getComputedStyle(el, "::placeholder").color);
      }
    }

    // H5: non-text contrast.
    for (const el of [...comp.querySelectorAll("[data-nontext]")]) {
      if (disabled(el)) continue;
      const cs = getComputedStyle(el);
      const outside = backgroundUnder(el.parentElement ?? el);
      const againstSelf = el.getAttribute("data-nontext-against") === "self";
      const fill = parseColor(cs.backgroundColor);
      const ringShadow = /(?:^|\s)(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8})/.exec(cs.boxShadow || "");
      const ringOk = !!ringShadow && /0px\s+0px\s+0px\s+[1-9]/.test(cs.boxShadow) && contrast(over({ ...parseColor(ringShadow[1]), a: parseColor(ringShadow[1]).a * opacityOf(el) }, outside), outside) >= 3;
      const fillPasses = fill.a > 0 && contrast(over({ ...fill, a: fill.a * opacityOf(el) }, outside), outside) >= 3;
      let minRatio = Infinity;
      if (againstSelf) {
        const fg = parseColor(cs.color).a > 0 ? parseColor(cs.color) : fill;
        minRatio = contrast(over({ ...fg, a: fg.a * opacityOf(el) }, outside), outside);
      } else {
        // All four sides must meet the threshold.
        for (const side of ["Top", "Right", "Bottom", "Left"]) {
          const w = parseFloat((cs as any)[`border${side}Width`]) || 0;
          const c = parseColor((cs as any)[`border${side}Color`]);
          if (w >= 1 && c.a > 0) minRatio = Math.min(minRatio, contrast(over({ ...c, a: c.a * opacityOf(el) }, outside), outside));
        }
        if (minRatio === Infinity) minRatio = contrast(over({ ...fill, a: fill.a * opacityOf(el) }, outside), outside);
      }
      if (minRatio < 3 && !fillPasses && !ringOk) emit("H5", el, againstSelf ? "color" : "border-color", `boundary contrast ${minRatio.toFixed(2)}:1`, `${minRatio.toFixed(2)}:1`, "3:1");
    }

    // H6: focus visible (computed fast path + obscuration).
    const tileControls = controlsIn(comp);
    for (const c of tileControls) {
      if (!visible(c)) continue;
      // A forced focus-visible tile represents one focused control: the first
      // control in the tile. The others are not focused.
      const selfForced = c.matches('[data-force-state="focus-visible"]');
      const ancestorForced = !!c.closest('[data-force-state="focus-visible"]') && tileControls[0] === c;
      const focusedNow = document.activeElement === c && c.matches(":focus-visible");
      const isFocus = selfForced || ancestorForced || focusedNow;
      if (!isFocus) continue;
      const cs = getComputedStyle(c);
      const ow = parseFloat(cs.outlineWidth) || 0;
      const outside = backgroundUnder(c.parentElement ?? c);
      const ringColor = over({ ...parseColor(cs.outlineColor), a: parseColor(cs.outlineColor).a * opacityOf(c) }, outside);
      const solid = cs.outlineStyle === "solid" && ow >= 1;
      const ringContrast = contrast(ringColor, outside);
      // A solid box-shadow ring (blur 0, spread >= 1) at 3:1 also counts.
      const shadowColor = /(?:^|\s)(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8})/.exec(cs.boxShadow || "");
      const shadow = !!shadowColor && /0px\s+0px\s+0px\s+[1-9]/.test(cs.boxShadow) && contrast(over({ ...parseColor(shadowColor[1]), a: parseColor(shadowColor[1]).a * opacityOf(c) }, outside), outside) >= 3;
      if (!(solid && ringContrast >= 3) && !shadow) {
        emit("H6", c, "outline", `focus indicator ${cs.outlineStyle} ${px(ow)} at ${ringContrast.toFixed(2)}:1`, `${ringContrast.toFixed(2)}:1`, "solid ring 3:1");
      }
      // SC 2.4.11 obscuration: only when the control is in the viewport. Ignore
      // Base UI's inert guard and pointer-events:none layers.
      const r = c.getBoundingClientRect();
      const inView = r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
      if (inView) {
        const hit = document.elementFromPoint(Math.max(0, Math.min(window.innerWidth - 1, r.left + r.width / 2)), Math.max(0, Math.min(window.innerHeight - 1, r.top + r.height / 2)));
        const inert = !!hit?.closest("[data-base-ui-inert],[aria-hidden='true']") || (hit ? getComputedStyle(hit).pointerEvents === "none" : false);
        if (hit && hit !== c && !c.contains(hit) && !hit.contains(c) && !inert) emit("H6", c, "obscured", "focused control is covered", hit.tagName.toLowerCase(), "control on top");
      }
    }

    // H7: target size (disabled controls are not exempt).
    const allControls = controlsIn(document, true);
    for (const c of controlsIn(comp, true)) {
      if (!visible(c)) continue;
      const r = c.getBoundingClientRect();
      const labels = (c as HTMLInputElement).labels;
      const label = labels?.[0]?.getBoundingClientRect() ?? c.closest("label")?.getBoundingClientRect();
      const ok = (r.width >= 24 && r.height >= 24) || (label && label.width >= 24 && label.height >= 24);
      if (ok) continue;
      // Inline exception: parent block has text outside interactive elements.
      const parent = c.parentElement;
      const inline = parent ? [...parent.childNodes].some((n) => n.nodeType === 3 && (n.textContent || "").trim().length > 0) : false;
      if (inline) continue;
      // Spacing exception: screens and fixtures only, never showcase tiles.
      if (opts.pageKind !== "showcase" && !c.closest("[data-tile]")) {
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = 12;
        let blocked = false;
        for (const d of allControls) {
          if (d === c) continue;
          const dr = d.getBoundingClientRect();
          if (dr.width === 0) continue;
          const nx = Math.max(dr.left, Math.min(cx, dr.right)), ny = Math.max(dr.top, Math.min(cy, dr.bottom));
          const boxDist = Math.hypot(cx - nx, cy - ny);
          const dSmall = dr.width < 24 || dr.height < 24;
          const centerDist = Math.hypot(cx - (dr.left + dr.width / 2), cy - (dr.top + dr.height / 2));
          if (boxDist < rad || (dSmall && centerDist < 24)) { blocked = true; break; }
        }
        if (!blocked) continue;
      }
      emit("H7", c, "target-size", `hit target ${px(r.width)} x ${px(r.height)}`, `${px(r.width)} x ${px(r.height)}`, ">= 24 x 24");
    }
  }

  // ---- H3: control overlap (document-wide) --------------------------------
  {
    const ctrls = controlsIn(document);
    for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
      const a = ctrls[i], b = ctrls[j];
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      if (ra.width === 0 || rb.width === 0 || !visible(a) || !visible(b)) continue;
      if ((ra.left <= rb.left && ra.top <= rb.top && ra.right >= rb.right && ra.bottom >= rb.bottom) || (rb.left <= ra.left && rb.top <= ra.top && rb.right >= ra.right && rb.bottom >= ra.bottom)) continue;
      const oa = overlayOf(a), ob = overlayOf(b);
      if (!!oa !== !!ob) continue; // exactly one inside an open overlay
      const w = Math.max(0, Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left));
      const h = Math.max(0, Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top));
      if (w * h > 4) emit("H3", a, "overlap", `controls overlap by ${Math.round(w * h)}px²`, `${Math.round(w * h)}px²`, "<= 4px²");
    }
  }

  // ---- H8: accessible name -------------------------------------------------
  const accessibleName = (el: Element): string => {
    const labelledby = el.getAttribute("aria-labelledby");
    if (labelledby) { const t = labelledby.split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ").trim(); if (t) return t; }
    const aria = el.getAttribute("aria-label"); if (aria && aria.trim()) return aria.trim();
    const labels = (el as HTMLInputElement).labels; if (labels && labels.length) { const t = [...labels].map((l) => l.textContent || "").join(" ").trim(); if (t) return t; }
    const tag = el.tagName.toLowerCase();
    if (tag === "img") return (el.getAttribute("alt") || "").trim();
    const title = el.getAttribute("title"); if (title && title.trim()) return title.trim();
    return (el.textContent || "").trim();
  };
  const clean = (s: string) => s.replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
  for (const c of controlsIn(document)) {
    if (!visible(c)) continue;
    const name = accessibleName(c);
    if (!name) { emit("H8", c, "name", "control has no accessible name", "", "non-empty name"); continue; }
    const role = c.getAttribute("role") || c.tagName.toLowerCase();
    const popupTrigger = c.getAttribute("aria-haspopup") !== null || c.getAttribute("aria-expanded") !== null;
    let visibleText = "";
    if (role === "checkbox" || role === "switch") visibleText = clean(c.closest("label")?.querySelector('[data-slot="label"]')?.textContent || c.closest("label")?.textContent || "");
    else if (!popupTrigger && (role === "button" || role === "tab" || c.tagName.toLowerCase() === "button" || c.tagName.toLowerCase() === "a")) visibleText = clean(c.textContent || "");
    if (visibleText && !clean(name).includes(visibleText)) emit("H8", c, "label-in-name", `name "${name}" does not hold "${visibleText}"`, name, visibleText);
  }

  // ---- H9: main landmark ---------------------------------------------------
  const mains = document.querySelectorAll("main, [role=main]").length;
  if (mains !== 1) emit("H9", null, "main", `page has ${mains} main landmarks`, String(mains), "1");

  // ---- T1: off the scale ---------------------------------------------------
  const t1 = opts.t1;
  if (t1) {
    const seen = new Set<string>();
    const t1emit = (el: Element, prop: string, value: string) => {
      const comp = el.closest("[data-component]")?.getAttribute("data-component") || "page";
      const k = `${comp}|${prop}|${value}`;
      if (seen.has(k)) return;
      seen.add(k);
      emit("T1", el, prop, `${prop} ${value} is off the scale`, value, "on scale");
    };
    const families = new Set(t1.fontFamilies.map((f) => f.toLowerCase()));
    for (const el of [...document.querySelectorAll("[data-component] *")]) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      for (const side of ["Top", "Right", "Bottom", "Left"]) {
        const v = parseFloat((cs as any)[`padding${side}`]) || 0;
        if (v !== 0 && !near(v, t1.spaces) && !near(v, t1.componentPaddings)) t1emit(el, "padding", px(v));
      }
      for (const g of ["rowGap", "columnGap"]) {
        const v = parseFloat((cs as any)[g]) || 0;
        if (v !== 0 && !near(v, t1.spaces)) t1emit(el, "gap", px(v));
      }
      for (const corner of ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"]) {
        const v = parseFloat((cs as any)[corner]) || 0;
        const pill = v >= Math.min(r.width, r.height) / 2 - 1 && v > 0;
        if (v !== 0 && !near(v, t1.radii) && !near(v, t1.componentRadii) && !pill) t1emit(el, "border-radius", px(v));
      }
      const fs = parseFloat(cs.fontSize) || 0;
      if (fs && !near(fs, t1.fontSizes)) t1emit(el, "font-size", px(fs));
      const ff = (cs.fontFamily || "").split(",")[0].replace(/["']/g, "").trim().toLowerCase();
      if (ff && !families.has(ff)) t1emit(el, "font-family", ff);
      const fw = Number(cs.fontWeight) || 400;
      if (!t1.fontWeights.includes(fw)) t1emit(el, "font-weight", String(fw));
      const lh = cs.lineHeight;
      if (lh !== "normal") {
        const v = parseFloat(lh) || 0;
        const ratio = fs ? v / fs : 0;
        if (v && !near(ratio, t1.lineHeights, 0.01) && !near(v, t1.componentLineHeights)) t1emit(el, "line-height", px(v));
      }
      for (const d of ["transitionDuration", "animationDuration"]) {
        const first = (cs as any)[d]?.split(",")[0];
        const v = parseFloat(first) * 1000;
        if (v > 0 && !near(v, t1.durations, 1)) t1emit(el, d === "transitionDuration" ? "transition-duration" : "animation-duration", `${v}ms`);
      }
    }
  }

  return out;
}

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
    else if (SOFT.has(f.rule)) { soft++; rules[f.rule] = (rules[f.rule] ?? 0) + 1; }
  }
  return { score: 10 * hard + soft, hard, soft, rules, findings: unique };
}

export { HARD, SOFT };

// ---- motion column (round 53): M1 and M2 -----------------------------------
// The motion probe runs in the page on the motion column, where the engine does
// not freeze transitions. M1 (soft) compares every declared transition and
// animation with the motion tokens and plays each transition (a small inline
// change on a colour, opacity, transform or shadow, then element.getAnimations())
// to read the duration and easing the browser actually runs. M2 (hard) runs
// with prefers-reduced-motion: reduce emulated and reports any transition or
// animation that still runs.
//
// collectMotionFindingsInPage is serialized into the page by Playwright, so it
// must stay self-contained: no imports and no outer references.

export type MotionOptions = { durations: number[]; easing: string; reduced: boolean };

export function collectMotionFindingsInPage(opts: MotionOptions): Finding[] {
  type F = Finding;
  const out: F[] = [];
  const norm = (s: string) => s.replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").trim().toLowerCase();
  const NAMED: Record<string, string> = {
    ease: "cubic-bezier(0.25, 0.1, 0.25, 1)",
    "ease-out": "cubic-bezier(0, 0, 0.58, 1)",
    "ease-in": "cubic-bezier(0.42, 0, 1, 1)",
    "ease-in-out": "cubic-bezier(0.42, 0, 0.58, 1)",
    linear: "linear",
  };
  const normEase = (s: string) => { const n = norm(s); return NAMED[n] ?? n; };
  const target = normEase(opts.easing);
  const tokenDurs = opts.durations.map((d) => `${Math.round(d)}ms`).join(" / ");
  const onToken = (ms: number) => opts.durations.some((t) => Math.abs(t - ms) <= 1);
  const partOf = (el: Element) => el.getAttribute("data-part") || (el.getAttribute("class") || "").split(/\s+/)[0] || el.tagName.toLowerCase();
  const sel = (el: Element) => {
    const comp = el.closest("[data-component]");
    const part = el.getAttribute("data-part");
    return `${comp ? `[data-component="${comp.getAttribute("data-component")}"] ` : ""}${part ? `[data-part="${part}"]` : el.tagName.toLowerCase()}`;
  };
  const emit = (rule: string, el: Element, property: string, message: string, measured: string, expected: string) => {
    const comp = el.closest("[data-component]");
    out.push({
      rule,
      component: comp ? (comp.getAttribute("data-component") as string) : "page",
      variant: comp ? (comp.getAttribute("data-variant") as string) || "" : "",
      state: comp ? ((comp.getAttribute("data-force-state") as string) || (comp.querySelector("[data-force-state]")?.getAttribute("data-force-state") as string) || "rest") : "rest",
      part: partOf(el),
      property,
      message,
      measured,
      expected,
      selector: sel(el),
    });
  };
  const splitList = (s: string) => s.split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean);
  const PLABLE = ["background-color", "color", "border-color", "opacity", "transform", "box-shadow"];

  for (const comp of [...document.querySelectorAll("[data-component]")]) {
    for (const el of [comp, ...comp.querySelectorAll("*")]) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const props = splitList(cs.transitionProperty || "all");
      const durs = splitList(cs.transitionDuration || "0s").map((s) => parseFloat(s) * 1000);
      const eases = splitList(cs.transitionTimingFunction || "ease");
      const anims = splitList(cs.animationName || "none");
      const animDurs = splitList(cs.animationDuration || "0s").map((s) => parseFloat(s) * 1000);
      const animEases = splitList(cs.animationTimingFunction || "ease");
      const maxDur = Math.max(0, ...durs.filter((_, i) => (props[Math.min(i, props.length - 1)] ?? "all") !== "none"));
      const runningAnims = anims.filter((n) => n !== "none");

      if (opts.reduced) {
        // M2: under prefers-reduced-motion: reduce nothing may still animate.
        if (maxDur > 1) {
          const p = props[0] ?? "all";
          emit("M2", el, "transition", `transition ${p} still runs ${Math.round(maxDur)}ms under prefers-reduced-motion: reduce`, `${Math.round(maxDur)}ms`, "0ms");
        }
        if (runningAnims.length && Math.max(0, ...animDurs) > 1) {
          emit("M2", el, "animation", `animation ${runningAnims[0]} still runs ${Math.round(Math.max(...animDurs))}ms under prefers-reduced-motion: reduce`, `${Math.round(Math.max(...animDurs))}ms`, "0ms");
        }
        continue;
      }

      // M1: declared transition durations and easings must be the motion tokens.
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const d = durs[Math.min(i, durs.length - 1)] ?? 0;
        if (p === "none" || !(d > 0)) continue;
        if (!onToken(d)) emit("M1", el, "transition-duration", `transition ${p} runs ${Math.round(d)}ms, not a motion token (${tokenDurs})`, `${Math.round(d)}ms`, tokenDurs);
        const rawEase = eases[Math.min(i, eases.length - 1)] ?? "ease";
        if (normEase(rawEase) !== target) emit("M1", el, "transition-timing-function", `transition ${p} eases with ${rawEase}, not the standard easing token`, rawEase, opts.easing);
      }
      for (let i = 0; i < runningAnims.length; i++) {
        const name = runningAnims[i];
        const d = animDurs[Math.min(i, animDurs.length - 1)] ?? 0;
        if (!(d > 0)) continue;
        if (!onToken(d)) emit("M1", el, "animation-duration", `animation ${name} runs ${Math.round(d)}ms, not a motion token (${tokenDurs})`, `${Math.round(d)}ms`, tokenDurs);
        const rawEase = animEases[Math.min(i, animEases.length - 1)] ?? "ease";
        if (normEase(rawEase) !== target && normEase(rawEase) !== "linear") emit("M1", el, "animation-timing-function", `animation ${name} eases with ${rawEase}, not linear or the standard easing token`, rawEase, "linear or " + opts.easing);
      }

      // Play the transition: a small inline change on a colour, opacity,
      // transform or shadow, then read the animation the browser actually runs.
      const playable = props.find((p) => PLABLE.includes(p));
      if (playable && maxDur > 0) {
        const style = (el as HTMLElement).style;
        const prev = style.getPropertyValue(playable);
        try {
          const cur = cs.getPropertyValue(playable);
          const next = playable === "opacity" ? "0.99" : playable === "transform" ? "translateX(0.01px)" : playable === "box-shadow" ? "inset 0 0 0 0.01px rgb(0, 0, 0)" : cur === "rgb(0, 0, 0)" ? "rgb(1, 1, 1)" : "rgb(0, 0, 0)";
          style.setProperty(playable, next);
          const played = (el as HTMLElement).getAnimations().filter((a) => ((a as unknown as { transitionProperty?: string }).transitionProperty ?? "") === playable);
          for (const a of played) {
            const t = a.effect ? (a.effect as KeyframeEffect).getTiming() : null;
            const dur = typeof t?.duration === "number" ? t.duration : 0;
            const ease = String(t?.easing ?? "");
            if (dur > 0 && !onToken(dur)) emit("M1", el, "played-duration", `played ${playable} transition ran ${Math.round(dur)}ms, not a motion token (${tokenDurs})`, `${Math.round(dur)}ms`, tokenDurs);
            if (dur > 0 && normEase(ease) !== target) emit("M1", el, "played-easing", `played ${playable} transition eased with ${ease}, not the standard easing token`, ease, opts.easing);
          }
        } catch {}
        style.setProperty(playable, prev);
      }
    }
  }
  return out;
}
