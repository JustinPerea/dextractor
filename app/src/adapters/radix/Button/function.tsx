// Button row from Radix Themes (MIT): Radix's Button with our ButtonProps.
// Radix keeps its own markup, classes and behaviour; the look file's local
// classes and the probes' part names reach its elements through className and
// the props Radix passes to its root.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Button as RadixButton } from "@radix-ui/themes";
import { RadixShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
  label: string;
  forceState?: string;
};

export function Button({ tone = "primary", size = "md", icon, loading, label, forceState, disabled, className, color: _color, style, ...rest }: ButtonProps) {
  const variant = tone === "secondary" ? "outline" : tone === "ghost" ? "ghost" : "solid";
  const danger = tone === "danger";
  return (
    <RadixShell>
      <RadixButton
        className={`${styles.root} ${styles[tone] ?? ""}`}
        // The danger tone fills with the reference's danger colour and the
        // on-accent label, not Radix's accent.
        style={bridge(
          danger
            ? {
                "--accent-9": "var(--adapter-danger)",
                "--accent-10": "var(--adapter-danger)",
                "--accent-11": "var(--adapter-danger)",
                "--accent-12": "var(--adapter-danger)",
                "--accent-a11": "var(--adapter-danger)",
                "--accent-contrast": "var(--adapter-on-accent)",
              }
            : {},
          style,
        )}
        data-component="Button"
        data-variant={`${tone}-${size}`}
        data-force-state={forceState}
        variant={variant}
        size={size === "sm" ? "1" : "2"}
        loading={loading || forceState === "loading"}
        disabled={disabled || loading || forceState === "disabled" || forceState === "loading"}
        {...rest}
      >
        {icon ? <span className={styles.icon} data-part="icon" aria-hidden="true">{icon}</span> : null}
        <span className={styles.label} {...part("label", "label")}>{label}</span>
      </RadixButton>
    </RadixShell>
  );
}
