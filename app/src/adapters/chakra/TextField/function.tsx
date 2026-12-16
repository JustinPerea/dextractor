// TextField row from Chakra UI (MIT): Chakra's Field + Input with our TextFieldProps.
import { Field, Input } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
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
  const isDisabled = disabled || forceState === "disabled";
  return (
    <ChakraShell>
      <Field.Root
        className={styles.root}
        data-component="TextField"
        data-variant={error ? "error" : help ? "help" : "default"}
        data-force-state={forceState ?? (error ? "invalid" : undefined)}
        invalid={!!error}
        disabled={isDisabled}
      >
        <Field.Label className={styles.label} htmlFor={id} {...part("label", "label")}>{label}</Field.Label>
        <Input className={styles.control} id={id} placeholder={placeholder} defaultValue={value} disabled={isDisabled} aria-label={label} {...part("control", "value")} />
        {error ? (
          <Field.ErrorText className={styles.error} {...part("error", "error")}>{error}</Field.ErrorText>
        ) : help ? (
          <Field.HelperText className={styles.help} {...part("help", "help")}>{help}</Field.HelperText>
        ) : null}
      </Field.Root>
    </ChakraShell>
  );
}
