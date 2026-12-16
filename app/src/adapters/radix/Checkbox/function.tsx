// Checkbox row from Radix Themes (MIT): Radix's Checkbox with our CheckboxProps.
// Radix's Checkbox is a button with role=checkbox; the label is our own span
// inside a label wrapper, as Radix's own examples do.
import { Checkbox as RadixCheckbox, Text } from "@radix-ui/themes";
import { RadixShell, bridge, part } from "../shared";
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
    <RadixShell>
      <label
        className={styles.root}
        style={bridge()}
        data-component="Checkbox"
        data-variant={description ? "with-description" : "default"}
        data-force-state={forceState}
      >
        <RadixCheckbox
          className={styles.box}
          id={id}
          defaultChecked={checked}
          disabled={disabled || forceState === "disabled"}
          aria-label={label}
          {...part("box", "box")}
        />
        <span className={`${styles.text}${hideLabel ? ` ${styles.visuallyHidden}` : ""}`}>
          <Text as="span" className={styles.label} {...part("label", "label")}>{label}</Text>
          {description ? <Text as="span" className={styles.description} {...part("description", "description")}>{description}</Text> : null}
        </span>
      </label>
    </RadixShell>
  );
}
