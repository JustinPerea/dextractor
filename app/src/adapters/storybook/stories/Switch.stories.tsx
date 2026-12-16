// Switch stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { Switch } from "../kit/Switch";
import "../kit/kit.css";

const meta = {
  title: "Kit/Switch",
  component: Switch,
  args: { label: "Product updates" },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const Checked: Story = { args: { checked: true } };
