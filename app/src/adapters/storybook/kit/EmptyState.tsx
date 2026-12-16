// storybook-kit EmptyState: a title, a body and an action Button.
import { Button } from "./Button";

export type KitEmptyStateProps = {
  title: string;
  body: string;
  actionLabel: string;
  forceState?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function EmptyState({ title, body, actionLabel, forceState, className, classNames, ...rest }: KitEmptyStateProps) {
  return (
    <div className={["kit-empty", className].filter(Boolean).join(" ")} data-force-state={forceState} {...rest}>
      <h3 className={["kit-empty__title", classNames?.title].filter(Boolean).join(" ")}>{title}</h3>
      <p className={["kit-empty__body", classNames?.body].filter(Boolean).join(" ")}>{body}</p>
      <Button className={["kit-empty__action", classNames?.action].filter(Boolean).join(" ")} tone="primary" size="md" label={actionLabel} forceState={forceState} />
    </div>
  );
}
