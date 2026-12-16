// Button stories for the Storybook sample kit (MIT). The grid mounts the Rest
// story through the generic Storybook adapter: StoryRow composes this module
// with Storybook's portable stories API and passes the row's props as args
// (className, classNames and forceState included).
import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../kit/Button";
import "../kit/kit.css";

const meta = {
  title: "Kit/Button",
  component: Button,
  args: { tone: "primary", size: "md", label: "Button" },
  render: (args) => <Button {...args} loading={args.loading || args.forceState === "loading"} />,
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const Loading: Story = { args: { label: "Saving" } };
