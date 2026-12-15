// TextField function (fixed): Base UI Field + Input.
import { Field } from "@base-ui/react/field";
import { Input } from "@base-ui/react/input";
import styles from "./look.module.css";

export type TextFieldProps = {
  label: string;
  value?: string;
  placeholder?: string;
  help?: string;
  error?: string;
  disabled?: boolean;
  forceState?: string;
  id?: string;
};

export function TextField({ label, value, placeholder, help, error, disabled, forceState, id }: TextFieldProps) {
  const state = forceState ?? (error ? "invalid" : undefined);
  return (
    <Field.Root
      className={styles.root}
      data-component="TextField"
      data-variant={error ? "error" : help ? "help" : "default"}
      data-force-state={state}
      data-invalid={error ? "" : undefined}
      disabled={disabled}
      id={id}
    >
      <Field.Label className={styles.label} data-part="label" data-slot="label">{label}</Field.Label>
      <Input className={styles.control} data-part="control" data-slot="value" placeholder={placeholder} defaultValue={value} disabled={disabled} aria-label={label} />
      {error ? (
        <Field.Error className={styles.error} data-part="error" data-slot="error">{error}</Field.Error>
      ) : help ? (
        <Field.Description className={styles.help} data-part="help" data-slot="help">{help}</Field.Description>
      ) : null}
    </Field.Root>
  );
}
