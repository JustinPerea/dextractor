declare module "*.module.css" {
  const classes: Record<string, string>;
  export default classes;
}

declare module "*.css";

// Vite's glob import (the Storybook adapter loads every story module with it).
interface ImportMeta {
  glob(pattern: string | string[], options?: { eager?: boolean }): Record<string, unknown>;
}
