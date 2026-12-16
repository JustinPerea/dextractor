// Tabs row from Radix Themes (MIT): Radix's Tabs with our TabsProps.
import { Tabs as RadixTabs } from "@radix-ui/themes";
import { RadixShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type TabItem = { value: string; label: string };
export type TabsProps = {
  items: TabItem[];
  value?: string;
  forceState?: string;
  label: string;
};

export function Tabs({ items, value, forceState, label }: TabsProps) {
  return (
    <RadixShell>
      <RadixTabs.Root
        className={styles.root}
        style={bridge()}
        data-component="Tabs"
        data-variant="default"
        data-force-state={forceState}
        defaultValue={value ?? items[0]?.value}
      >
        <RadixTabs.List className={styles.list} aria-label={label} {...part("list")}>
          {items.map((i) => (
            <RadixTabs.Trigger key={i.value} value={i.value} className={styles.tab} {...part("tab", "tab")}>
              {i.label}
            </RadixTabs.Trigger>
          ))}
        </RadixTabs.List>
      </RadixTabs.Root>
    </RadixShell>
  );
}
