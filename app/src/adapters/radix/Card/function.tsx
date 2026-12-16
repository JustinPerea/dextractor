// Card row from Radix Themes (MIT): Radix's Card with a Heading, a body and
// an optional footer, with our CardProps.
import type { ReactNode } from "react";
import { Card as RadixCard, Heading } from "@radix-ui/themes";
import { RadixShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type CardProps = {
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  forceState?: string;
};

export function Card({ title, children, footer, forceState }: CardProps) {
  return (
    <RadixShell>
      <RadixCard
        className={styles.root}
        style={bridge()}
        data-component="Card"
        data-variant={footer ? "with-footer" : "default"}
        data-force-state={forceState}
        variant="surface"
        size="2"
      >
        <Heading as="h3" className={styles.title} {...part("title", "title")}>{title}</Heading>
        <div className={styles.body} {...part("body")}>{children}</div>
        {footer ? <div className={styles.footer} {...part("footer")}>{footer}</div> : null}
      </RadixCard>
    </RadixShell>
  );
}
