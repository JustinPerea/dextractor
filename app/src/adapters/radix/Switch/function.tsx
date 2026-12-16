// Switch row from Radix Themes (MIT): Radix's Switch with our SwitchProps.
import { Switch as RadixSwitch, Text } from "@radix-ui/themes";
import { RadixShell, bridge, part } from "../shared";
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
    <RadixShell>
      <label
        className={styles.root}
        style={bridge()}
        data-component="Switch"
        data-variant="default"
        data-force-state={forceState}
      >
        <RadixSwitch
          className={styles.track}
          id={id}
          defaultChecked={checked}
          disabled={disabled || forceState === "disabled"}
          aria-label={label}
          {...part("track", "track")}
        />
        <Text as="span" className={styles.label} {...part("label", "label")}>{label}</Text>
      </label>
    </RadixShell>
  );
}
