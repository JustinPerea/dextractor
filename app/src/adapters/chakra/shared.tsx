// Shared by every Chakra UI row the adapter mounts. Each row's function.tsx
// imports this module as "../shared"; `npm run adapter -- mount chakra`
// rewrites that import to this file's path when it copies the row into the
// generated library, so the source and the mounted copy use the same module.
//
// Chakra UI v3 (MIT) styles through Emotion at runtime. Its styles are wrapped
// in cascade layers (@layer reset, base, tokens, recipes) by default, so an
// unlayered rule in a look file beats them whatever the specificity or the
// insertion order: a single local class overrides Chakra's generated classes.
// Its preflight is scoped to the adapter's wrapper, and its CSS variables are
// emitted on each mounted root (where the look file's --adapter-* bridge is
// defined), so nothing reaches our other rows.
import type { CSSProperties, ReactNode } from "react";
import { ChakraProvider, createSystem, defaultConfig } from "@chakra-ui/react";

const adapterPalette = {
  50: { value: "var(--adapter-surface)" },
  100: { value: "var(--adapter-surface)" },
  200: { value: "var(--adapter-surface-hover)" },
  300: { value: "var(--adapter-surface-hover)" },
  400: { value: "var(--adapter-border-strong)" },
  500: { value: "var(--adapter-accent)" },
  600: { value: "var(--adapter-accent)" },
  700: { value: "var(--adapter-accent)" },
  800: { value: "var(--adapter-accent)" },
  900: { value: "var(--adapter-accent)" },
  950: { value: "var(--adapter-accent)" },
  contrast: { value: "var(--adapter-on-accent)" },
  fg: { value: "var(--adapter-accent)" },
  subtle: { value: "var(--adapter-surface-hover)" },
  muted: { value: "var(--adapter-surface-hover)" },
  emphasized: { value: "var(--adapter-border)" },
  solid: { value: "var(--adapter-accent)" },
  focusRing: { value: "var(--adapter-focus)" },
  border: { value: "var(--adapter-border)" },
};

const dangerPalette = { ...adapterPalette, 500: { value: "var(--adapter-danger)" }, 600: { value: "var(--adapter-danger)" }, 700: { value: "var(--adapter-danger)" }, 800: { value: "var(--adapter-danger)" }, 900: { value: "var(--adapter-danger)" }, solid: { value: "var(--adapter-danger)" } };

const system = createSystem(defaultConfig, {
  preflight: { scope: '[data-adapter="chakra"]' },
  cssVarsRoot: '[data-adapter="chakra"] > *',
  theme: {
    tokens: {
      colors: { adapter: adapterPalette, danger: dangerPalette },
      fonts: {
        heading: { value: "var(--adapter-font)" },
        body: { value: "var(--adapter-font)" },
        mono: { value: "var(--adapter-font)" },
      },
      fontSizes: {
        xs: { value: "var(--adapter-font-xs)" },
        sm: { value: "var(--adapter-font-sm)" },
        md: { value: "var(--adapter-font-md)" },
        lg: { value: "var(--ref-font-size-lg)" },
        xl: { value: "var(--ref-font-size-xl)" },
        "2xl": { value: "var(--ref-font-size-2xl)" },
      },
      radii: {
        xs: { value: "var(--adapter-radius-sm)" },
        sm: { value: "var(--adapter-radius-sm)" },
        md: { value: "var(--adapter-radius)" },
        lg: { value: "var(--adapter-radius)" },
        xl: { value: "var(--adapter-radius-lg)" },
      },
    },
    semanticTokens: {
      colors: {
        bg: { value: "var(--adapter-body)" },
        "bg.subtle": { value: "var(--adapter-surface)" },
        "bg.muted": { value: "var(--adapter-surface-hover)" },
        "bg.emphasized": { value: "var(--adapter-surface-hover)" },
        "bg.panel": { value: "var(--adapter-surface)" },
        fg: { value: "var(--adapter-text)" },
        "fg.muted": { value: "var(--adapter-dimmed)" },
        "fg.subtle": { value: "var(--adapter-dimmed)" },
        border: { value: "var(--adapter-border)" },
        "border.muted": { value: "var(--adapter-border)" },
        "border.subtle": { value: "var(--adapter-border)" },
        "border.emphasized": { value: "var(--adapter-border-strong)" },
      },
    },
  },
});

export function ChakraShell({ children }: { children: ReactNode }) {
  return (
    <ChakraProvider value={system}>
      <div data-adapter="chakra" style={{ display: "contents" }}>{children}</div>
    </ChakraProvider>
  );
}

/** The data-part / data-slot pair the probes name a part by. */
export function part(name: string, slot?: string): Record<string, string> {
  return slot ? { "data-part": name, "data-slot": slot } : { "data-part": name };
}

export type BridgeStyle = CSSProperties;
