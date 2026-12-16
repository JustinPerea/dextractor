// Badge row from Chakra UI (MIT): Chakra's Badge with our BadgeProps. Each tone
// takes its fill and text from the look file's tone class or its palette.
import { Badge as ChakraBadge } from "@chakra-ui/react";
import { ChakraShell, part } from "../shared";
import styles from "./look.module.css";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";
export type BadgeProps = {
  tone?: BadgeTone;
  label: string;
  forceState?: string;
};

const PALETTE: Record<BadgeTone, string> = { neutral: "gray", success: "green", warning: "orange", danger: "danger", info: "blue" };

export function Badge({ tone = "neutral", label, forceState }: BadgeProps) {
  return (
    <ChakraShell>
      <ChakraBadge
        className={`${styles.root} ${styles[tone] ?? ""}`}
        data-component="Badge"
        data-variant={tone}
        data-force-state={forceState}
        data-part="root"
        data-slot="label"
        variant="subtle"
        size="sm"
        colorPalette={PALETTE[tone]}
      >
        {label}
      </ChakraBadge>
    </ChakraShell>
  );
}
