// storybook-kit Table: a native table in a scroll wrapper, with an optional
// checkbox column and a status pill in plain CSS.
export type KitTableRow = { id: string; customer: string; status: string; tone: "neutral" | "success" | "warning" | "danger" | "info"; amount: string; selected?: boolean };
export type KitTableProps = {
  caption: string;
  rows: KitTableRow[];
  selectable?: boolean;
  forceState?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function Table({ caption, rows, selectable, forceState, className, classNames, ...rest }: KitTableProps) {
  return (
    <div className={["kit-table-wrap", className].filter(Boolean).join(" ")} data-scroll-container data-force-state={forceState} {...rest}>
      <table className={["kit-table", classNames?.table].filter(Boolean).join(" ")}>
        <caption className={["kit-table__caption", classNames?.caption].filter(Boolean).join(" ")}>{caption}</caption>
        <thead>
          <tr>
            {selectable ? <th scope="col" className={["kit-table__th", classNames?.th].filter(Boolean).join(" ")} /> : null}
            <th scope="col" className={["kit-table__th", classNames?.th].filter(Boolean).join(" ")}>Customer</th>
            <th scope="col" className={["kit-table__th", classNames?.th].filter(Boolean).join(" ")}>Status</th>
            <th scope="col" className={["kit-table__th", classNames?.th].filter(Boolean).join(" ")}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={["kit-table__row", classNames?.row].filter(Boolean).join(" ")} data-selected={r.selected ? "" : undefined}>
              {selectable ? (
                <td className={["kit-table__td", classNames?.td].filter(Boolean).join(" ")}>
                  <input type="checkbox" className={["kit-table__box", classNames?.box].filter(Boolean).join(" ")} defaultChecked={r.selected} aria-label={`Select ${r.customer}`} />
                </td>
              ) : null}
              <td className={["kit-table__td", classNames?.td].filter(Boolean).join(" ")}>{r.customer}</td>
              <td className={["kit-table__td", classNames?.td].filter(Boolean).join(" ")}>
                <span className={["kit-table__badge", `kit-table__badge--${r.tone}`, classNames?.badge].filter(Boolean).join(" ")}>{r.status}</span>
              </td>
              <td className={["kit-table__td", classNames?.td].filter(Boolean).join(" ")}>{r.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
