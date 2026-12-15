// Select function (fixed): Base UI Select. The portal mounts inside the
// component's own tile so an open popup never leaves its tile.
import { useRef } from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import styles from "./look.module.css";

export type SelectOption = { value: string; label: string };
export type SelectProps = {
  label: string;
  options: SelectOption[];
  value?: string;
  disabled?: boolean;
  forceState?: string;
  open?: boolean;
  id?: string;
};

export function Select({ label, options, value, disabled, forceState, open, id }: SelectProps) {
  const tileRef = useRef<HTMLDivElement>(null);
  return (
    <div className={styles.root} ref={tileRef} data-component="Select" data-variant="default" data-force-state={forceState}>
      <span className={styles.label} data-part="label" data-slot="label" id={id}>{label}</span>
      <BaseSelect.Root defaultValue={value ?? options[0]?.value} disabled={disabled} defaultOpen={open} items={options}>
        <BaseSelect.Trigger className={styles.trigger} data-part="trigger" aria-labelledby={id}>
          <BaseSelect.Value className={styles.value} data-part="value" data-slot="value" />
          <BaseSelect.Icon className={styles.icon} data-part="icon" aria-hidden="true">▾</BaseSelect.Icon>
        </BaseSelect.Trigger>
        <BaseSelect.Portal container={tileRef}>
          <BaseSelect.Positioner className={styles.positioner} side="bottom" alignItemWithTrigger={false} sideOffset={4} collisionBoundary="clipping-ancestors">
            <BaseSelect.Popup className={styles.popup} data-part="popup">
              <BaseSelect.List>
                {options.map((o) => (
                  <BaseSelect.Item key={o.value} value={o.value} className={styles.item} data-part="item">
                    <BaseSelect.ItemText className={styles.itemText} data-slot="option">{o.label}</BaseSelect.ItemText>
                    <BaseSelect.ItemIndicator className={styles.indicator} data-part="indicator">✓</BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
  );
}
