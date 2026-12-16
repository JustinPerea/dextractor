// storybook-kit Badge: a status pill in plain CSS.
export type KitBadgeProps = {
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
  label: string;
  forceState?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function Badge({ tone = "neutral", label, forceState, className, classNames, ...rest }: KitBadgeProps) {
  const cls = ["kit-badge", `kit-badge--${tone}`, className].filter(Boolean).join(" ");
  return (
    <span className={cls} data-tone={tone} data-force-state={forceState} {...rest}>
      {label}
    </span>
  );
}
