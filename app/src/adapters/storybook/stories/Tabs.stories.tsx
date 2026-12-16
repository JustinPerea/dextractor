// Tabs stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { Tabs } from "../kit/Tabs";
import "../kit/kit.css";

const meta = {
  title: "Kit/Tabs",
  component: Tabs,
  args: { label: "Order status", items: [{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "paid", label: "Paid" }], value: "all" },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const SecondSelected: Story = { args: { value: "open" } };
