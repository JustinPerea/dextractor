// The generic Storybook adapter runtime: one StoryRow component for every row,
// driven by adapter.json's `stories` map. It composes the story module with
// Storybook's portable stories API (composeStories from @storybook/react) and
// renders the mapped story with the row's props as args. The look file's
// classes reach the library through the same args: `className` is the root
// (styles.root) and `classNames` holds the other part classes, which the story
// forwards to its component.
import type { ComponentType } from "react";
import { composeStories } from "@storybook/react";
import kitManifest from "./adapter.json";
import customManifest from "./adapter.custom.json";

export type StoryRowProps = Record<string, unknown> & {
  forceState?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
};

type StoryConfig = { file: string; export: string };

// Vite loads every story module at build time: the bundled sample kit's
// stories under stories/, and a team's own stories folder copied into
// app/src/storybook/ by `npm run adapter -- storybook <dir>`. The custom
// manifest (adapter.custom.json) wins when it maps any row; otherwise the
// bundled kit's adapter.json does.
type Manifest = { rows?: Record<string, string>; stories?: Record<string, StoryConfig> };
const CUSTOM = customManifest as Manifest;
const MANIFEST = CUSTOM.rows && Object.keys(CUSTOM.rows).length ? CUSTOM : (kitManifest as Manifest);
const MODULES = import.meta.glob(["./stories/*.stories.tsx", "../../storybook/**/*.stories.tsx"], { eager: true }) as Record<string, Record<string, unknown>>;
const STORIES = (MANIFEST.stories ?? {}) as Record<string, StoryConfig>;
const cache = new Map<string, ComponentType<Record<string, unknown>> | null>();

function storyFor(row: string): ComponentType<Record<string, unknown>> | null {
  if (cache.has(row)) return cache.get(row)!;
  const cfg = STORIES[row];
  const key = cfg ? (cfg.file.startsWith("../../storybook/") ? cfg.file : `./${cfg.file.replace(/^\.\//, "")}`) : "";
  const mod = cfg ? MODULES[key] : undefined;
  let found: ComponentType<Record<string, unknown>> | null = null;
  if (cfg && mod) {
    const composed = composeStories(mod as never) as unknown as Record<string, ComponentType<Record<string, unknown>>>;
    found = composed[cfg.export] ?? null;
  }
  cache.set(row, found);
  return found;
}

export function StoryRow({ row, rootClass, parts, ...props }: { row: string; rootClass?: string; parts?: Record<string, string | undefined> } & StoryRowProps) {
  const Story = storyFor(row);
  if (!Story) return <span data-part="missing" data-component={row}>Storybook story for {row} not found</span>;
  // The row's marks ride in the args and land on the library's own root
  // element (the kit spreads extra props onto its root), so the look file's
  // .root class, the probe's data-component and G5's invariant capture all
  // name the library element itself, not a wrapper.
  const variant = [props.tone, props.size].filter(Boolean).join("-") || "default";
  const args: Record<string, unknown> = {
    ...props,
    className: rootClass,
    ...(parts ? { classNames: parts } : {}),
    "data-component": row,
    "data-variant": variant,
    "data-force-state": props.forceState,
  };
  return <Story {...args} />;
}
