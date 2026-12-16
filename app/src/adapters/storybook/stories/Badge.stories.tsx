// Badge stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "../kit/Badge";
import "../kit/kit.css";

const meta = {
  title: "Kit/Badge",
  component: Badge,
  args: { tone: "neutral", label: "Badge" },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const Success: Story = { args: { tone: "success", label: "Paid" } };
