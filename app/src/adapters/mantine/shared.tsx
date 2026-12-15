// Shared by every Mantine row the adapter mounts. Each row's function.tsx
// imports this module as "../shared"; `npm run adapter -- mount mantine`
// rewrites that import to this file's path when it copies the row into the
// generated library, so the source and the mounted copy use the same module.
//
// What it holds:
// - MantineShell: one MantineProvider per mounted component. No global
//   stylesheet: Mantine's styles.css sets a body line-height and font size that
//   would move every other row, so only the CSS variables load here and each
//   row imports its own component stylesheet.
// - bridge(): Mantine's theme variables pointed at the look file's --adapter-*
//   names. The look file maps those to the reference's tokens (the one custom
//   property shape AC11 allows), so a heal can retune the bridge.
import type { CSSProperties, ReactNode } from "react";
import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles/default-css-variables.css";

export function MantineShell({ children }: { children: ReactNode }) {
  return <MantineProvider>{children}</MantineProvider>;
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
  "--mantine-color-error": "var(--adapter-danger)",
  "--mantine-color-placeholder": "var(--adapter-dimmed)",
  "--mantine-font-family": "var(--adapter-font)",
  "--mantine-font-size-xs": "var(--adapter-font-sm)",
  "--mantine-font-size-sm": "var(--adapter-font-sm)",
  "--mantine-font-size-md": "var(--adapter-font-md)",
  "--mantine-radius-default": "var(--adapter-radius)",
  "--mantine-radius-sm": "var(--adapter-radius-sm)",
};

/** Mantine's theme variables, plus any component variables a row adds. */
export function bridge(extra: Record<string, string> = {}, style?: CSSProperties): CSSProperties {
  return { ...THEME, ...extra, ...style } as CSSProperties;
}

/** The data-part / data-slot pair the probes name a part by. */
export function part(name: string, slot?: string): Record<string, string> {
  return slot ? { "data-part": name, "data-slot": slot } : { "data-part": name };
}
