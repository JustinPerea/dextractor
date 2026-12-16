// Tabs row from Chakra UI (MIT): Chakra's Tabs with our TabsProps.
import { Tabs as ChakraTabs } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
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
    <ChakraShell>
      <ChakraTabs.Root
        className={styles.root}
        data-component="Tabs"
        data-variant="default"
        data-force-state={forceState}
        defaultValue={value ?? items[0]?.value}
        variant="line"
      >
        <ChakraTabs.List className={styles.list} aria-label={label} {...part("list")}>
          {items.map((i) => (
            <ChakraTabs.Trigger key={i.value} value={i.value} className={styles.tab} {...part("tab", "tab")}>
              {i.label}
            </ChakraTabs.Trigger>
          ))}
          <ChakraTabs.Indicator className={styles.indicator} />
        </ChakraTabs.List>
      </ChakraTabs.Root>
    </ChakraShell>
  );
}
