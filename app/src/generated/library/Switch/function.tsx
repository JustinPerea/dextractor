// Switch function (fixed): Base UI Switch with a visible label.
import { Switch as BaseSwitch } from "@base-ui/react/switch";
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
    <label className={styles.root} data-component="Switch" data-variant="default" data-force-state={forceState}>
      <BaseSwitch.Root className={styles.track} data-part="track" data-slot="track" defaultChecked={checked} disabled={disabled} id={id} aria-label={label}>
        <BaseSwitch.Thumb className={styles.thumb} data-part="thumb" />
      </BaseSwitch.Root>
      <span className={styles.label} data-part="label" data-slot="label">{label}</span>
    </label>
  );
}
