// storybook-kit TextField: a label, a native input and optional help or error text.
export type KitTextFieldProps = {
  label: string;
  value?: string;
  placeholder?: string;
  help?: string;
  error?: string;
  disabled?: boolean;
  forceState?: string;
  id?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function TextField({ label, value, placeholder, help, error, disabled, forceState, id, className, classNames, ...rest }: KitTextFieldProps) {
  const cls = ["kit-field", error ? "kit-field--invalid" : "", className].filter(Boolean).join(" ");
  return (
    <div className={cls} data-force-state={forceState} data-invalid={error ? "" : undefined} {...rest}>
      <label className={["kit-field__label", classNames?.label].filter(Boolean).join(" ")} htmlFor={id}>{label}</label>
      <input
        id={id}
        className={["kit-field__input", classNames?.control].filter(Boolean).join(" ")}
        defaultValue={value}
        placeholder={placeholder}
        disabled={disabled || forceState === "disabled"}
        aria-label={label}
      />
      {help ? <p className={["kit-field__help", classNames?.help].filter(Boolean).join(" ")}>{help}</p> : null}
      {error ? <p className={["kit-field__error", classNames?.error].filter(Boolean).join(" ")}>{error}</p> : null}
    </div>
  );
}
