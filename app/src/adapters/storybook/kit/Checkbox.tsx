// storybook-kit Checkbox: a native checkbox with a label and optional description.
export type KitCheckboxProps = {
  label: string;
  checked?: boolean;
  description?: string;
  disabled?: boolean;
  forceState?: string;
  id?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function Checkbox({ label, checked, description, disabled, forceState, id, className, classNames, ...rest }: KitCheckboxProps) {
  return (
    <label className={["kit-check", className].filter(Boolean).join(" ")} data-force-state={forceState} {...rest}>
      <input
        type="checkbox"
        id={id}
        className={["kit-check__box", classNames?.box].filter(Boolean).join(" ")}
        defaultChecked={checked}
        disabled={disabled || forceState === "disabled"}
        aria-label={label}
      />
      <span className="kit-check__text">
        <span className={["kit-check__label", classNames?.label].filter(Boolean).join(" ")}>{label}</span>
        {description ? <span className={["kit-check__desc", classNames?.description].filter(Boolean).join(" ")}>{description}</span> : null}
      </span>
    </label>
  );
}
