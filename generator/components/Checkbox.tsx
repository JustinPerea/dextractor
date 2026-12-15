// Checkbox function (fixed): Base UI Checkbox with a visible label.
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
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
    <label className={styles.root} data-component="Checkbox" data-variant={description ? "with-description" : "default"} data-force-state={forceState}>
      <BaseCheckbox.Root className={styles.box} data-part="box" data-slot="box" defaultChecked={checked} disabled={disabled} id={id} aria-label={label}>
        <BaseCheckbox.Indicator className={styles.indicator} data-part="indicator">✓</BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      <span className={`${styles.text}${hideLabel ? ` ${styles.visuallyHidden}` : ""}`}>
        <span className={styles.label} data-part="label" data-slot="label">{label}</span>
        {description ? <span className={styles.description} data-part="description" data-slot="description">{description}</span> : null}
      </span>
    </label>
  );
}
