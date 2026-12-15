// Table function (fixed): a native table in a scroll container, with a
// selectable row (Checkbox) and a status cell (Badge). Composite.
import { Checkbox } from "../Checkbox/function.tsx";
import { Badge, type BadgeTone } from "../Badge/function.tsx";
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
    <div className={styles.scroller} data-scroll-container data-component="Table" data-variant={selectable ? "selectable" : "default"} data-force-state={forceState}>
      <table className={styles.table}>
        <caption className={styles.caption} data-part="caption" data-slot="caption">{caption}</caption>
        <thead>
          <tr>
            {selectable ? <th scope="col" className={styles.th}><span className={styles.srOnly}>Select</span></th> : null}
            <th scope="col" className={styles.th} data-part="head">Customer</th>
            <th scope="col" className={styles.th} data-part="head">Status</th>
            <th scope="col" className={styles.th} data-part="head">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id} className={styles.row} data-part="row" data-slot="row" data-selected={r.selected ? "" : undefined} data-force-state={i === 0 ? forceState : undefined}>
              {selectable ? <td className={styles.td}><Checkbox label={`Select ${r.customer}`} checked={r.selected} hideLabel id={`row-${r.id}`} /></td> : null}
              <td className={styles.td} data-part="cell" data-slot="customer">{r.customer}</td>
              <td className={styles.td} data-part="cell"><Badge tone={r.tone} label={r.status} /></td>
              <td className={styles.td} data-part="cell" data-slot="amount">{r.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
