// Table row from Mantine (MIT): Mantine's Table in a scroll container, with
// our TableProps. Composite: the selectable row and the status cell use the
// Checkbox and Badge rows, which are Mantine's too when the adapter mounts them.
import { Table as MantineTable } from "@mantine/core";
import "@mantine/core/styles/Table.layer.css";
import { Checkbox } from "../Checkbox/function.tsx";
import { Badge, type BadgeTone } from "../Badge/function.tsx";
import { MantineShell, bridge, part } from "../shared";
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
    <MantineShell>
      {/* Mantine's own horizontal scroll container, in its native mode
          (overflow-x: auto), carries the row marks: a wide table scrolls
          inside its tile, as our Table's scroller does. */}
      <MantineTable.ScrollContainer
        minWidth={0}
        type="native"
        className={styles.root}
        style={bridge({ "--table-border-color": "var(--adapter-border)" })}
        data-scroll-container
        data-component="Table"
        data-variant={selectable ? "selectable" : "default"}
        data-force-state={forceState}
      >
        <MantineTable
          classNames={{ table: styles.table, caption: styles.caption, th: styles.th, td: styles.td, tr: styles.row }}
          attributes={{ caption: part("caption", "caption") }}
          captionSide="top"
        >
          <MantineTable.Caption>{caption}</MantineTable.Caption>
          <MantineTable.Thead>
            <MantineTable.Tr>
              {selectable ? <MantineTable.Th scope="col"><span className={styles.srOnly}>Select</span></MantineTable.Th> : null}
              <MantineTable.Th scope="col" {...part("head")}>Customer</MantineTable.Th>
              <MantineTable.Th scope="col" {...part("head")}>Status</MantineTable.Th>
              <MantineTable.Th scope="col" {...part("head")}>Amount</MantineTable.Th>
            </MantineTable.Tr>
          </MantineTable.Thead>
          <MantineTable.Tbody>
            {rows.map((r, i) => (
              <MantineTable.Tr key={r.id} {...part("row", "row")} data-selected={r.selected ? "" : undefined} data-force-state={i === 0 ? forceState : undefined}>
                {selectable ? <MantineTable.Td><Checkbox label={`Select ${r.customer}`} checked={r.selected} hideLabel id={`row-${r.id}`} /></MantineTable.Td> : null}
                <MantineTable.Td {...part("cell", "customer")}>{r.customer}</MantineTable.Td>
                <MantineTable.Td {...part("cell")}><Badge tone={r.tone} label={r.status} /></MantineTable.Td>
                <MantineTable.Td {...part("cell", "amount")}>{r.amount}</MantineTable.Td>
              </MantineTable.Tr>
            ))}
          </MantineTable.Tbody>
        </MantineTable>
      </MantineTable.ScrollContainer>
    </MantineShell>
  );
}
