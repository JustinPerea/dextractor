// Minimal grid viewer (piece 7): the status matrix fed by the engine's /grid.json.
import { useEffect, useState } from "react";
import styles from "./grid.module.css";

type Tile = { score: number; hard: number; soft: number; rules: Record<string, number> };
type GridData = {
  rows: string[];
  columns: string[];
  tiles: Record<string, Tile>;
  summary?: { total: number; green: number; failing: number; medianRecheckMs?: number; deterministic?: boolean; derivedFills?: string[] };
};

const GRID_URL = "/grid-data.json";

export function GridView() {
  const [data, setData] = useState<GridData | null>(null);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    let stop = false;
    const load = () => fetch(GRID_URL, { cache: "no-store" }).then((r) => r.json()).then((d) => { if (!stop) { setData(d); setError(""); } }).catch((e) => { if (!stop) setError(String(e.message ?? e)); });
    load();
    const id = setInterval(load, 2000);
    return () => { stop = true; clearInterval(id); };
  }, []);

  if (error) return <main className={styles.page}><h1>Grid</h1><p className={styles.error}>Grid data not found ({error}). Run `npm run grid` to score it.</p></main>;
  if (!data) return <main className={styles.page}><h1>Grid</h1><p>Loading…</p></main>;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Stress grid</h1>
        {data.summary && (
          <p className={styles.summary}>
            {data.summary.green} of {data.summary.total} tiles green · {data.summary.failing} failing
            {data.summary.deterministic !== undefined ? ` · deterministic: ${data.summary.deterministic ? "yes" : "no"}` : ""}
            {data.summary.medianRecheckMs !== undefined ? ` · median recheck ${Math.round(data.summary.medianRecheckMs)} ms` : ""}
          </p>
        )}
        {data.summary?.derivedFills?.length ? <p className={styles.summary}>Derived fills (not measured on the site): {data.summary.derivedFills.join(", ")} — see npm run explain.</p> : null}
      </header>
      <table className={styles.matrix}>
        <thead>
          <tr><th className={styles.rowHead}>Component</th>{data.columns.map((c) => <th key={c}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row}>
              <th className={styles.rowHead}>{row}</th>
              {data.columns.map((col) => {
                const t = data.tiles[`${row}@${col}`];
                const state = !t ? "missing" : t.score === 0 ? "green" : "failing";
                return (
                  <td key={col} className={`${styles.cell} ${styles[state]}`} title={t ? `${t.score} · ${Object.entries(t.rules).map(([k, v]) => `${k}×${v}`).join(", ") || "clean"}` : "not scored"}>
                    {t ? (t.score === 0 ? "✓" : t.score) : "–"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
