// Switch row from rc-switch (MIT): our SwitchProps around rc-switch's Switch.
// rc-switch renders a button with role="switch" and plain classes; our local
// classes and part names reach it through className and the props it passes to
// the button.
import RcSwitch from "rc-switch";
import { part } from "../shared";
import styles from "./look.module.css";

export type SwitchProps = {
  label: string;
  checked?: boolean;
  disabled?: boolean;
  forceState?: string;
  id?: string;
};

export function Switch({ label, checked, disabled, forceState, id }: SwitchProps) {
  return (
    <label
      className={styles.root}
      data-component="Switch"
      data-variant="default"
      data-force-state={forceState}
    >
      <RcSwitch
        className={styles.track}
        id={id}
        defaultChecked={checked}
        disabled={disabled || forceState === "disabled"}
        aria-label={label}
        {...part("track", "track")}
      />
      <span className={styles.label} {...part("label", "label")}>{label}</span>
    </label>
  );
}
