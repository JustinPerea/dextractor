// Checkbox row from Chakra UI (MIT): Chakra's Checkbox with our CheckboxProps.
import { Checkbox as ChakraCheckbox } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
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
    <ChakraShell>
      <ChakraCheckbox.Root
        className={styles.root}
        data-component="Checkbox"
        data-variant={description ? "with-description" : "default"}
        data-force-state={forceState}
        defaultChecked={checked}
        disabled={disabled || forceState === "disabled"}
        id={id}
      >
        <ChakraCheckbox.HiddenInput />
        <ChakraCheckbox.Control className={styles.box} {...part("box", "box")}>
          <ChakraCheckbox.Indicator />
        </ChakraCheckbox.Control>
        <span className={`${styles.text}${hideLabel ? ` ${styles.visuallyHidden}` : ""}`}>
          <ChakraCheckbox.Label className={styles.label} {...part("label", "label")}>{label}</ChakraCheckbox.Label>
          {description ? <span className={styles.description} {...part("description", "description")}>{description}</span> : null}
        </span>
      </ChakraCheckbox.Root>
    </ChakraShell>
  );
}
