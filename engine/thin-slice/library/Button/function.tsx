// Button function (piece 3 thin slice). The function is fixed: the healer may
// not touch it. In piece 3 the showcase renders the same markup as static
// HTML; piece 5 compiles this file with Vite.
import type { ButtonHTMLAttributes, ReactNode } from "react";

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
      className={`root ${tone} ${size}`}
      data-force-state={forceState}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      <span className="stateLayer" aria-hidden="true" />
      {icon ? <span className="icon" aria-hidden="true">{icon}</span> : null}
      <span className="label" data-slot="label">{label}</span>
    </button>
  );
}
