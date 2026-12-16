// A bring-your-own Storybook story for the Card row: a composed component
// (a card with a header pill and a footer action) built from three local
// components in this file. Mapped to the Card row by
//   npm run adapter -- storybook spec/fixtures/storybook-custom
// and mounted with `npm run adapter -- mount storybook`. The story accepts the
// row's props as args; className is the look file's .root.
import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";

function Pill({ label }: { label: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: "2px 8px", borderRadius: 9999, background: "#e6efff", color: "#1f4fc4", fontSize: 12, fontWeight: 600, lineHeight: "18px" }}>
      {label}
    </span>
  );
}

function Action({ label, tone = "primary" }: { label: string; tone?: "primary" | "secondary" }) {
  return (
    <button type="button" style={{ height: 20, padding: "2px 10px", border: 0, borderRadius: 6, background: tone === "primary" ? "#2456d6" : "#e8eaef", color: tone === "primary" ? "#ffffff" : "#3d4452", fontSize: 14, fontWeight: 600, lineHeight: "20px", cursor: "pointer" }}>
      {label}
    </button>
  );
}

type CardArgs = { title: string; children?: ReactNode; footer?: ReactNode; forceState?: string; className?: string };

function Card({ title, children, footer, forceState, className }: CardArgs) {
  return (
    <section className={className} data-force-state={forceState} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 18, border: "1px solid #d5dae3", borderRadius: 12, color: "#1c2230", fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, lineHeight: 1.5 }}>{title}</h3>
        <Pill label="Active" />
      </header>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14, lineHeight: 1.5 }}>{children}</div>
      <footer style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid #e8eaef" }}>
        {footer ?? <Action label="Manage" />}
      </footer>
    </section>
  );
}

const meta = {
  title: "Kit/Card",
  component: Card,
  args: { title: "Profile" },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
