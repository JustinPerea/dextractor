// Card row from Mantine (MIT): Mantine's Card (a Paper surface) with a Title,
// a body and an optional footer in a Card.Section, with our CardProps.
import type { ReactNode } from "react";
import { Card as MantineCard, Title } from "@mantine/core";
import "@mantine/core/styles/Paper.layer.css";
import "@mantine/core/styles/Card.layer.css";
import "@mantine/core/styles/Title.layer.css";
import { MantineShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type CardProps = {
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  forceState?: string;
};

export function Card({ title, children, footer, forceState }: CardProps) {
  return (
    <MantineShell>
      <MantineCard
        component="section"
        classNames={{ root: styles.root, section: styles.footer }}
        style={bridge({ "--paper-radius": "var(--adapter-radius)" })}
        withBorder
        data-component="Card"
        data-variant={footer ? "with-footer" : "default"}
        data-force-state={forceState}
      >
        <Title order={3} className={styles.title} {...part("title", "title")}>{title}</Title>
        <div className={styles.body} {...part("body")}>{children}</div>
        {footer ? <MantineCard.Section withBorder inheritPadding {...part("footer")}>{footer}</MantineCard.Section> : null}
      </MantineCard>
    </MantineShell>
  );
}
