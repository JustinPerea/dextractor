// TextField row from Radix Themes (MIT): Radix's TextField.Root with our
// TextFieldProps. Radix renders the root div with the input inside; its props
// (id, placeholder, disabled, data-part) go to the input.
import { Text, TextField as RadixTextField } from "@radix-ui/themes";
import { RadixShell, bridge, part } from "../shared";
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
    <RadixShell>
      <div
        className={styles.root}
        style={bridge()}
        data-component="TextField"
        data-variant={error ? "error" : help ? "help" : "default"}
        data-force-state={forceState ?? (error ? "invalid" : undefined)}
      >
        <Text as="label" className={styles.label} htmlFor={id} {...part("label", "label")}>{label}</Text>
        <RadixTextField.Root
          id={id}
          className={styles.control}
          placeholder={placeholder}
          defaultValue={value}
          disabled={isDisabled}
          aria-label={label}
          {...part("control", "value")}
        />
        {error ? (
          <Text className={styles.error} {...part("error", "error")}>{error}</Text>
        ) : help ? (
          <Text className={styles.help} {...part("help", "help")}>{help}</Text>
        ) : null}
      </div>
    </RadixShell>
  );
}
