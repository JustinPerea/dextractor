// storybook-kit Tabs: a tablist of buttons in plain CSS.
export type KitTabsProps = {
  items: { value: string; label: string }[];
  value?: string;
  label: string;
  forceState?: string;
  className?: string;
  classNames?: Record<string, string | undefined>;
  [key: `data-${string}`]: unknown;
};

export function Tabs({ items, value, label, forceState, className, classNames, ...rest }: KitTabsProps) {
  const selected = value ?? items[0]?.value;
  return (
    <div className={["kit-tabs", className].filter(Boolean).join(" ")} data-force-state={forceState} {...rest}>
      <div role="tablist" aria-label={label} className={["kit-tabs__list", classNames?.list].filter(Boolean).join(" ")}>
        {items.map((i) => (
          <button
            key={i.value}
            type="button"
            role="tab"
            aria-selected={i.value === selected}
            data-selected={i.value === selected ? "" : undefined}
            className={["kit-tabs__tab", classNames?.tab].filter(Boolean).join(" ")}
          >
            {i.label}
          </button>
        ))}
      </div>
    </div>
  );
}
