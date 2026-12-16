// storybook-kit Card: an outlined card (a transparent surface with a border,
// so it sits on the page's own surface) with a title, body and optional footer.
import type { ReactNode } from "react";

export type KitCardProps = {
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  forceState?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function Card({ title, children, footer, forceState, className, classNames, ...rest }: KitCardProps) {
  return (
    <section className={["kit-card", className].filter(Boolean).join(" ")} data-force-state={forceState} {...rest}>
      <h3 className={["kit-card__title", classNames?.title].filter(Boolean).join(" ")}>{title}</h3>
      <div className={["kit-card__body", classNames?.body].filter(Boolean).join(" ")}>{children}</div>
      {footer ? <div className={["kit-card__footer", classNames?.footer].filter(Boolean).join(" ")}>{footer}</div> : null}
    </section>
  );
}
