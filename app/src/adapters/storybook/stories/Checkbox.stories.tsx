// Checkbox stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { Checkbox } from "../kit/Checkbox";
import "../kit/kit.css";

const meta = {
  title: "Kit/Checkbox",
  component: Checkbox,
  args: { label: "Accept the terms" },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const WithDescription: Story = { args: { label: "Email me receipts", description: "You can change this later." } };
