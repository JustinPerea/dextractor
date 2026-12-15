// Button function (fixed for every reference; the healer may not touch it).
import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./look.module.css";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
  label: string;
  forceState?: string;
};

export function Button({ tone = "primary", size = "md", icon, loading, label, forceState, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={`${styles.root} ${styles[tone]} ${styles[size]}`}
      data-component="Button"
      data-variant={`${tone}-${size}`}
      data-force-state={forceState}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      <span className={styles.stateLayer} data-part="stateLayer" aria-hidden="true" />
      {icon ? <span className={styles.icon} data-part="icon" aria-hidden="true">{icon}</span> : null}
      <span className={styles.label} data-part="label" data-slot="label">{label}</span>
      {loading ? <span className={styles.spinner} data-part="spinner" aria-hidden="true" /> : null}
    </button>
  );
}
