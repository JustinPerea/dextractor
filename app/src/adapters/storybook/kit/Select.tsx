// storybook-kit Select: a label and a native select in plain CSS.
export type KitSelectProps = {
  label: string;
  options: { value: string; label: string }[];
  value?: string;
  disabled?: boolean;
  forceState?: string;
  open?: boolean;
  id?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function Select({ label, options, value, disabled, forceState, open, id, className, classNames, ...rest }: KitSelectProps) {
  return (
    <div className={["kit-select", className].filter(Boolean).join(" ")} data-force-state={forceState} data-open={open ? "" : undefined} {...rest}>
      <span className={["kit-select__label", classNames?.label].filter(Boolean).join(" ")} id={id}>{label}</span>
      <select
        className={["kit-select__control", classNames?.control].filter(Boolean).join(" ")}
        defaultValue={value ?? options[0]?.value}
        disabled={disabled || forceState === "disabled"}
        aria-labelledby={id}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
