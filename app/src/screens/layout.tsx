// Layout primitives (piece 6). Screens may import only library parts and these
// three primitives; the static check enforces it.
import type { ReactNode } from "react";
import styles from "./layout.module.css";

export function Stack({ children, gap = "md" }: { children: ReactNode; gap?: "sm" | "md" | "lg" }) {
  return <div className={`${styles.stack} ${styles[gap]}`}>{children}</div>;
}

export function Cluster({ children, gap = "md" }: { children: ReactNode; gap?: "sm" | "md" | "lg" }) {
  return <div className={`${styles.cluster} ${styles[gap]}`}>{children}</div>;
}

export function Grid({ children, min = "md" }: { children: ReactNode; min?: "sm" | "md" | "lg" }) {
  return <div className={`${styles.grid} ${styles[min]}`}>{children}</div>;
}
