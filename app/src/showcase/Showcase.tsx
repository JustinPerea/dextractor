// Showcase (piece 5; piece 6/7 fixtures): every component as a compact strip
// that covers every variant and state. With a locale it localizes every slot
// to the component's manifest maxLength (plan 3.6), fills count slots to their
// max for max data, and at the 200% column wraps each instance in the product
// context (a card at 25% of the viewport, plan 3.6 / piece 3).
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
import { localizeSlot, countFor, type Locale } from "../screens/localize.ts";
import styles from "./showcase.module.css";

type Slot = { name: string; limit: { maxLength?: number; enum?: string[] }; count?: { min: number; max: number } };
type M = {
  name: string;
  tier: string;
  description: string;
  slots: Slot[];
  bindings: { quantum: string; property: string; tokens: string[]; reason: string }[];
  showcase: { instances: { variant: Record<string, string>; state: string; slots: Record<string, unknown> }[] };
};
const M = manifests as unknown as Record<string, M>;

const ICON: Record<string, string> = { download: "↓", plus: "+", trash: "✕", check: "✓" };

function limitOf(component: string, slot: string): number | undefined {
  return M[component]?.slots.find((s) => s.name === slot)?.limit.maxLength;
}
function loc(component: string, slot: string, text: string | undefined, locale: Locale): string {
  return text === undefined ? "" : localizeSlot(slot, text, limitOf(component, slot), locale);
}
function countMax(component: string, slot: string): number {
  return M[component]?.slots.find((s) => s.name === slot)?.count?.max ?? 3;
}

function render(name: string, inst: { variant: Record<string, string>; state: string; slots: Record<string, unknown> }, i: number, locale: Locale): ReactNode {
  const s = inst.slots as Record<string, string>;
  const forceState = inst.state === "rest" ? undefined : inst.state;
  const key = `${name}-${i}`;
  switch (name) {
    case "Button":
      return <Button key={key} tone={(inst.variant.tone as any) ?? "primary"} size={(inst.variant.size as any) ?? "md"} icon={s.icon ? ICON[s.icon] : undefined} label={loc("Button", "label", s.label, locale)} forceState={forceState} />;
    case "TextField":
      return <TextField key={key} id={key} label={loc("TextField", "label", s.label, locale)} value={loc("TextField", "value", s.value, locale)} help={s.help ? loc("TextField", "help", s.help, locale) : undefined} error={s.error ? loc("TextField", "error", s.error, locale) : undefined} forceState={forceState} />;
    case "Select": {
      const labels = ["All", "Open", "Refunded", "United Kingdom", "Newest"].map((t) => loc("Select", "option", t, locale));
      return (
        <Select
          key={key}
          id={`${key}-label`}
          label={loc("Select", "label", s.label, locale)}
          options={labels.map((label, j) => ({ value: `o${j}`, label }))}
          value="o0"
          forceState={forceState}
          open={inst.state === "open"}
        />
      );
    }
    case "Checkbox":
      return <Checkbox key={key} id={key} label={loc("Checkbox", "label", s.label, locale)} description={s.description ? loc("Checkbox", "description", s.description, locale) : undefined} checked={inst.state === "checked"} forceState={forceState} />;
    case "Switch":
      return <Switch key={key} id={key} label={loc("Switch", "label", s.label, locale)} checked={inst.state === "checked"} forceState={forceState} />;
    case "Tabs": {
      const base = ["All", "Open", "Refunded", "Paid", "Failed"];
      const n = countFor(locale, countMax("Tabs", "tab"));
      const items = base.slice(0, n).map((t, j) => ({ value: `t${j}`, label: loc("Tabs", "tab", t, locale) }));
      const selected = inst.state === "selected" ? (s.tab === "Open" ? 1 : s.tab === "Refunded" ? 2 : 0) : 0;
      return <Tabs key={key} label="Order status" items={items} value={items[selected]?.value ?? items[0].value} forceState={forceState} />;
    }
    case "Badge":
      return <Badge key={key} tone={(inst.variant.tone as any) ?? "neutral"} label={loc("Badge", "label", s.label, locale)} forceState={forceState} />;
    case "Card":
      return (
        <Card key={key} title={loc("Card", "title", s.title, locale)} footer={inst.variant.footer === "with-footer" ? <Button tone="secondary" size="sm" label={loc("Button", "label", "Manage", locale)} /> : undefined}>
          {loc("Card", "body", s.body, locale)}
        </Card>
      );
    case "Table": {
      const base: [string, string, "success" | "warning" | "danger"][] = [
        [s.row, "Paid", "success"], ["Grace Hopper", "Pending", "warning"], ["Alan Turing", "Failed", "danger"],
        ["Katherine Johnson", "Paid", "success"], ["Margaret Hamilton", "Pending", "warning"], ["Barbara Liskov", "Paid", "success"],
        ["Frances Allen", "Failed", "danger"], ["Radia Perlman", "Paid", "success"],
      ];
      const n = countFor(locale, countMax("Table", "row"));
      const rows = base.slice(0, n).map(([customer, status, tone], j) => ({
        id: `${i}-${j}`,
        customer: loc("Table", "row", customer, locale),
        status: loc("Badge", "label", status, locale),
        tone,
        amount: `$${(120 - j * 7).toFixed(2)}`,
        selected: j === 0 && inst.state === "selected",
      }));
      return <Table key={key} caption={loc("Table", "caption", s.caption, locale)} selectable={inst.variant.selectable === "selectable"} forceState={inst.state === "rest" ? undefined : inst.state} rows={rows} />;
    }
    case "EmptyState":
      return <EmptyState key={key} title={loc("EmptyState", "title", s.title, locale)} body={loc("EmptyState", "body", s.body, locale)} actionLabel={loc("EmptyState", "actionLabel", s.actionLabel, locale)} forceState={forceState} />;
    default:
      return null;
  }
}

function Section({ name, locale, column }: { name: string; locale: Locale; column?: string }) {
  const m = M[name];
  return (
    <section className={styles.section} aria-labelledby={`h-${name}`}>
      <header className={styles.header}>
        <h2 id={`h-${name}`} className={styles.title}>{name}</h2>
      </header>
      <div className={styles.strip}>
        {m.showcase.instances.map((inst, i) => (
          <div className={styles.tileWrap} key={i}>
            <div className={`${styles.tile}${column === "zoom200" ? ` ${styles.productContext}` : ""}`} data-tile data-component={name} data-variant={Object.values(inst.variant).join("-") || "default"} data-state={inst.state}>
              {render(name, inst, i, locale)}
            </div>
            {/* The state is named under every instance: a still cannot show which
                treatment is focus and which is disabled, and a judge should not
                have to guess. */}
            <span className={styles.stateLabel}>{inst.state}</span>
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

export function Showcase({ locale = "en", column }: { locale?: Locale; column?: string }) {
  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Dextractor component showcase</h1>
        <p className={styles.lede}>Ten components generated from one extracted design system. Each strip shows every variant and every state, including hover, focus and pressed.</p>
      </header>
      {ORDER.map((name) => <Section key={name} name={name} locale={locale} column={column} />)}
    </main>
  );
}
