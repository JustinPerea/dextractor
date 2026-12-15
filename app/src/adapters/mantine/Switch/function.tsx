// Switch row from Mantine (MIT): Mantine's Switch with our SwitchProps.
import { Switch as MantineSwitch } from "@mantine/core";
import "@mantine/core/styles/Switch.layer.css";
import "@mantine/core/styles/InlineInput.layer.css";
import { MantineShell, bridge, part, rowMarks } from "../shared";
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
        classNames={{ root: styles.root, labelWrapper: styles.labelWrapper, trackLabel: styles.trackLabel, track: styles.track, thumb: styles.thumb, label: styles.label }}
        attributes={{
          track: part("track", "track"),
          thumb: part("thumb"),
          label: part("label", "label"),
        }}
        style={bridge({ "--switch-color": "var(--adapter-accent)" })}
        wrapperProps={rowMarks("Switch", "default", forceState)}
        label={label}
        aria-label={label}
        defaultChecked={checked}
        // The grid forces a state with forceState; where Mantine has a real
        // prop for it, the adapter sets that prop so Mantine draws its own state.
        disabled={disabled || forceState === "disabled"}
        id={id}
      />
    </MantineShell>
  );
}
