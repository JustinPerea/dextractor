// Select stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { Select } from "../kit/Select";
import "../kit/kit.css";

const meta = {
  title: "Kit/Select",
  component: Select,
  args: { label: "Status", options: [{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "paid", label: "Paid" }], value: "all" },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const Disabled: Story = { args: { forceState: "disabled" } };
