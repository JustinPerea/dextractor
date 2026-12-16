// Select row from Radix Themes (MIT): Radix's Select with our SelectProps. The
// list is rendered into the component's own tile (Select.Content container),
// not a portal at the body, so an open list stays inside the tile as our Base
// UI Select's does.
import { useState } from "react";
import { Select as RadixSelect } from "@radix-ui/themes";
import { RadixShell, bridge, part } from "../../../adapters/radix/shared";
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
  // State, not a ref: Radix needs the container element on the render that
  // mounts the list, and a ref is still null on the first render.
  const [tile, setTile] = useState<HTMLDivElement | null>(null);
  return (
    <RadixShell>
      <div
        className={styles.root}
        ref={setTile}
        style={bridge()}
        data-component="Select"
        data-variant="default"
        data-force-state={forceState}
      >
        <span className={styles.label} id={id} {...part("label", "label")}>{label}</span>
        <RadixSelect.Root defaultValue={value ?? options[0]?.value} disabled={disabled || forceState === "disabled"} defaultOpen={open}>
          <RadixSelect.Trigger className={styles.trigger} aria-labelledby={id} {...part("trigger", "value")} />
          <RadixSelect.Content
            container={tile}
            className={styles.popup}
            position="popper"
            side="bottom"
            sideOffset={4}
            {...part("popup")}
          >
            {options.map((o) => (
              <RadixSelect.Item key={o.value} value={o.value} className={styles.item} {...part("item", "option")}>
                {o.label}
              </RadixSelect.Item>
            ))}
          </RadixSelect.Content>
        </RadixSelect.Root>
      </div>
    </RadixShell>
  );
}
