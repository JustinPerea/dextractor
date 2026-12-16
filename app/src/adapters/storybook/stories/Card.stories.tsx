// Card stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { Card } from "../kit/Card";
import "../kit/kit.css";

const meta = {
  title: "Kit/Card",
  component: Card,
  args: { title: "Card title", children: "Card body text." },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
