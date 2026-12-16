// Button row from Mantine (MIT): Mantine's Button with our ButtonProps.
// Mantine keeps its own markup, classes and behaviour; the look file's local
// classes and the probes' part names reach its inner elements through
// classNames and attributes.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Button as MantineButton } from "@mantine/core";
// Mantine builds this on UnstyledButton, whose stylesheet is a dependency.
import "@mantine/core/styles/UnstyledButton.layer.css";
// Loader.css: the spinner Mantine draws in a loading Button.
import "@mantine/core/styles/Loader.layer.css";
import "@mantine/core/styles/Button.layer.css";
import { MantineShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
  label: string;
  forceState?: string;
};

export function Button({ tone = "primary", size = "md", icon, loading, label, forceState, disabled, style, ...rest }: ButtonProps) {
  const variant = tone === "secondary" ? "default" : tone === "ghost" ? "subtle" : "filled";
  return (
    <MantineShell>
      <MantineButton
        classNames={{ root: styles.root, label: styles.label, inner: styles.inner }}
        attributes={{ label: part("label", "label") }}
        // A filled Button's label: Mantine's white, or the reference's own on-accent colour.
        style={bridge(variant === "filled" ? { "--button-color": "var(--adapter-on-accent)" } : {}, style)}
        data-component="Button"
        data-variant={`${tone}-${size}`}
        data-force-state={forceState}
        variant={variant}
        color={tone === "danger" ? "red" : undefined}
        size={size === "sm" ? "xs" : "sm"}
        // The grid forces a state with forceState; where Mantine has a real
        // prop for it, the adapter sets that prop so Mantine draws its own state.
        disabled={disabled || loading || forceState === "disabled" || forceState === "loading"}
        loading={loading || forceState === "loading"}
        leftSection={icon}
        {...rest}
      >
        {label}
      </MantineButton>
    </MantineShell>
  );
}
