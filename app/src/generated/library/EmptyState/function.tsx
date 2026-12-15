// EmptyState function (fixed): a composite of text and a Button.
import { Button } from "../Button/function.tsx";
import styles from "./look.module.css";

export type EmptyStateProps = {
  title: string;
  body: string;
  actionLabel: string;
  forceState?: string;
};

export function EmptyState({ title, body, actionLabel, forceState }: EmptyStateProps) {
  return (
    <div className={styles.root} data-component="EmptyState" data-variant="default" data-force-state={forceState}>
      <h3 className={styles.title} data-part="title" data-slot="title">{title}</h3>
      <p className={styles.body} data-part="body" data-slot="body">{body}</p>
      <Button tone="primary" size="md" label={actionLabel} />
    </div>
  );
}
