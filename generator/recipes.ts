// Component look recipes (piece 5). Each recipe emits the look.module.css for
// one component from the token set. The recipes reference only custom
// properties from tokens.css, so T2 (a raw literal that equals a token) stays
// at zero, and they render every variant and state twice: the real pseudo-class
// and a forced data-force-state, so the showcase is static and repeatable.

const BUTTON = `
.root {
  font-weight: var(--ref-font-weight-regular);
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--ref-space-2);
  /* The root names the regular weight from the scale instead of inheriting the
     browser default of 400, which is off the scale on a site whose regular
     weight is measured at 450 (supabase.com). */
  font-weight: var(--ref-font-weight-regular);
  height: var(--component-button-height-md);
  padding-left: var(--component-button-padding-inline-md);
  padding-right: var(--component-button-padding-inline-md);
  padding-block: var(--component-button-padding-block-md);
  border: var(--ref-border-width-thin) solid transparent;
  border-radius: var(--component-button-radius);
  background-color: var(--component-button-fill-primary);
  color: var(--component-button-text-primary);
  font-family: var(--ref-font-family-sans);
  font-size: var(--ref-font-size-sm);
  cursor: pointer;
}
.sm { height: var(--component-button-height-sm); }
.primary { box-shadow: var(--ref-shadow-sm); }
.secondary { background-color: var(--semantic-bg-canvas); border-color: var(--semantic-border-strong); color: var(--semantic-fg-primary); }
.ghost { background-color: var(--semantic-bg-canvas); color: var(--semantic-accent-primary); }
.danger { background-color: var(--semantic-status-danger-fg); color: var(--semantic-accent-on-primary); }
.label {
  font-size: var(--ref-font-size-sm);
  font-weight: var(--ref-font-weight-medium);
  line-height: var(--component-button-line-height);
}
.sm .label { font-size: var(--ref-font-size-xs); }
.icon { display: inline-flex; width: var(--ref-font-size-md); height: var(--ref-font-size-md); }
.stateLayer {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background-color: currentColor;
  opacity: 0;
  pointer-events: none;
}
.root[data-force-state="hover"] .stateLayer, .root:hover .stateLayer { opacity: var(--ref-state-hover-opacity); }
.root[data-force-state="pressed"] .stateLayer, .root:active .stateLayer { opacity: var(--ref-state-pressed-opacity); }
.root[data-force-state="focus-visible"], .root:focus-visible {
  outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring);
  outline-offset: var(--ref-border-width-thick);
}
.root[data-force-state="disabled"], .root:disabled {
  background-color: var(--semantic-disabled-bg);
  color: var(--semantic-disabled-fg);
  box-shadow: none;
  cursor: not-allowed;
}
.root[data-force-state="loading"] { cursor: progress; }
.spinner {
  width: var(--ref-font-size-sm);
  height: var(--ref-font-size-sm);
  border: var(--ref-border-width-thick) solid currentColor;
  border-inline-end-color: transparent;
  border-radius: var(--ref-radius-pill);
  animation: spin var(--ref-motion-duration-normal) linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
`;

const TEXT_FIELD = `
.root { display: flex; flex-direction: column; gap: var(--ref-space-1); font-family: var(--ref-font-family-sans); font-weight: var(--ref-font-weight-regular); }
.label { font-size: var(--ref-font-size-sm); font-weight: var(--ref-font-weight-medium); color: var(--semantic-fg-primary); }
.control {
  /* Form controls do not inherit font-weight from their parent; name the scale. */
  font-weight: var(--ref-font-weight-regular);
  height: var(--component-input-height);
  padding-left: var(--component-input-padding-inline);
  padding-right: var(--component-input-padding-inline);
  padding-block: var(--ref-space-2);
  border: var(--ref-border-width-thin) solid var(--semantic-border-default);
  border-radius: var(--component-input-radius);
  background-color: var(--semantic-bg-canvas);
  color: var(--semantic-fg-primary);
  font-family: var(--ref-font-family-sans);
  font-size: var(--ref-font-size-sm);
  line-height: var(--ref-font-lineHeight-normal);
}
.control::placeholder { color: var(--semantic-fg-muted); }
.root[data-force-state="focus-visible"] .control, .control:focus-visible {
  outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring);
  outline-offset: var(--ref-border-width-thin);
  border-color: var(--semantic-accent-primary);
}
.root[data-force-state="invalid"] .control, .root[data-invalid] .control { border-color: var(--semantic-status-danger-fg); }
.help { font-size: var(--ref-font-size-xs); color: var(--semantic-fg-muted); }
.error { font-size: var(--ref-font-size-xs); color: var(--semantic-status-danger-fg); }
.root[data-force-state="disabled"] .control, .control:disabled { background-color: var(--semantic-disabled-bg); color: var(--semantic-disabled-fg); border-color: var(--semantic-disabled-border); }
`;

const SELECT = `
.root { position: relative; display: flex; flex-direction: column; gap: var(--ref-space-1); font-family: var(--ref-font-family-sans); font-weight: var(--ref-font-weight-regular); }
.root[data-force-state="open"] { min-height: calc(var(--ref-space-10) * 6); align-items: flex-start; }
.label { font-size: var(--ref-font-size-sm); font-weight: var(--ref-font-weight-medium); color: var(--semantic-fg-primary); }
.trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  font-weight: var(--ref-font-weight-regular);
  gap: var(--ref-space-2);
  height: var(--component-input-height);
  padding-left: var(--component-input-padding-inline);
  padding-right: var(--component-input-padding-inline);
  padding-block: 0;
  border: var(--ref-border-width-thin) solid var(--semantic-border-default);
  border-radius: var(--component-input-radius);
  background-color: var(--semantic-bg-canvas);
  color: var(--semantic-fg-primary);
  font-family: var(--ref-font-family-sans);
  font-size: var(--ref-font-size-sm);
  cursor: pointer;
}
.root[data-force-state="focus-visible"] .trigger, .trigger:focus-visible { outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring); outline-offset: var(--ref-border-width-thin); }
.trigger[data-disabled] { background-color: var(--semantic-disabled-bg); color: var(--semantic-disabled-fg); border-color: var(--semantic-disabled-border); }
.value { min-width: 0; }
.icon { color: var(--semantic-fg-muted); font-size: var(--ref-font-size-xs); }
.positioner { z-index: 10; }
.popup {
  min-width: var(--component-input-height);
  padding-block: var(--ref-space-1);
  border: var(--ref-border-width-thin) solid var(--semantic-border-default);
  border-radius: var(--ref-radius-md);
  background-color: var(--semantic-bg-surface);
  box-shadow: var(--ref-shadow-md);
  color: var(--semantic-fg-primary);
  font-family: var(--ref-font-family-sans);
}
.item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ref-space-2);
  padding-inline: var(--component-input-padding-inline);
  padding-block: var(--ref-space-2);
  font-size: var(--ref-font-size-sm);
  cursor: pointer;
}
.item[data-highlighted] { background-color: var(--semantic-accent-subtle); }
.item:focus { outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring); outline-offset: calc(-1 * var(--ref-border-width-thin)); }
.itemText { }
.indicator { color: var(--semantic-accent-primary); }
`;

const CHECKBOX = `
.root { display: inline-flex; align-items: flex-start; gap: var(--ref-space-2); font-family: var(--ref-font-family-sans); cursor: pointer; font-weight: var(--ref-font-weight-regular); }
.box {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--ref-space-4);
  height: var(--ref-space-4);
  border: var(--ref-border-width-thin) solid var(--semantic-border-strong);
  border-radius: var(--ref-radius-sm);
  background-color: var(--semantic-bg-canvas);
  color: var(--semantic-accent-on-primary);
  font-size: var(--ref-font-size-xs);
}
.box[data-checked], .root[data-force-state="checked"] .box { background-color: var(--semantic-accent-primary); border-color: var(--semantic-accent-primary); }
.root[data-force-state="focus-visible"] .box, .box:focus-visible { outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring); outline-offset: var(--ref-border-width-thin); }
.box[data-disabled], .root[data-force-state="disabled"] .box { background-color: var(--semantic-disabled-bg); border-color: var(--semantic-disabled-border); }
.indicator { line-height: var(--ref-font-lineHeight-tight); }
.text { display: flex; flex-direction: column; gap: var(--ref-space-1); }
.visuallyHidden { position: absolute; width: var(--ref-border-width-thin); height: var(--ref-border-width-thin); overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.label { font-size: var(--ref-font-size-sm); color: var(--semantic-fg-primary); }
.description { font-size: var(--ref-font-size-xs); color: var(--semantic-fg-muted); }
.root[data-force-state="disabled"] .label { color: var(--semantic-disabled-fg); }
`;

const SWITCH = `
.root { display: inline-flex; align-items: center; gap: var(--ref-space-2); font-family: var(--ref-font-family-sans); cursor: pointer; font-weight: var(--ref-font-weight-regular); }
.track {
  position: relative;
  flex: none;
  width: var(--ref-space-10);
  height: var(--ref-space-6);
  padding: 0;
  border: var(--ref-border-width-thin) solid var(--semantic-border-strong);
  border-radius: var(--ref-radius-pill);
  background-color: var(--semantic-bg-subtle);
  font-size: var(--ref-font-size-sm);
  cursor: pointer;
  transition: background-color var(--ref-motion-duration-fast) var(--ref-motion-easing-standard);
}
.track[data-checked], .root[data-force-state="checked"] .track { background-color: var(--semantic-accent-primary); border-color: var(--semantic-accent-primary); }
.root[data-force-state="focus-visible"] .track, .track:focus-visible { outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring); outline-offset: var(--ref-border-width-thin); }
.track[data-disabled], .root[data-force-state="disabled"] .track { background-color: var(--semantic-disabled-bg); border-color: var(--semantic-disabled-border); }
.thumb {
  position: absolute;
  top: var(--ref-space-1);
  inset-inline-start: var(--ref-space-1);
  width: var(--ref-space-5);
  height: var(--ref-space-5);
  border-radius: var(--ref-radius-pill);
  background-color: var(--semantic-bg-canvas);
  box-shadow: var(--ref-shadow-sm);
  transition: inset-inline-start var(--ref-motion-duration-fast) var(--ref-motion-easing-standard);
}
.track[data-checked] .thumb, .root[data-force-state="checked"] .thumb { inset-inline-start: calc(100% - var(--ref-space-5) - var(--ref-space-1)); }
.label { font-size: var(--ref-font-size-sm); color: var(--semantic-fg-primary); }
.root[data-force-state="disabled"] .label { color: var(--semantic-disabled-fg); }
`;

const TABS = `
.root { font-family: var(--ref-font-family-sans); font-weight: var(--ref-font-weight-regular); }
.list { position: relative; display: flex; gap: var(--ref-space-1); border-bottom: var(--ref-border-width-thin) solid var(--semantic-border-default); }
.tab {
  padding-inline: var(--ref-space-3);
  padding-block: var(--ref-space-2);
  border: 0;
  background: none;
  color: var(--semantic-fg-muted);
  font-family: var(--ref-font-family-sans);
  font-size: var(--ref-font-size-sm);
  font-weight: var(--ref-font-weight-medium);
  cursor: pointer;
}
.tab[data-selected] { color: var(--semantic-fg-primary); }
.root[data-force-state="focus-visible"] .tab:first-of-type, .tab:focus-visible { outline: var(--ref-border-width-thick) solid var(--semantic-focus-ring); outline-offset: calc(-1 * var(--ref-border-width-thick)); }
.indicator {
  position: absolute;
  bottom: calc(-1 * var(--ref-border-width-thin));
  inset-inline-start: var(--active-tab-left, 0);
  width: var(--active-tab-width, 0);
  height: var(--ref-border-width-thick);
  background-color: var(--semantic-accent-primary);
  transition: left var(--ref-motion-duration-fast) var(--ref-motion-easing-standard), width var(--ref-motion-duration-fast) var(--ref-motion-easing-standard);
}
`;

const BADGE = `
.root {
  font-weight: var(--ref-font-weight-regular);
  display: inline-flex;
  align-items: center;
  gap: var(--ref-space-1);
  padding-inline: var(--component-badge-padding-inline);
  padding-block: var(--ref-space-1);
  border: var(--ref-border-width-thin) solid transparent;
  border-radius: var(--component-badge-radius);
  font-family: var(--ref-font-family-sans);
  font-size: var(--ref-font-size-xs);
  font-weight: var(--ref-font-weight-medium);
  line-height: var(--ref-font-lineHeight-tight);
}
.neutral { background-color: var(--semantic-bg-subtle); color: var(--semantic-fg-primary); border-color: var(--semantic-border-default); }
.success { background-color: var(--semantic-status-success-bg); color: var(--semantic-status-success-fg); border-color: var(--semantic-status-success-border); }
.warning { background-color: var(--semantic-status-warning-bg); color: var(--semantic-status-warning-fg); border-color: var(--semantic-status-warning-border); }
.danger { background-color: var(--component-badge-fill-danger); color: var(--semantic-status-danger-fg); border-color: var(--semantic-status-danger-border); }
.info { background-color: var(--semantic-status-info-bg); color: var(--semantic-status-info-fg); border-color: var(--semantic-status-info-border); }
`;

const CARD = `
.root {
  font-weight: var(--ref-font-weight-regular);
  display: flex;
  flex-direction: column;
  gap: var(--ref-space-3);
  padding: var(--component-card-padding);
  border: var(--ref-border-width-thin) solid var(--semantic-border-default);
  border-radius: var(--ref-radius-lg);
  background-color: var(--semantic-bg-surface);
  color: var(--semantic-fg-primary);
  font-family: var(--ref-font-family-sans);
}
.title { margin: 0; font-size: var(--ref-font-size-lg); font-weight: var(--ref-font-weight-semibold); line-height: var(--ref-font-lineHeight-tight); }
.body { display: flex; flex-direction: column; gap: var(--ref-space-2); font-size: var(--ref-font-size-sm); line-height: var(--ref-font-lineHeight-normal); }
.footer { display: flex; gap: var(--ref-space-2); padding-top: var(--ref-space-3); border-top: var(--ref-border-width-thin) solid var(--semantic-border-default); }
`;

const TABLE = `
.scroller { width: 100%; max-width: 100%; min-width: 0; overflow-x: auto; font-weight: var(--ref-font-weight-regular); font-family: var(--ref-font-family-sans); }
.table { width: 100%; border-collapse: collapse; font-size: var(--ref-font-size-sm); }
.caption { text-align: start; font-size: var(--ref-font-size-xs); color: var(--semantic-fg-muted); padding-bottom: var(--ref-space-2); }
.th { text-align: start; padding-inline: var(--ref-space-3); padding-block: var(--ref-space-2); border-bottom: var(--ref-border-width-thin) solid var(--semantic-border-strong); color: var(--semantic-fg-muted); font-weight: var(--ref-font-weight-semibold); }
.td { padding-inline: var(--ref-space-3); padding-block: var(--ref-space-2); border-bottom: var(--ref-border-width-thin) solid var(--semantic-border-default); color: var(--semantic-fg-primary); height: var(--component-table-row-height); }
.row[data-force-state="hover"], .row:hover { background-color: var(--semantic-bg-subtle); }
.row[data-force-state="selected"], .row[data-selected] { background-color: var(--semantic-accent-subtle); }
.srOnly { position: absolute; width: var(--ref-border-width-thin); height: var(--ref-border-width-thin); overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;

const EMPTY_STATE = `
.root { display: flex; flex-direction: column; align-items: center; gap: var(--ref-space-2); padding: var(--component-card-padding); text-align: center; font-family: var(--ref-font-family-sans); font-weight: var(--ref-font-weight-regular); }
.title { margin: 0; font-size: var(--ref-font-size-lg); font-weight: var(--ref-font-weight-semibold); color: var(--semantic-fg-primary); }
.body { margin: 0; max-width: 100%; font-size: var(--ref-font-size-sm); color: var(--semantic-fg-muted); line-height: var(--ref-font-lineHeight-normal); }
`;

export const RECIPES: Record<string, string> = {
  Button: BUTTON.trim(),
  TextField: TEXT_FIELD.trim(),
  Select: SELECT.trim(),
  Checkbox: CHECKBOX.trim(),
  Switch: SWITCH.trim(),
  Tabs: TABS.trim(),
  Badge: BADGE.trim(),
  Card: CARD.trim(),
  Table: TABLE.trim(),
  EmptyState: EMPTY_STATE.trim(),
};
