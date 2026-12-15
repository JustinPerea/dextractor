// Checkbox row from Mantine (MIT): Mantine's Checkbox with our CheckboxProps.
import { Checkbox as MantineCheckbox } from "@mantine/core";
import "@mantine/core/styles/Checkbox.css";
import "@mantine/core/styles/InlineInput.css";
import { MantineShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type CheckboxProps = {
  label: string;
  checked?: boolean;
  description?: string;
  disabled?: boolean;
  forceState?: string;
  id?: string;
  /** Keep the label as the accessible name but hide it visually (e.g. a row selector). */
  hideLabel?: boolean;
};

export function Checkbox({ label, checked, description, disabled, forceState, id, hideLabel }: CheckboxProps) {
  return (
    <MantineShell>
      <MantineCheckbox
        classNames={{ root: styles.root, input: styles.box, label: styles.label, description: styles.description }}
        attributes={{
          input: part("box", "box"),
          label: part("label", "label"),
          description: part("description", "description"),
        }}
        style={bridge({ "--checkbox-color": "var(--adapter-accent)", "--checkbox-icon-color": "var(--adapter-on-accent)" })}
        data-component="Checkbox"
        data-variant={description ? "with-description" : "default"}
        data-force-state={forceState}
        label={hideLabel ? undefined : label}
        aria-label={label}
        description={hideLabel ? undefined : description}
        defaultChecked={checked}
        disabled={disabled}
        id={id}
      />
    </MantineShell>
  );
}
