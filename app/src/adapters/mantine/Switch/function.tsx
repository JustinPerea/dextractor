// Switch row from Mantine (MIT): Mantine's Switch with our SwitchProps.
import { Switch as MantineSwitch } from "@mantine/core";
import "@mantine/core/styles/Switch.css";
import "@mantine/core/styles/InlineInput.css";
import { MantineShell, bridge, part } from "../shared";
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
    <MantineShell>
      <MantineSwitch
        classNames={{ root: styles.root, track: styles.track, thumb: styles.thumb, label: styles.label }}
        attributes={{
          track: part("track", "track"),
          thumb: part("thumb"),
          label: part("label", "label"),
        }}
        style={bridge({ "--switch-color": "var(--adapter-accent)" })}
        data-component="Switch"
        data-variant="default"
        data-force-state={forceState}
        label={label}
        aria-label={label}
        defaultChecked={checked}
        disabled={disabled}
        id={id}
      />
    </MantineShell>
  );
}
