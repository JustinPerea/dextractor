// Badge function (fixed): a status pill.
import styles from "./look.module.css";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";
export type BadgeProps = {
  tone?: BadgeTone;
  label: string;
  forceState?: string;
};

export function Badge({ tone = "neutral", label, forceState }: BadgeProps) {
  return (
    <span className={`${styles.root} ${styles[tone]}`} data-component="Badge" data-variant={tone} data-force-state={forceState} data-part="root" data-slot="label">
      {label}
    </span>
  );
}
