// TextField stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { TextField } from "../kit/TextField";
import "../kit/kit.css";

const meta = {
  title: "Kit/TextField",
  component: TextField,
  args: { label: "Email", value: "", placeholder: "you@example.com" },
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const WithError: Story = { args: { label: "Email", value: "not-an-email", error: "Enter a valid email address." } };
