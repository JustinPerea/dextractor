// Tabs function (fixed): Base UI Tabs with a sliding indicator.
import { Tabs as BaseTabs } from "@base-ui/react/tabs";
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
    <BaseTabs.Root defaultValue={value ?? items[0]?.value} className={styles.root} data-component="Tabs" data-variant="default" data-force-state={forceState}>
      <BaseTabs.List className={styles.list} data-part="list" aria-label={label}>
        <BaseTabs.Indicator className={styles.indicator} data-part="indicator" />
        {items.map((i) => (
          <BaseTabs.Tab key={i.value} value={i.value} className={styles.tab} data-part="tab" data-slot="tab">{i.label}</BaseTabs.Tab>
        ))}
      </BaseTabs.List>
    </BaseTabs.Root>
  );
}
