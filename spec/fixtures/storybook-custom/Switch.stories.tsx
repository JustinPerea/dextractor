// A bring-your-own Storybook story for the Switch row: rc-switch 4.1.0 (MIT),
// a real package with plain CSS classes. Drop a folder like this one in with
//   npm run adapter -- storybook spec/fixtures/storybook-custom
// then mount it with `npm run adapter -- mount storybook`. The story accepts
// the row's props as args (className is the look file's .root) and forwards
// them to rc-switch; no adapter module is written.
import type { Meta, StoryObj } from "@storybook/react";
import RcSwitch from "rc-switch";
import "rc-switch/assets/index.css";

type SwitchArgs = { label: string; checked?: boolean; disabled?: boolean; forceState?: string; id?: string; className?: string };

function StorySwitch({ label, checked, disabled, forceState, id, className }: SwitchArgs) {
  return (
    <label className={className} data-force-state={forceState} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <RcSwitch id={id} defaultChecked={checked} disabled={disabled || forceState === "disabled"} aria-label={label} />
      <span>{label}</span>
    </label>
  );
}

const meta = {
  title: "Kit/Switch",
  component: StorySwitch,
  args: { label: "Product updates" },
} satisfies Meta<typeof StorySwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
