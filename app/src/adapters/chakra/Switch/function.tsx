// Switch row from Chakra UI (MIT): Chakra's Switch with our SwitchProps.
import { Switch as ChakraSwitch } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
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
    <ChakraShell>
      <ChakraSwitch.Root
        className={styles.root}
        data-component="Switch"
        data-variant="default"
        data-force-state={forceState}
        defaultChecked={checked}
        disabled={disabled || forceState === "disabled"}
        id={id}
      >
        <ChakraSwitch.HiddenInput />
        <ChakraSwitch.Control className={styles.track} {...part("track", "track")}>
          <ChakraSwitch.Thumb className={styles.thumb} {...part("thumb")} />
        </ChakraSwitch.Control>
        <ChakraSwitch.Label className={styles.label} {...part("label", "label")}>{label}</ChakraSwitch.Label>
      </ChakraSwitch.Root>
    </ChakraShell>
  );
}
