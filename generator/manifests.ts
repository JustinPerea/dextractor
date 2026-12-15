// Component manifests (piece 5): the ten must-work components. Each is built
// to pass generator/contract/manifest.ts against any extraction's tokens.
// Variants and states are kept to what the two screens need, and the showcase
// covers every variant value and every state.

type Inst = { variant: Record<string, string>; state: string; slots: Record<string, unknown> };
type M = Record<string, unknown>;

const leaf = (name: string, base: string, parts: [string, string][], apg: M | null, quanta: M[], slots: M[], variants: M, states: string[], bindings: M[], instances: Inst[]): M => ({
  name,
  manifestVersion: 1,
  description: `${name} component generated from the extracted tokens; behavior from ${base}.`,
  tier: "leaf",
  function: { base, parts: parts.map(([pname, element]) => ({ name: pname, element })), apg: apg ?? { pattern: null, note: "Non-interactive; no APG pattern applies." } },
  files: { function: "function.tsx", look: "look.module.css" },
  quanta,
  slots,
  variants,
  states,
  bindings,
  showcase: { instances },
  reasons: [],
});

const composite = (name: string, contains: string[], parts: [string, string][], quanta: M[], slots: M[], variants: M, states: string[], bindings: M[], instances: Inst[]): M => ({
  name,
  manifestVersion: 1,
  description: `${name} composite generated from the extracted tokens, built from ${contains.join(" and ")}.`,
  tier: "composite",
  contains,
  function: { base: "composite", parts: parts.map(([pname, element]) => ({ name: pname, element })), apg: { pattern: null, note: "Composite layout; the contained controls carry their own behavior." } },
  files: { function: "function.tsx", look: "look.module.css" },
  quanta,
  slots,
  variants,
  states,
  bindings,
  showcase: { instances },
  reasons: [],
});

const b = (quantum: string, property: string, tokens: string[], reason: string, when?: Record<string, string>): M => ({
  quantum, property, tokens, combine: "direct", reason, ...(when ? { when } : {}),
});

const text = (name: string, part: string, maxLength: number, required: boolean, rests_on: string): M => ({ name, part, takes: "text", required, slots_by: "product", limit: { maxLength }, rests_on, truncate: false });

// ---- Button (reuses the piece-2 example manifest) --------------------------
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const Button = JSON.parse(readFileSync(fileURLToPath(new URL("../spec/examples/button.component.json", import.meta.url)), "utf8")) as M;
// Plan 3.2: the pass-1 bindings use the measured component fill and text; the
// AA-repaired semantic roles are what healing moves toward.
for (const bnd of (Button.bindings as any[])) {
  if (bnd.quantum === "container" && bnd.property === "background-color" && bnd.when?.tone === "primary") {
    bnd.tokens = ["component.button.fill.primary"];
    bnd.reason = "Measured: the reference's primary button fill, used as measured on pass 1 (plan 3.2).";
  }
  if (bnd.quantum === "label" && bnd.property === "color" && bnd.when?.tone === "primary") {
    bnd.tokens = ["component.button.text.primary"];
    bnd.reason = "Measured: the reference's primary button label color on pass 1 (plan 3.2).";
  }
}

// ---- TextField -------------------------------------------------------------
const TextField = leaf(
  "TextField", "@base-ui/react Field",
  [["root", "div"], ["label", "label"], ["control", "input"], ["help", "p"], ["error", "p"]],
  { pattern: "textbox", url: "https://www.w3.org/WAI/ARIA/apg/patterns/textbox/" },
  [
    { name: "field", kind: "fill", part: "control", required: true },
    { name: "label", kind: "text", part: "label", required: true },
    { name: "value", kind: "text", part: "control" },
    { name: "help", kind: "text", part: "help" },
    { name: "error", kind: "text", part: "error" },
    { name: "outline", kind: "line", part: "control" },
    { name: "focusRing", kind: "line", part: "control", required: true },
  ],
  [text("label", "label", 40, true, "Longest form label on the screens is 'VAT number' (10); 40 leaves room for its German form."), text("value", "control", 60, false, "Email and name fields fit 60 characters at the field width."), text("help", "help", 80, false, "Help text one line under the field."), text("error", "error", 80, false, "Error text one line under the field.")],
  {},
  ["rest", "focus-visible", "invalid", "disabled"],
  [
    b("field", "background-color", ["semantic.bg.canvas"], "The field sits on the page color."),
    b("field", "height", ["component.input.height"], "Measured input height."),
    b("field", "padding-inline", ["component.input.padding-inline"], "Measured input padding."),
    b("field", "border-radius", ["component.input.radius"], "Measured input radius."),
    b("label", "color", ["semantic.fg.primary"], "Field label is body text color."),
    b("label", "font-family", ["ref.font.family.sans"], "Measured family."),
    b("label", "font-size", ["ref.font.size.sm"], "Label is the small body size."),
    b("label", "font-weight", ["ref.font.weight.medium"], "Labels are medium weight."),
    b("value", "color", ["semantic.fg.primary"], "Input text is body text color."),
    b("value", "font-size", ["ref.font.size.sm"], "Input text is the small body size."),
    b("help", "color", ["semantic.fg.muted"], "Help text is muted."),
    b("help", "font-size", ["ref.font.size.xs"], "Help text is the smallest size."),
    b("error", "color", ["semantic.status.danger.fg"], "Error text uses the danger role."),
    b("error", "font-size", ["ref.font.size.xs"], "Error text is the smallest size."),
    b("outline", "border-color", ["semantic.border.default"], "Default field border is the default border role."),
    b("outline", "border-width", ["ref.border.width.thin"], "Measured border width."),
    b("outline", "border-color", ["semantic.status.danger.fg"], "Invalid fields use the danger border.", { state: "invalid" }),
    b("focusRing", "outline-color", ["semantic.focus.ring"], "Focus ring uses the focus role.", { state: "focus-visible" }),
    b("focusRing", "outline-width", ["ref.border.width.thick"], "A 2px ring.", { state: "focus-visible" }),
  ],
  [
    { variant: {}, state: "rest", slots: { label: "Full name", value: "Ada Lovelace" } },
    { variant: {}, state: "focus-visible", slots: { label: "Email", value: "ada@example.com" } },
    { variant: {}, state: "invalid", slots: { label: "VAT number", value: "GB", error: "Enter a full VAT number." } },
    { variant: {}, state: "disabled", slots: { label: "Account ID", value: "acct_1042" } },
    { variant: {}, state: "rest", slots: { label: "Email", value: "", help: "We only use this for receipts." } },
    { variant: {}, state: "rest", slots: { label: "Country", value: "United Kingdom" } },
  ],
);

// ---- Select ----------------------------------------------------------------
const Select = leaf(
  "Select", "@base-ui/react Select",
  [["root", "div"], ["label", "span"], ["trigger", "button"], ["value", "span"], ["icon", "span"], ["popup", "div"], ["item", "div"]],
  { pattern: "listbox", url: "https://www.w3.org/WAI/ARIA/apg/patterns/listbox/" },
  [
    { name: "trigger", kind: "fill", part: "trigger", required: true },
    { name: "value", kind: "text", part: "value" },
    { name: "icon", kind: "symbol", part: "icon" },
    { name: "popup", kind: "fill", part: "popup" },
    { name: "popupShadow", kind: "shadow", part: "popup" },
    { name: "item", kind: "text", part: "item" },
    { name: "outline", kind: "line", part: "trigger" },
    { name: "focusRing", kind: "line", part: "trigger", required: true },
  ],
  [text("label", "label", 40, true, "Filter label on the Orders toolbar."), text("option", "item", 40, true, "Longest filter option is 'Refunded' (8); 40 leaves room for German.")],
  {},
  ["rest", "focus-visible", "open", "disabled"],
  [
    b("trigger", "background-color", ["semantic.bg.canvas"], "The trigger sits on the page color."),
    b("trigger", "height", ["component.input.height"], "Select trigger matches input height."),
    b("trigger", "padding-inline", ["component.input.padding-inline"], "Matches input padding."),
    b("trigger", "border-radius", ["component.input.radius"], "Matches input radius."),
    b("value", "color", ["semantic.fg.primary"], "Selected value is body text color."),
    b("value", "font-size", ["ref.font.size.sm"], "Value is the small body size."),
    b("icon", "color", ["semantic.fg.muted"], "The chevron is muted."),
    b("icon", "width", ["ref.font.size.md"], "Chevron is one em of body text."),
    b("popup", "background-color", ["semantic.bg.surface"], "The popup is a raised surface."),
    b("popup", "border-radius", ["ref.radius.md"], "Popup uses the medium radius."),
    b("popupShadow", "box-shadow", ["ref.shadow.md"], "The popup lifts with the medium shadow."),
    b("item", "color", ["semantic.fg.primary"], "Items are body text color."),
    b("item", "font-size", ["ref.font.size.sm"], "Items are the small body size."),
    b("outline", "border-color", ["semantic.border.default"], "Trigger border is the default border role."),
    b("outline", "border-width", ["ref.border.width.thin"], "Measured border width."),
    b("focusRing", "outline-color", ["semantic.focus.ring"], "Focus ring uses the focus role.", { state: "focus-visible" }),
    b("focusRing", "outline-width", ["ref.border.width.thick"], "A 2px ring.", { state: "focus-visible" }),
  ],
  [
    { variant: {}, state: "rest", slots: { label: "Status", option: "All" } },
    { variant: {}, state: "focus-visible", slots: { label: "Status", option: "Open" } },
    { variant: {}, state: "open", slots: { label: "Status", option: "Open" } },
    { variant: {}, state: "disabled", slots: { label: "Status", option: "All" } },
    { variant: {}, state: "rest", slots: { label: "Country", option: "United Kingdom" } },
    { variant: {}, state: "rest", slots: { label: "Sort by", option: "Newest" } },
  ],
);

// ---- Checkbox --------------------------------------------------------------
const Checkbox = leaf(
  "Checkbox", "@base-ui/react Checkbox",
  [["root", "label"], ["box", "button"], ["indicator", "span"], ["label", "span"], ["description", "span"]],
  { pattern: "checkbox", url: "https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/" },
  [
    { name: "box", kind: "fill", part: "box", required: true },
    { name: "indicator", kind: "symbol", part: "indicator" },
    { name: "label", kind: "text", part: "label", required: true },
    { name: "description", kind: "text", part: "description" },
    { name: "outline", kind: "line", part: "box" },
    { name: "focusRing", kind: "line", part: "box", required: true },
  ],
  [text("label", "label", 60, true, "Terms checkbox label on the settings screen."), text("description", "description", 100, false, "One line under the checkbox.")],
  { description: { values: ["default", "with-description"], default: "default" } },
  ["rest", "checked", "focus-visible", "disabled"],
  [
    b("box", "background-color", ["semantic.bg.canvas"], "Unchecked box sits on the page color."),
    b("box", "height", ["ref.space.4"], "The box is 16px, one spacing step."),
    b("box", "border-radius", ["ref.radius.sm"], "The box uses the small radius."),
    b("box", "background-color", ["semantic.accent.primary"], "Checked box takes the accent fill.", { state: "checked" }),
    b("indicator", "color", ["semantic.accent.on-primary"], "The check mark is the on-accent color."),
    b("label", "color", ["semantic.fg.primary"], "Label is body text color."),
    b("label", "font-size", ["ref.font.size.sm"], "Label is the small body size."),
    b("description", "color", ["semantic.fg.muted"], "Description is muted."),
    b("description", "font-size", ["ref.font.size.xs"], "Description is the smallest size."),
    b("outline", "border-color", ["semantic.border.strong"], "Unchecked box border is the strong border role."),
    b("outline", "border-width", ["ref.border.width.thin"], "Measured border width."),
    b("focusRing", "outline-color", ["semantic.focus.ring"], "Focus ring uses the focus role.", { state: "focus-visible" }),
    b("focusRing", "outline-width", ["ref.border.width.thick"], "A 2px ring.", { state: "focus-visible" }),
  ],
  [
    { variant: { description: "default" }, state: "rest", slots: { label: "Email me receipts" } },
    { variant: { description: "default" }, state: "checked", slots: { label: "Email me receipts" } },
    { variant: { description: "default" }, state: "focus-visible", slots: { label: "Email me receipts" } },
    { variant: { description: "with-description" }, state: "rest", slots: { label: "I accept the terms", description: "You can change this later." } },
    { variant: { description: "with-description" }, state: "checked", slots: { label: "I accept the terms", description: "You can change this later." } },
    { variant: { description: "default" }, state: "disabled", slots: { label: "Use legacy billing" } },
  ],
);

// ---- Switch ----------------------------------------------------------------
const Switch = leaf(
  "Switch", "@base-ui/react Switch",
  [["root", "label"], ["track", "button"], ["thumb", "span"], ["label", "span"]],
  { pattern: "switch", url: "https://www.w3.org/WAI/ARIA/apg/patterns/switch/" },
  [
    { name: "track", kind: "fill", part: "track", required: true },
    { name: "thumb", kind: "fill", part: "thumb", required: true },
    { name: "thumbShadow", kind: "shadow", part: "thumb" },
    { name: "label", kind: "text", part: "label", required: true },
    { name: "outline", kind: "line", part: "track" },
    { name: "focusRing", kind: "line", part: "track", required: true },
  ],
  [text("label", "label", 60, true, "Notification toggle label on the settings screen.")],
  {},
  ["rest", "checked", "focus-visible", "disabled"],
  [
    b("track", "background-color", ["semantic.bg.subtle"], "Off track is the subtle background."),
    b("track", "background-color", ["semantic.accent.primary"], "On track takes the accent fill.", { state: "checked" }),
    b("track", "border-radius", ["ref.radius.pill"], "The track is a pill."),
    b("thumb", "background-color", ["semantic.bg.canvas"], "The thumb is the page color."),
    b("thumb", "border-radius", ["ref.radius.pill"], "The thumb is a pill."),
    b("thumbShadow", "box-shadow", ["ref.shadow.sm"], "The thumb lifts with the small shadow."),
    b("label", "color", ["semantic.fg.primary"], "Label is body text color."),
    b("label", "font-size", ["ref.font.size.sm"], "Label is the small body size."),
    b("outline", "border-color", ["semantic.border.strong"], "Track border is the strong border role."),
    b("outline", "border-width", ["ref.border.width.thin"], "Measured border width."),
    b("focusRing", "outline-color", ["semantic.focus.ring"], "Focus ring uses the focus role.", { state: "focus-visible" }),
    b("focusRing", "outline-width", ["ref.border.width.thick"], "A 2px ring.", { state: "focus-visible" }),
  ],
  [
    { variant: {}, state: "rest", slots: { label: "Product updates" } },
    { variant: {}, state: "checked", slots: { label: "Product updates" } },
    { variant: {}, state: "focus-visible", slots: { label: "Product updates" } },
    { variant: {}, state: "disabled", slots: { label: "Two-factor auth" } },
    { variant: {}, state: "checked", slots: { label: "Weekly summary" } },
    { variant: {}, state: "rest", slots: { label: "Weekly summary" } },
  ],
);

// ---- Tabs ------------------------------------------------------------------
const Tabs = leaf(
  "Tabs", "@base-ui/react Tabs",
  [["root", "div"], ["list", "div"], ["tab", "button"], ["indicator", "span"]],
  { pattern: "tabs", url: "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/" },
  [
    { name: "list", kind: "line", part: "list" },
    { name: "tab", kind: "text", part: "tab", required: true },
    { name: "indicator", kind: "fill", part: "indicator" },
    { name: "focusRing", kind: "line", part: "tab", required: true },
  ],
  [{ name: "tab", part: "tab", takes: "text", required: true, slots_by: "product", limit: { maxLength: 24 }, count: { min: 2, max: 5 }, rests_on: "Orders has three tabs (All, Open, Refunded); 24 leaves room for German.", truncate: false }],
  {},
  ["rest", "selected", "focus-visible"],
  [
    b("list", "border-color", ["semantic.border.default"], "The tab list has a default border rule."),
    b("list", "border-width", ["ref.border.width.thin"], "Measured border width."),
    b("tab", "color", ["semantic.fg.muted"], "Unselected tabs are muted."),
    b("tab", "font-size", ["ref.font.size.sm"], "Tabs are the small body size."),
    b("tab", "font-weight", ["ref.font.weight.medium"], "Tabs are medium weight."),
    b("tab", "color", ["semantic.fg.primary"], "Selected tab is body text color.", { state: "selected" }),
    b("indicator", "background-color", ["semantic.accent.primary"], "The indicator is the accent color."),
    b("indicator", "height", ["ref.border.width.thick"], "The indicator is 2px tall."),
    b("focusRing", "outline-color", ["semantic.focus.ring"], "Focus ring uses the focus role.", { state: "focus-visible" }),
    b("focusRing", "outline-width", ["ref.border.width.thick"], "A 2px ring.", { state: "focus-visible" }),
  ],
  [
    { variant: {}, state: "rest", slots: { tab: "All" } },
    { variant: {}, state: "selected", slots: { tab: "Open" } },
    { variant: {}, state: "focus-visible", slots: { tab: "Refunded" } },
    { variant: {}, state: "rest", slots: { tab: "Open" } },
    { variant: {}, state: "selected", slots: { tab: "All" } },
    { variant: {}, state: "rest", slots: { tab: "Refunded" } },
  ],
);

// ---- Badge -----------------------------------------------------------------
const Badge = leaf(
  "Badge", "native span",
  [["root", "span"]],
  { pattern: null, note: "Non-interactive status label." },
  [
    { name: "container", kind: "fill", part: "root", required: true },
    { name: "label", kind: "text", part: "root", required: true },
    { name: "outline", kind: "line", part: "root" },
  ],
  [text("label", "root", 24, true, "Status words: Paid, Refunded, Open, Failed.")],
  { tone: { values: ["neutral", "success", "warning", "danger", "info"], default: "neutral" } },
  ["rest"],
  [
    b("container", "background-color", ["semantic.bg.subtle"], "Neutral badge background.", { tone: "neutral" }),
    b("container", "background-color", ["semantic.status.success.bg"], "Success badge background.", { tone: "success" }),
    b("container", "background-color", ["semantic.status.warning.bg"], "Warning badge background.", { tone: "warning" }),
    b("container", "background-color", ["component.badge.fill.danger"], "Measured: the reference's danger badge fill, used as measured on pass 1 (plan 3.2).", { tone: "danger" }),
    b("container", "background-color", ["semantic.status.info.bg"], "Info badge background.", { tone: "info" }),
    b("container", "padding-inline", ["component.badge.padding-inline"], "Measured badge padding."),
    b("container", "border-radius", ["component.badge.radius"], "Measured badge radius."),
    b("label", "color", ["semantic.fg.primary"], "Neutral badge text.", { tone: "neutral" }),
    b("label", "color", ["semantic.status.success.fg"], "Success badge text.", { tone: "success" }),
    b("label", "color", ["semantic.status.warning.fg"], "Warning badge text.", { tone: "warning" }),
    b("label", "color", ["semantic.status.danger.fg"], "Danger badge text.", { tone: "danger" }),
    b("label", "color", ["semantic.status.info.fg"], "Info badge text.", { tone: "info" }),
    b("label", "font-size", ["ref.font.size.xs"], "Badges use the smallest size."),
    b("label", "font-weight", ["ref.font.weight.medium"], "Badges are medium weight."),
    b("outline", "border-color", ["semantic.border.default"], "Neutral badge border."),
    b("outline", "border-width", ["ref.border.width.thin"], "Measured border width."),
  ],
  [
    { variant: { tone: "neutral" }, state: "rest", slots: { label: "Draft" } },
    { variant: { tone: "success" }, state: "rest", slots: { label: "Paid" } },
    { variant: { tone: "warning" }, state: "rest", slots: { label: "Pending" } },
    { variant: { tone: "danger" }, state: "rest", slots: { label: "Failed" } },
    { variant: { tone: "info" }, state: "rest", slots: { label: "Refunded" } },
    { variant: { tone: "success" }, state: "rest", slots: { label: "Shipped" } },
  ],
);

// ---- Card ------------------------------------------------------------------
const Card = leaf(
  "Card", "native section",
  [["root", "section"], ["title", "h2"], ["body", "div"], ["footer", "div"]],
  { pattern: null, note: "A grouped surface; not an interactive control." },
  [
    { name: "surface", kind: "fill", part: "root", required: true },
    { name: "title", kind: "text", part: "title", required: true },
    { name: "body", kind: "text", part: "body" },
    { name: "outline", kind: "line", part: "root" },
    { name: "footer", kind: "line", part: "footer" },
  ],
  [text("title", "title", 60, true, "Section titles on the settings screen."), text("body", "body", 200, false, "Body copy within a card.")],
  { footer: { values: ["default", "with-footer"], default: "default" } },
  ["rest"],
  [
    b("surface", "background-color", ["semantic.bg.surface"], "Cards are a raised surface."),
    b("surface", "border-radius", ["ref.radius.lg"], "Cards use the large radius."),
    b("surface", "padding-inline", ["component.card.padding"], "Card padding from the scale."),
    b("title", "color", ["semantic.fg.primary"], "Card title is body text color."),
    b("title", "font-size", ["ref.font.size.lg"], "Card titles are the large size."),
    b("title", "font-weight", ["ref.font.weight.semibold"], "Card titles are semibold."),
    b("body", "color", ["semantic.fg.primary"], "Card body is body text color."),
    b("body", "font-size", ["ref.font.size.sm"], "Card body is the small size."),
    b("outline", "border-color", ["semantic.border.default"], "Cards have a default border."),
    b("outline", "border-width", ["ref.border.width.thin"], "Measured border width."),
    b("footer", "border-color", ["semantic.border.default"], "The footer rule is the default border."),
    b("footer", "border-width", ["ref.border.width.thin"], "Measured border width."),
  ],
  [
    { variant: { footer: "default" }, state: "rest", slots: { title: "Profile", body: "Your name and email." } },
    { variant: { footer: "with-footer" }, state: "rest", slots: { title: "Billing", body: "VAT number and address." } },
    { variant: { footer: "default" }, state: "rest", slots: { title: "Notifications", body: "Choose what we send." } },
    { variant: { footer: "with-footer" }, state: "rest", slots: { title: "Security", body: "Password and two-factor." } },
    { variant: { footer: "default" }, state: "rest", slots: { title: "Team", body: "People with access." } },
    { variant: { footer: "with-footer" }, state: "rest", slots: { title: "Danger zone", body: "Delete this account." } },
  ],
);

// ---- Table (composite) -----------------------------------------------------
const Table = composite(
  "Table", ["Checkbox", "Badge"],
  [["scroller", "div"], ["table", "table"], ["caption", "caption"], ["th", "th"], ["row", "tr"], ["cell", "td"]],
  [
    { name: "scroller", kind: "fill", part: "scroller", required: true },
    { name: "head", kind: "text", part: "th" },
    { name: "cell", kind: "text", part: "cell", required: true },
    { name: "row", kind: "fill", part: "row" },
    { name: "border", kind: "line", part: "row" },
    { name: "caption", kind: "text", part: "caption" },
  ],
  [text("caption", "caption", 60, true, "Table caption on the Orders screen."), { name: "row", part: "row", takes: "text", required: false, slots_by: "product", limit: { maxLength: 40 }, count: { min: 1, max: 8 }, rests_on: "Orders page size is 8 rows.", truncate: false }],
  { selectable: { values: ["default", "selectable"], default: "selectable" } },
  ["rest", "hover", "selected"],
  [
    b("scroller", "background-color", ["semantic.bg.canvas"], "The table sits on the page color."),
    b("head", "color", ["semantic.fg.muted"], "Column headers are muted."),
    b("head", "font-size", ["ref.font.size.sm"], "Headers are the small size."),
    b("cell", "color", ["semantic.fg.primary"], "Cells are body text color."),
    b("cell", "font-size", ["ref.font.size.sm"], "Cells are the small size."),
    b("row", "height", ["component.table.row-height"], "Row height from the scale."),
    b("row", "background-color", ["semantic.bg.subtle"], "Hovered rows use the subtle background.", { state: "hover" }),
    b("row", "background-color", ["semantic.accent.subtle"], "Selected rows use the accent-subtle background.", { state: "selected" }),
    b("border", "border-color", ["semantic.border.default"], "Row rules are the default border."),
    b("border", "border-width", ["ref.border.width.thin"], "Measured border width."),
    b("caption", "color", ["semantic.fg.muted"], "The caption is muted."),
    b("caption", "font-size", ["ref.font.size.xs"], "The caption is the smallest size."),
  ],
  [
    { variant: { selectable: "selectable" }, state: "rest", slots: { caption: "Orders", row: "Ada Lovelace" } },
    { variant: { selectable: "selectable" }, state: "hover", slots: { caption: "Orders", row: "Grace Hopper" } },
    { variant: { selectable: "selectable" }, state: "selected", slots: { caption: "Orders", row: "Alan Turing" } },
    { variant: { selectable: "default" }, state: "rest", slots: { caption: "Invoices", row: "Katherine Johnson" } },
    { variant: { selectable: "selectable" }, state: "rest", slots: { caption: "Refunds", row: "Margaret Hamilton" } },
    { variant: { selectable: "default" }, state: "rest", slots: { caption: "Exports", row: "Barbara Liskov" } },
  ],
);

// ---- EmptyState (composite) ------------------------------------------------
const EmptyState = composite(
  "EmptyState", ["Button"],
  [["root", "div"], ["title", "h3"], ["body", "p"]],
  [
    { name: "surface", kind: "fill", part: "root", required: true },
    { name: "title", kind: "text", part: "title", required: true },
    { name: "body", kind: "text", part: "body", required: true },
  ],
  [text("title", "title", 60, true, "Empty-state heading on the Orders screen."), text("body", "body", 160, true, "One line of guidance under the heading."), text("actionLabel", "body", 24, true, "The empty-state action is a Button label.")],
  {},
  ["rest"],
  [
    b("surface", "background-color", ["semantic.bg.canvas"], "The empty state sits on the page color."),
    b("surface", "padding-inline", ["component.card.padding"], "Padding from the scale."),
    b("title", "color", ["semantic.fg.primary"], "The title is body text color."),
    b("title", "font-size", ["ref.font.size.lg"], "The title is the large size."),
    b("title", "font-weight", ["ref.font.weight.semibold"], "The title is semibold."),
    b("body", "color", ["semantic.fg.muted"], "The body is muted."),
    b("body", "font-size", ["ref.font.size.sm"], "The body is the small size."),
  ],
  [
    { variant: {}, state: "rest", slots: { title: "No orders yet", body: "When you make a sale, it shows here.", actionLabel: "Create order" } },
    { variant: {}, state: "rest", slots: { title: "No refunds", body: "Refunds you issue will appear here.", actionLabel: "Back to orders" } },
    { variant: {}, state: "rest", slots: { title: "No exports", body: "Run an export to see it here.", actionLabel: "New export" } },
    { variant: {}, state: "rest", slots: { title: "No invoices", body: "Invoices are created automatically.", actionLabel: "Settings" } },
    { variant: {}, state: "rest", slots: { title: "No team members", body: "Invite someone to collaborate.", actionLabel: "Invite" } },
    { variant: {}, state: "rest", slots: { title: "No results", body: "Try a different search.", actionLabel: "Clear search" } },
  ],
);

export const MANIFESTS: Record<string, M> = { Button, TextField, Select, Checkbox, Switch, Tabs, Badge, Card, Table, EmptyState };
export const COMPONENT_NAMES = Object.keys(MANIFESTS);
