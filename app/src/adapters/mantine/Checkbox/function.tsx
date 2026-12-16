// Checkbox row from Mantine (MIT): Mantine's Checkbox with our CheckboxProps.
import { Checkbox as MantineCheckbox } from "@mantine/core";
import "@mantine/core/styles/Checkbox.layer.css";
import "@mantine/core/styles/InlineInput.layer.css";
import { MantineShell, bridge, part, rowMarks } from "../shared";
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
        classNames={{ root: styles.root, labelWrapper: styles.labelWrapper, input: styles.box, label: styles.label, description: styles.description, icon: styles.icon }}
        attributes={{
          input: part("box", "box"),
          label: part("label", "label"),
          description: part("description", "description"),
        }}
        style={bridge({
          "--checkbox-color": "var(--adapter-accent)",
          "--checkbox-icon-color": "var(--adapter-on-accent)",
          // Mantine sizes the box, its inner wrapper and its icon from one
          // variable. The look file may set --adapter-checkbox-size (a single
          // var() of a reference token); unset, Mantine's own default holds.
          "--checkbox-size": "var(--adapter-checkbox-size, var(--checkbox-size-sm))",
        })}
        wrapperProps={rowMarks("Checkbox", description ? "with-description" : "default", forceState)}
        label={hideLabel ? undefined : label}
        aria-label={label}
        description={hideLabel ? undefined : description}
        defaultChecked={checked}
        // The grid forces a state with forceState; where Mantine has a real
        // prop for it, the adapter sets that prop so Mantine draws its own state.
        disabled={disabled || forceState === "disabled"}
        id={id}
      />
    </MantineShell>
  );
}
