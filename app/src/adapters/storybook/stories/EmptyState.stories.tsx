// EmptyState stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { EmptyState } from "../kit/EmptyState";
import "../kit/kit.css";

const meta = {
  title: "Kit/EmptyState",
  component: EmptyState,
  args: { title: "No orders yet", body: "Orders you create will show up here.", actionLabel: "Create an order" },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
