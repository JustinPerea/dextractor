// storybook-kit Switch: a button with role="switch" and a thumb span.
export type KitSwitchProps = {
  label: string;
  checked?: boolean;
  disabled?: boolean;
  forceState?: string;
  id?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function Switch({ label, checked, disabled, forceState, id, className, classNames, ...rest }: KitSwitchProps) {
  return (
    <label className={["kit-switch", className].filter(Boolean).join(" ")} data-force-state={forceState} {...rest}>
      <button
        type="button"
        role="switch"
        id={id}
        className={["kit-switch__track", classNames?.track].filter(Boolean).join(" ")}
        aria-checked={checked ? "true" : "false"}
        data-checked={checked ? "" : undefined}
        disabled={disabled || forceState === "disabled"}
        aria-label={label}
      >
        <span className={["kit-switch__thumb", classNames?.thumb].filter(Boolean).join(" ")} />
      </button>
      <span className={["kit-switch__label", classNames?.label].filter(Boolean).join(" ")}>{label}</span>
    </label>
  );
}
