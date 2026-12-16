// storybook-kit Button: plain CSS, literal values. The look file's classes
// arrive through className (root) and classNames (parts).
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type KitButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
  tone?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
  label: string;
  forceState?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
};

export function Button({ tone = "primary", size = "md", icon, loading = false, label, forceState, disabled, className, classNames, ...rest }: KitButtonProps) {
  const cls = ["kit-btn", `kit-btn--${tone}`, `kit-btn--${size}`, className].filter(Boolean).join(" ");
  return (
    <button type="button" className={cls} data-tone={tone} data-size={size} data-force-state={forceState} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className={["kit-btn__spinner", classNames?.spinner].filter(Boolean).join(" ")} aria-hidden="true" /> : null}
      {icon ? <span className={["kit-btn__icon", classNames?.icon].filter(Boolean).join(" ")} aria-hidden="true">{icon}</span> : null}
      <span className={["kit-btn__label", classNames?.label].filter(Boolean).join(" ")}>{label}</span>
    </button>
  );
}
