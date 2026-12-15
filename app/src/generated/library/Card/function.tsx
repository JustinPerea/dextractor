// Card function (fixed): a surface with an optional footer.
import type { ReactNode } from "react";
import styles from "./look.module.css";

export type CardProps = {
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  forceState?: string;
};

export function Card({ title, children, footer, forceState }: CardProps) {
  return (
    <section className={styles.root} data-component="Card" data-variant={footer ? "with-footer" : "default"} data-force-state={forceState}>
      <h3 className={styles.title} data-part="title" data-slot="title">{title}</h3>
      <div className={styles.body} data-part="body">{children}</div>
      {footer ? <div className={styles.footer} data-part="footer">{footer}</div> : null}
    </section>
  );
}
