// Button row from Chakra UI (MIT): Chakra's Button with our ButtonProps.
// Chakra keeps its own markup, classes and behaviour; the look file's local
// classes and the probes' part names reach its elements through className and
// the props Chakra passes to its root.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Button as ChakraButton } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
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
  return (
    <ChakraShell>
      <ChakraButton
        className={`${styles.root} ${styles[tone] ?? ""}`}
        style={style}
        data-component="Button"
        data-variant={`${tone}-${size}`}
        data-force-state={forceState}
        variant={variant}
        size={size === "sm" ? "sm" : "md"}
        colorPalette={tone === "danger" ? "danger" : "adapter"}
        loading={loading || forceState === "loading"}
        disabled={disabled || loading || forceState === "disabled" || forceState === "loading"}
        {...rest}
      >
        {icon ? <span className={styles.icon} data-part="icon" aria-hidden="true">{icon}</span> : null}
        <span className={styles.label} {...part("label", "label")}>{label}</span>
      </ChakraButton>
    </ChakraShell>
  );
}
