// TextField row from Mantine (MIT): Mantine's TextInput with our TextFieldProps.
import { TextInput } from "@mantine/core";
import "@mantine/core/styles/Input.css";
import { MantineShell, bridge, part } from "../shared";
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
  return (
    <MantineShell>
      <TextInput
        classNames={{ root: styles.root, label: styles.label, input: styles.control, description: styles.help, error: styles.error }}
        attributes={{
          label: part("label", "label"),
          input: part("control", "value"),
          description: part("help", "help"),
          error: part("error", "error"),
        }}
        style={bridge()}
        data-component="TextField"
        data-variant={error ? "error" : help ? "help" : "default"}
        data-force-state={forceState ?? (error ? "invalid" : undefined)}
        label={label}
        placeholder={placeholder}
        defaultValue={value}
        description={error ? undefined : help}
        error={error}
        disabled={disabled}
        id={id}
      />
    </MantineShell>
  );
}
