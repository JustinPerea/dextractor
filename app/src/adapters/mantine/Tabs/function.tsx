// Tabs row from Mantine (MIT): Mantine's Tabs with our TabsProps. Mantine
// marks the active tab with its own border, not a sliding indicator, so there
// is no indicator part.
import { Tabs as MantineTabs } from "@mantine/core";
// Mantine builds this on UnstyledButton, whose stylesheet is a dependency.
import "@mantine/core/styles/UnstyledButton.layer.css";
import "@mantine/core/styles/Tabs.layer.css";
import { MantineShell, bridge, part } from "../shared";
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
    <MantineShell>
      <MantineTabs
        classNames={{ root: styles.root, list: styles.list, tab: styles.tab, tabLabel: styles.tabLabel }}
        attributes={{ list: part("list"), tab: part("tab", "tab") }}
        style={bridge()}
        data-component="Tabs"
        data-variant="default"
        data-force-state={forceState}
        defaultValue={value ?? items[0]?.value}
      >
        <MantineTabs.List aria-label={label}>
          {items.map((i) => (
            <MantineTabs.Tab key={i.value} value={i.value}>{i.label}</MantineTabs.Tab>
          ))}
        </MantineTabs.List>
      </MantineTabs>
    </MantineShell>
  );
}
