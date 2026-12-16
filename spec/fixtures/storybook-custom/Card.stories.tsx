// A bring-your-own Storybook story for the Card row: a composed component
// (a card with a header pill and a footer action) built from three local
// components in this file, styled by the fixture's own plain CSS. Mapped to
// the Card row by `npm run adapter -- storybook spec/fixtures/storybook-custom`
// and mounted with `npm run adapter -- mount storybook`. The story accepts the
// row's props as args: className is the look file's .root and classNames holds
// its part classes.
import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import "./fixture.css";

type PartClasses = Record<string, string | undefined>;

function Pill({ label, className }: { label: string; className?: string }) {
  return <span className={["byo-pill", className].filter(Boolean).join(" ")}>{label}</span>;
}

function Action({ label, tone = "primary", className }: { label: string; tone?: "primary" | "secondary"; className?: string }) {
  return <button type="button" className={["byo-action", tone === "secondary" ? "byo-action--secondary" : "", className].filter(Boolean).join(" ")}>{label}</button>;
}

type CardArgs = { title: string; children?: ReactNode; footer?: ReactNode; forceState?: string; className?: string; classNames?: PartClasses };

function Card({ title, children, footer, forceState, className, classNames }: CardArgs) {
  return (
    <section className={["byo-card", className].filter(Boolean).join(" ")} data-force-state={forceState}>
      <header className={["byo-card__header", classNames?.header].filter(Boolean).join(" ")}>
        <h3 className={["byo-card__title", classNames?.title].filter(Boolean).join(" ")}>{title}</h3>
        <Pill label="Active" className={classNames?.pill} />
      </header>
      <div className={["byo-card__body", classNames?.body].filter(Boolean).join(" ")}>{children}</div>
      <footer className={["byo-card__footer", classNames?.footer].filter(Boolean).join(" ")}>
        {footer ?? <Action label="Manage" className={classNames?.action} />}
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
