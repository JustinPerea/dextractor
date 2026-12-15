// Shared by every Mantine row the adapter mounts. Each row's function.tsx
// imports this module as "../shared"; `npm run adapter -- mount mantine`
// rewrites that import to this file's path when it copies the row into the
// generated library, so the source and the mounted copy use the same module.
//
// What it holds:
// - MantineShell: one MantineProvider per mounted component. Not Mantine's global
//   stylesheet: Mantine's styles.css sets a body line-height and font size that
//   would move every other row, so only the CSS variables load here and each
//   row imports its own component stylesheet.
// - bridge(): Mantine's theme variables pointed at the look file's --adapter-*
//   names. The look file maps those to the reference's tokens (the one custom
//   property shape AC11 allows), so a heal can retune the bridge.
import type { CSSProperties, ReactNode } from "react";
import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles/default-css-variables.layer.css";
// Every Mantine stylesheet is imported in its .layer.css form, inside
// @layer mantine: unlayered rules beat layered ones whatever their specificity
// or load order, so a single local class in a look file overrides Mantine
// without doubled selectors. global.css holds the focus ring
// (.mantine-focus-auto) and the press nudge; every rule in it targets
// Mantine's own classes or attributes, so it cannot reach our rows.
import "@mantine/core/styles/global.layer.css";
import "./baseline-scoped.css";

/** One provider per mounted component, inside a box-less wrapper that scopes Mantine's baseline. */
export function MantineShell({ children }: { children: ReactNode }) {
  return (
    <div data-adapter="mantine" style={{ display: "contents" }}>
      <MantineProvider>{children}</MantineProvider>
    </div>
  );
}

/**
 * The row marks for an input-based Mantine component (TextInput, Select,
 * Checkbox, Switch): Mantine sends unknown props to the inner <input>, so the
 * marks go through wrapperProps to land on its root, where ours sit.
 */
export function rowMarks(component: string, variant: string, forceState?: string): Record<string, string | undefined> {
  return { "data-component": component, "data-variant": variant, "data-force-state": forceState };
}

const THEME: Record<string, string> = {
  "--mantine-color-body": "var(--adapter-body)",
  "--mantine-color-text": "var(--adapter-text)",
  "--mantine-color-dimmed": "var(--adapter-dimmed)",
  "--mantine-color-default": "var(--adapter-surface)",
  "--mantine-color-default-hover": "var(--adapter-surface-hover)",
  "--mantine-color-default-border": "var(--adapter-border)",
  "--mantine-color-default-color": "var(--adapter-text)",
  "--mantine-primary-color-filled": "var(--adapter-accent)",
  "--mantine-primary-color-filled-hover": "var(--adapter-accent)",
  "--mantine-primary-color-contrast": "var(--adapter-on-accent)",
  "--mantine-primary-color-light": "var(--adapter-surface-hover)",
  "--mantine-primary-color-light-hover": "var(--adapter-surface-hover)",
  "--mantine-primary-color-light-color": "var(--adapter-accent)",
  // Mantine resolves a component's colour by palette name, not through the
  // primary-color variables: the default primary is "blue", so a filled
  // Button reads --mantine-color-blue-filled. Its whole family, and the red
  // family the danger tone uses, point at the reference's accent and danger.
  "--mantine-color-blue-filled": "var(--adapter-accent)",
  "--mantine-color-blue-filled-hover": "var(--adapter-accent)",
  "--mantine-color-blue-light": "var(--adapter-surface-hover)",
  "--mantine-color-blue-light-hover": "var(--adapter-surface-hover)",
  "--mantine-color-blue-light-color": "var(--adapter-accent)",
  "--mantine-color-blue-outline": "var(--adapter-accent)",
  "--mantine-color-blue-outline-hover": "var(--adapter-surface-hover)",
  "--mantine-color-blue-text": "var(--adapter-accent)",
  "--mantine-color-red-filled": "var(--adapter-danger)",
  "--mantine-color-red-filled-hover": "var(--adapter-danger)",
  "--mantine-color-red-light": "var(--adapter-surface-hover)",
  "--mantine-color-red-light-hover": "var(--adapter-surface-hover)",
  "--mantine-color-red-light-color": "var(--adapter-danger)",
  "--mantine-color-red-outline": "var(--adapter-danger)",
  "--mantine-color-red-text": "var(--adapter-danger)",
  "--mantine-color-error": "var(--adapter-danger)",
  // Mantine's disabled look (buttons, inputs) follows the reference's disabled tokens.
  "--mantine-color-disabled": "var(--adapter-disabled-bg)",
  "--mantine-color-disabled-color": "var(--adapter-disabled-fg)",
  "--mantine-color-disabled-border": "var(--adapter-disabled-border)",
  "--mantine-color-placeholder": "var(--adapter-dimmed)",
  // Mantine's light scheme paints cards, inputs, the Select dropdown and the
  // Switch thumb with "white"; mapping it to the surface token lets those
  // surfaces follow the reference, dark column included.
  "--mantine-color-white": "var(--adapter-surface)",
  // ...and its text with "black", which follows the reference's text colour.
  "--mantine-color-black": "var(--adapter-text)",
  "--mantine-font-family": "var(--adapter-font)",
  "--mantine-font-family-headings": "var(--adapter-font)",
  "--mantine-font-size-xs": "var(--adapter-font-sm)",
  "--mantine-font-size-sm": "var(--adapter-font-sm)",
  "--mantine-font-size-md": "var(--adapter-font-md)",
  "--mantine-radius-default": "var(--adapter-radius)",
  "--mantine-radius-sm": "var(--adapter-radius-sm)",
};

/** Mantine's theme variables, plus any component variables a row adds. The scoped baseline is in baseline-scoped.css. */
export function bridge(extra: Record<string, string> = {}, style?: CSSProperties): CSSProperties {
  return { ...THEME, ...extra, ...style } as CSSProperties;
}

/** The data-part / data-slot pair the probes name a part by. */
export function part(name: string, slot?: string): Record<string, string> {
  return slot ? { "data-part": name, "data-slot": slot } : { "data-part": name };
}
