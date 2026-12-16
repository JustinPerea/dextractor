// Select row from Chakra UI (MIT): Chakra's Select with our SelectProps.
import { useMemo } from "react";
import { Select as ChakraSelect, createListCollection } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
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
  const collection = useMemo(() => createListCollection({ items: options.map((o) => ({ label: o.label, value: o.value })) }), [options]);
  return (
    <ChakraShell>
      <div
        className={styles.root}
        data-component="Select"
        data-variant="default"
        data-force-state={forceState}
      >
        <span className={styles.label} id={id} {...part("label", "label")}>{label}</span>
        <ChakraSelect.Root
          collection={collection}
          defaultValue={[value ?? options[0]?.value]}
          disabled={disabled || forceState === "disabled"}
          open={open ? true : undefined}
          positioning={{ sameWidth: true, placement: "bottom-start", strategy: "fixed", flip: false, fitViewport: false }}
        >
          <ChakraSelect.HiddenSelect />
          <ChakraSelect.Control className={styles.control}>
            <ChakraSelect.Trigger className={styles.trigger} aria-labelledby={id} {...part("trigger", "value")}>
              <ChakraSelect.ValueText />
              <ChakraSelect.Indicator className={styles.icon} />
            </ChakraSelect.Trigger>
          </ChakraSelect.Control>
          <ChakraSelect.Positioner>
              <ChakraSelect.Content className={styles.popup} {...part("popup")}>
                {collection.items.map((item) => (
                  <ChakraSelect.Item key={item.value} item={item} className={styles.item} {...part("item", "option")}>
                    <ChakraSelect.ItemText>{item.label}</ChakraSelect.ItemText>
                    <ChakraSelect.ItemIndicator />
                  </ChakraSelect.Item>
                ))}
              </ChakraSelect.Content>
          </ChakraSelect.Positioner>
        </ChakraSelect.Root>
      </div>
    </ChakraShell>
  );
}
