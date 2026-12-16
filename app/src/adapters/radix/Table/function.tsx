// Table row from Radix Themes (MIT): Radix's Table in a scroll container, with
// our TableProps. Composite: the selectable row and the status cell use the
// Checkbox and Badge rows, which are Radix's too when the adapter mounts them.
import { Table as RadixTable } from "@radix-ui/themes";
import { Checkbox } from "../Checkbox/function.tsx";
import { Badge, type BadgeTone } from "../Badge/function.tsx";
import { RadixShell, bridge, part } from "../shared";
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
    <RadixShell>
      <div
        className={styles.root}
        style={bridge()}
        data-scroll-container
        data-component="Table"
        data-variant={selectable ? "selectable" : "default"}
        data-force-state={forceState}
      >
        <RadixTable.Root className={styles.table} size="1" variant="ghost">
          <caption className={styles.caption} {...part("caption", "caption")}>{caption}</caption>
          <RadixTable.Header>
            <RadixTable.Row>
              {selectable ? <RadixTable.ColumnHeaderCell><span className={styles.srOnly}>Select</span></RadixTable.ColumnHeaderCell> : null}
              <RadixTable.ColumnHeaderCell className={styles.th} {...part("head")}>Customer</RadixTable.ColumnHeaderCell>
              <RadixTable.ColumnHeaderCell className={styles.th} {...part("head")}>Status</RadixTable.ColumnHeaderCell>
              <RadixTable.ColumnHeaderCell className={styles.th} {...part("head")}>Amount</RadixTable.ColumnHeaderCell>
            </RadixTable.Row>
          </RadixTable.Header>
          <RadixTable.Body>
            {rows.map((r, i) => (
              <RadixTable.Row key={r.id} className={styles.row} {...part("row", "row")} data-selected={r.selected ? "" : undefined} data-force-state={i === 0 ? forceState : undefined}>
                {selectable ? <RadixTable.Cell className={styles.td}><Checkbox label={`Select ${r.customer}`} checked={r.selected} hideLabel id={`row-${r.id}`} /></RadixTable.Cell> : null}
                <RadixTable.Cell className={styles.td} {...part("cell", "customer")}>{r.customer}</RadixTable.Cell>
                <RadixTable.Cell className={styles.td} {...part("cell")}><Badge tone={r.tone} label={r.status} /></RadixTable.Cell>
                <RadixTable.Cell className={styles.td} {...part("cell", "amount")}>{r.amount}</RadixTable.Cell>
              </RadixTable.Row>
            ))}
          </RadixTable.Body>
        </RadixTable.Root>
      </div>
    </RadixShell>
  );
}
