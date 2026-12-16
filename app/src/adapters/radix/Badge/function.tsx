// Badge row from Radix Themes (MIT): Radix's Badge with our BadgeProps. Each
// tone takes its fill and text from the look file's tone class, which a heal
// can map to the reference's status tokens.
import { Badge as RadixBadge } from "@radix-ui/themes";
import { RadixShell, bridge } from "../shared";
import styles from "./look.module.css";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";
export type BadgeProps = {
  tone?: BadgeTone;
  label: string;
  forceState?: string;
};

export function Badge({ tone = "neutral", label, forceState }: BadgeProps) {
  return (
    <RadixShell>
      <RadixBadge
        className={`${styles.root} ${styles[tone] ?? ""}`}
        style={bridge()}
        data-component="Badge"
        data-variant={tone}
        data-force-state={forceState}
        data-part="root"
        data-slot="label"
        variant="soft"
        size="1"
      >
        {label}
      </RadixBadge>
    </RadixShell>
  );
}
