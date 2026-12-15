// Showcase (piece 5): every component as a compact strip that covers every
// variant and every interactive state, each instance wrapped in data-component
// and data-variant. Doubles as the library's documentation: each section lists
// the slots and limits and the token bindings from its manifest.
import type { ReactNode } from "react";
import manifests from "../generated/manifests.json";
import { Button } from "../generated/library/Button/function.tsx";
import { TextField } from "../generated/library/TextField/function.tsx";
import { Select } from "../generated/library/Select/function.tsx";
import { Checkbox } from "../generated/library/Checkbox/function.tsx";
import { Switch } from "../generated/library/Switch/function.tsx";
import { Tabs } from "../generated/library/Tabs/function.tsx";
import { Badge } from "../generated/library/Badge/function.tsx";
import { Card } from "../generated/library/Card/function.tsx";
import { Table } from "../generated/library/Table/function.tsx";
import { EmptyState } from "../generated/library/EmptyState/function.tsx";
import styles from "./showcase.module.css";

type M = {
  name: string;
  tier: string;
  description: string;
  slots: { name: string; limit: Record<string, unknown>; rests_on: string }[];
  bindings: { quantum: string; property: string; tokens: string[]; reason: string }[];
  showcase: { instances: { variant: Record<string, string>; state: string; slots: Record<string, unknown> }[] };
};
const M = manifests as unknown as Record<string, M>;

const ICON: Record<string, string> = { download: "↓", plus: "+", trash: "✕", check: "✓" };

function render(name: string, inst: { variant: Record<string, string>; state: string; slots: Record<string, unknown> }, i: number): ReactNode {
  const s = inst.slots as Record<string, string>;
  const forceState = inst.state === "rest" ? undefined : inst.state;
  const key = `${name}-${i}`;
  switch (name) {
    case "Button":
      return <Button key={key} tone={(inst.variant.tone as any) ?? "primary"} size={(inst.variant.size as any) ?? "md"} icon={s.icon ? ICON[s.icon] : undefined} label={s.label} forceState={forceState} />;
    case "TextField":
      return <TextField key={key} id={key} label={s.label} value={s.value} help={s.help} error={s.error} forceState={forceState} />;
    case "Select":
      return (
        <Select
          key={key}
          id={`${key}-label`}
          label={s.label}
          options={[
            { value: "all", label: "All" },
            { value: "open", label: "Open" },
            { value: "refunded", label: "Refunded" },
            { value: "gb", label: "United Kingdom" },
            { value: "newest", label: "Newest" },
          ]}
          value={s.option === "All" ? "all" : s.option === "Open" ? "open" : s.option === "United Kingdom" ? "gb" : s.option === "Newest" ? "newest" : "all"}
          forceState={forceState}
          open={inst.state === "open"}
        />
      );
    case "Checkbox":
      return <Checkbox key={key} id={key} label={s.label} description={s.description} checked={inst.state === "checked"} forceState={forceState} />;
    case "Switch":
      return <Switch key={key} id={key} label={s.label} checked={inst.state === "checked"} forceState={forceState} />;
    case "Tabs":
      return <Tabs key={key} label="Order status" items={[{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "refunded", label: "Refunded" }]} value={inst.state === "selected" ? (s.tab === "Open" ? "open" : s.tab === "Refunded" ? "refunded" : "all") : "all"} forceState={forceState} />;
    case "Badge":
      return <Badge key={key} tone={(inst.variant.tone as any) ?? "neutral"} label={s.label} forceState={forceState} />;
    case "Card":
      return (
        <Card key={key} title={s.title} footer={inst.variant.footer === "with-footer" ? <Button tone="secondary" size="sm" label="Manage" /> : undefined}>
          {s.body}
        </Card>
      );
    case "Table":
      return (
        <Table
          key={key}
          caption={s.caption}
          selectable={inst.variant.selectable === "selectable"}
          forceState={inst.state === "rest" ? undefined : inst.state}
          rows={[
            { id: `${i}-a`, customer: s.row, status: "Paid", tone: "success", amount: "$120.00", selected: inst.state === "selected" },
            { id: `${i}-b`, customer: "Grace Hopper", status: "Pending", tone: "warning", amount: "$64.00" },
            { id: `${i}-c`, customer: "Alan Turing", status: "Failed", tone: "danger", amount: "$18.50" },
          ]}
        />
      );
    case "EmptyState":
      return <EmptyState key={key} title={s.title} body={s.body} actionLabel={s.actionLabel} forceState={forceState} />;
    default:
      return null;
  }
}

function Section({ name }: { name: string }) {
  const m = M[name];
  return (
    <section className={styles.section} data-component={name} aria-labelledby={`h-${name}`}>
      <header className={styles.header}>
        <h2 id={`h-${name}`} className={styles.title}>{name}</h2>
      </header>
      <div className={styles.strip}>
        {m.showcase.instances.map((inst, i) => (
          <div className={styles.tile} data-component={name} data-variant={Object.values(inst.variant).join("-") || "default"} data-state={inst.state} key={i}>
            {render(name, inst, i)}
          </div>
        ))}
      </div>
      <details className={styles.docs}>
        <summary>Slots and token bindings ({m.tier})</summary>
        <div className={styles.docsBody}>
          <p><strong>Slots:</strong> {m.slots.map((s) => `${s.name} (${JSON.stringify(s.limit)})`).join("; ") || "none"}</p>
          <ul>
            {m.bindings.slice(0, 8).map((b, i) => (
              <li key={i}><code>{b.quantum}.{b.property}</code> → {b.tokens.join(", ")} — {b.reason}</li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}

const ORDER = ["Button", "TextField", "Select", "Checkbox", "Switch", "Tabs", "Badge", "Card", "Table", "EmptyState"];

export function Showcase() {
  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Dextractor component showcase</h1>
        <p className={styles.lede}>Ten components generated from one extracted design system. Each strip shows every variant and every state, including hover, focus and pressed.</p>
      </header>
      {ORDER.map((name) => <Section key={name} name={name} />)}
    </main>
  );
}
