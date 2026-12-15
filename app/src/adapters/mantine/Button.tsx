// Adapter: an outside component library on Dextractor's grid.
// Mantine's Button (MIT) mounted in place of our Button row. Mantine keeps its
// own classes and behaviour. look.module.css holds the token bridge as
// --adapter-* variables (each a single var() reference to one of our tokens);
// this component maps Mantine's variables onto them inline and hands Mantine's
// root and label the look file's local classes through classNames.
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

// Mantine variables point at the look file's --adapter-* bridge.
const bridge = {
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
  "--mantine-font-family": "var(--adapter-font)",
  "--mantine-font-size-sm": "var(--adapter-font-sm)",
  "--mantine-font-size-md": "var(--adapter-font-md)",
  "--mantine-radius-default": "var(--adapter-radius)",
  "--mantine-radius-sm": "var(--adapter-radius-sm)",
} as CSSProperties;

export function Button({ tone = "primary", size = "md", icon, loading, label, forceState, disabled, style, ...rest }: ButtonProps) {
  const variant = tone === "secondary" ? "default" : tone === "ghost" ? "subtle" : "filled";
  const color = tone === "danger" ? "red" : undefined;
  return (
    <MantineProvider>
      <MantineButton
        className={styles.root}
        classNames={{ root: styles.root, label: styles.label }}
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
