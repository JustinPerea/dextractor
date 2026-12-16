// Shared by every Radix Themes row the adapter mounts. Each row's function.tsx
// imports this module as "../shared"; `npm run adapter -- mount radix` rewrites
// that import to this file's path when it copies the row into the generated
// library, so the source and the mounted copy use the same module.
//
// Radix Themes styles with one theme wrapper (.radix-themes) and CSS variables
// (--accent-*, --gray-*, --radius-*, --font-size-*), and every rule is scoped
// to that wrapper or to an .rt-* class: no body or html rule, so the
// stylesheets load as is and reach only the mounted rows. Its variants and
// sizes sit in :where(), so a look file's single local class, unlayered and
// loaded after them, overrides them without doubled selectors.
import type { CSSProperties, ReactNode } from "react";
import { Theme } from "@radix-ui/themes";
import "@radix-ui/themes/tokens.css";
import "@radix-ui/themes/components.css";
import "@radix-ui/themes/layout.css";
import "./baseline-scoped.css";

export function RadixShell({ children }: { children: ReactNode }) {
  return (
    <Theme asChild hasBackground={false}>
      <div data-adapter="radix" style={{ display: "contents" }}>{children}</div>
    </Theme>
  );
}

// Radix's theme variables pointed at the look file's --adapter-* names. The
// look file maps those to the reference's tokens (the one custom property
// shape AC11 allows), so a heal can retune the bridge.
const THEME: Record<string, string> = {
  "--color-background": "var(--adapter-body)",
  "--color-surface": "var(--adapter-surface)",
  "--color-panel-solid": "var(--adapter-surface)",
  "--color-panel-translucent": "var(--adapter-surface)",
  "--default-font-family": "var(--adapter-font)",
  "--heading-font-family": "var(--adapter-font)",
  "--strong-font-family": "var(--adapter-font)",
  "--em-font-family": "var(--adapter-font)",
  "--quote-font-family": "var(--adapter-font)",
  // Accent scale: 9 is the solid fill, contrast its label, a3-a6 and a8 the
  // soft tints and borders, 11-12 text.
  "--accent-1": "var(--adapter-surface)",
  "--accent-2": "var(--adapter-surface)",
  "--accent-3": "var(--adapter-surface-hover)",
  "--accent-4": "var(--adapter-surface-hover)",
  "--accent-5": "var(--adapter-surface-hover)",
  "--accent-6": "var(--adapter-border)",
  "--accent-7": "var(--adapter-border)",
  "--accent-8": "var(--adapter-border-strong)",
  "--accent-9": "var(--adapter-accent)",
  "--accent-10": "var(--adapter-accent)",
  "--accent-11": "var(--adapter-accent)",
  "--accent-12": "var(--adapter-accent)",
  "--accent-a3": "var(--adapter-surface-hover)",
  "--accent-a4": "var(--adapter-surface-hover)",
  "--accent-a5": "var(--adapter-surface-hover)",
  "--accent-a6": "var(--adapter-border)",
  "--accent-a8": "var(--adapter-border-strong)",
  "--accent-a11": "var(--adapter-accent)",
  "--accent-contrast": "var(--adapter-on-accent)",
  "--accent-surface": "var(--adapter-surface-hover)",
  "--accent-indicator": "var(--adapter-accent)",
  "--accent-track": "var(--adapter-surface-hover)",
  // Gray scale: 1-2 backgrounds, 3-5 subtle, 6-8 borders, 9-11 muted, 12 text.
  "--gray-1": "var(--adapter-body)",
  "--gray-2": "var(--adapter-surface)",
  "--gray-3": "var(--adapter-surface-hover)",
  "--gray-4": "var(--adapter-surface-hover)",
  "--gray-5": "var(--adapter-surface-hover)",
  "--gray-6": "var(--adapter-border)",
  "--gray-7": "var(--adapter-border)",
  "--gray-8": "var(--adapter-border-strong)",
  "--gray-9": "var(--adapter-dimmed)",
  "--gray-10": "var(--adapter-dimmed)",
  "--gray-11": "var(--adapter-dimmed)",
  "--gray-12": "var(--adapter-text)",
  "--gray-a2": "var(--adapter-surface-hover)",
  "--gray-a3": "var(--adapter-surface-hover)",
  "--gray-a4": "var(--adapter-surface-hover)",
  "--gray-a5": "var(--adapter-border)",
  "--gray-a6": "var(--adapter-border)",
  "--gray-a7": "var(--adapter-border)",
  "--gray-a8": "var(--adapter-border-strong)",
  "--gray-a9": "var(--adapter-dimmed)",
  "--gray-a10": "var(--adapter-dimmed)",
  "--gray-a11": "var(--adapter-dimmed)",
  "--gray-a12": "var(--adapter-text)",
  // Radius and type scales.
  "--radius-1": "var(--adapter-radius-sm)",
  "--radius-2": "var(--adapter-radius-sm)",
  "--radius-3": "var(--adapter-radius)",
  "--radius-4": "var(--adapter-radius)",
  "--radius-5": "var(--adapter-radius-lg)",
  "--radius-6": "var(--adapter-radius-lg)",
  "--radius-full": "var(--ref-radius-pill)",
  "--font-size-1": "var(--adapter-font-xs)",
  "--font-size-2": "var(--adapter-font-sm)",
  "--font-size-3": "var(--adapter-font-md)",
  "--font-size-4": "var(--ref-font-size-lg)",
  "--font-size-5": "var(--ref-font-size-xl)",
  "--font-size-6": "var(--ref-font-size-2xl)",
};

/** Radix's theme variables, plus any component variables a row adds. */
export function bridge(extra: Record<string, string> = {}, style?: CSSProperties): CSSProperties {
  return { ...THEME, ...extra, ...style } as CSSProperties;
}

/** The data-part / data-slot pair the probes name a part by. */
export function part(name: string, slot?: string): Record<string, string> {
  return slot ? { "data-part": name, "data-slot": slot } : { "data-part": name };
}
