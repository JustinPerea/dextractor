// Table row from Chakra UI (MIT): Chakra's Table in its scroll area, with our
// TableProps. Composite: the selectable row and the status cell use the
// Checkbox and Badge rows, which are Chakra's too when the adapter mounts them.
import { Table as ChakraTable } from "@chakra-ui/react";
import { Checkbox } from "../Checkbox/function.tsx";
import { Badge, type BadgeTone } from "../Badge/function.tsx";
import { ChakraShell, part } from "../shared";
import styles from "./look.module.css";

export type TableRow = { id: string; customer: string; status: string; tone: BadgeTone; amount: string; selected?: boolean };
export type TableProps = {
  caption: string;
  rows: TableRow[];
  selectable?: boolean;
  forceState?: string;
};

export function Table({ caption, rows, selectable, forceState }: TableProps) {
  return (
    <ChakraShell>
      <ChakraTable.ScrollArea
        className={styles.root}
        data-scroll-container
        data-component="Table"
        data-variant={selectable ? "selectable" : "default"}
        data-force-state={forceState}
      >
        <ChakraTable.Root className={styles.table} size="sm" variant="line">
          <ChakraTable.Caption className={styles.caption} {...part("caption", "caption")}>{caption}</ChakraTable.Caption>
          <ChakraTable.Header>
            <ChakraTable.Row>
              {selectable ? <ChakraTable.ColumnHeader><span className={styles.srOnly}>Select</span></ChakraTable.ColumnHeader> : null}
              <ChakraTable.ColumnHeader className={styles.th} {...part("head")}>Customer</ChakraTable.ColumnHeader>
              <ChakraTable.ColumnHeader className={styles.th} {...part("head")}>Status</ChakraTable.ColumnHeader>
              <ChakraTable.ColumnHeader className={styles.th} {...part("head")}>Amount</ChakraTable.ColumnHeader>
            </ChakraTable.Row>
          </ChakraTable.Header>
          <ChakraTable.Body>
            {rows.map((r, i) => (
              <ChakraTable.Row key={r.id} className={styles.row} {...part("row", "row")} data-selected={r.selected ? "" : undefined} data-force-state={i === 0 ? forceState : undefined}>
                {selectable ? <ChakraTable.Cell className={styles.td}><Checkbox label={`Select ${r.customer}`} checked={r.selected} hideLabel id={`row-${r.id}`} /></ChakraTable.Cell> : null}
                <ChakraTable.Cell className={styles.td} {...part("cell", "customer")}>{r.customer}</ChakraTable.Cell>
                <ChakraTable.Cell className={styles.td} {...part("cell")}><Badge tone={r.tone} label={r.status} /></ChakraTable.Cell>
                <ChakraTable.Cell className={styles.td} {...part("cell", "amount")}>{r.amount}</ChakraTable.Cell>
              </ChakraTable.Row>
            ))}
          </ChakraTable.Body>
        </ChakraTable.Root>
      </ChakraTable.ScrollArea>
    </ChakraShell>
  );
}
