// Adapter: an outside component library on Dextractor's grid.
// Mantine's Button (MIT) mounted in place of our Button row. Mantine keeps its
// own classes and behaviour; the reference site's tokens are mapped onto
// Mantine's CSS variables inline on the element, and look.module.css carries
// the overrides a heal is allowed to patch (regular declarations under .root).
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { Button as MantineButton, MantineProvider } from "@mantine/core";
// Only Button.css and the variables: Mantine's global styles.css would set a
// body line-height and font size that push every other grid component off its
// token scale.
import "@mantine/core/styles/default-css-variables.css";
import "@mantine/core/styles/Button.css";
import styles from "./look.module.css";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
  label: string;
  forceState?: string;
};

const bridge = {
  "--mantine-color-body": "var(--semantic-bg-canvas)",
  "--mantine-color-text": "var(--semantic-fg-primary)",
  "--mantine-color-dimmed": "var(--semantic-fg-muted)",
  "--mantine-color-default": "var(--semantic-bg-surface)",
  "--mantine-color-default-hover": "var(--semantic-bg-subtle)",
  "--mantine-color-default-border": "var(--semantic-border-default)",
  "--mantine-color-default-color": "var(--semantic-fg-primary)",
  "--mantine-primary-color-filled": "var(--semantic-accent-primary)",
  "--mantine-primary-color-filled-hover": "var(--semantic-accent-primary)",
  "--mantine-primary-color-contrast": "var(--semantic-accent-on-primary)",
  "--mantine-color-error": "var(--semantic-status-danger-fg)",
  "--mantine-font-family": "var(--ref-font-family-sans)",
  "--mantine-font-size-sm": "var(--ref-font-size-sm)",
  "--mantine-font-size-md": "var(--ref-font-size-md)",
  "--mantine-radius-default": "var(--ref-radius-md)",
  "--mantine-radius-sm": "var(--ref-radius-sm)",
} as CSSProperties;

export function Button({ tone = "primary", size = "md", icon, loading, label, forceState, disabled, style, ...rest }: ButtonProps) {
  const variant = tone === "secondary" ? "default" : tone === "ghost" ? "subtle" : "filled";
  const color = tone === "danger" ? "red" : undefined;
  return (
    <MantineProvider>
      <MantineButton
        className={styles.root}
        style={{ ...bridge, ...style }}
        data-component="Button"
        data-variant={`${tone}-${size}`}
        data-force-state={forceState}
        variant={variant}
        color={color}
        size={size === "sm" ? "xs" : "sm"}
        disabled={disabled || loading}
        loading={loading}
        leftSection={icon}
        {...rest}
      >
        {label}
      </MantineButton>
    </MantineProvider>
  );
}
