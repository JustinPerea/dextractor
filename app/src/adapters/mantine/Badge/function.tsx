// Badge row from Mantine (MIT): Mantine's Badge with our BadgeProps. Each tone
// takes its fill and text from the look file's --adapter-badge-* bridge, which
// maps them to the reference's status tokens.
import { Badge as MantineBadge } from "@mantine/core";
import "@mantine/core/styles/Badge.layer.css";
import { MantineShell, bridge, part } from "../shared";
import styles from "./look.module.css";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";
export type BadgeProps = {
  tone?: BadgeTone;
  label: string;
  forceState?: string;
};

export function Badge({ tone = "neutral", label, forceState }: BadgeProps) {
  return (
    <MantineShell>
      <MantineBadge
        classNames={{ root: `${styles.root} ${styles[tone] ?? ""}`, label: styles.label }}
        attributes={{ label: part("label", "label") }}
        style={bridge({ "--badge-bg": "var(--adapter-badge-bg)", "--badge-color": "var(--adapter-badge-fg)", "--badge-bd": "none" })}
        data-component="Badge"
        data-variant={tone}
        data-force-state={forceState}
        variant="light"
      >
        {label}
      </MantineBadge>
    </MantineShell>
  );
}
