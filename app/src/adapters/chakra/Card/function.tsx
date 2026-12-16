// Card row from Chakra UI (MIT): Chakra's Card with our CardProps.
import type { ReactNode } from "react";
import { Card as ChakraCard } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
import styles from "./look.module.css";

export type CardProps = {
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  forceState?: string;
};

export function Card({ title, children, footer, forceState }: CardProps) {
  return (
    <ChakraShell>
      <ChakraCard.Root
        className={styles.root}
        data-component="Card"
        data-variant={footer ? "with-footer" : "default"}
        data-force-state={forceState}
        variant="outline"
        size="md"
      >
        <ChakraCard.Header className={styles.header}>
          <ChakraCard.Title className={styles.title} {...part("title", "title")}>{title}</ChakraCard.Title>
        </ChakraCard.Header>
        <ChakraCard.Body className={styles.body} {...part("body")}>{children}</ChakraCard.Body>
        {footer ? <ChakraCard.Footer className={styles.footer} {...part("footer")}>{footer}</ChakraCard.Footer> : null}
      </ChakraCard.Root>
    </ChakraShell>
  );
}
