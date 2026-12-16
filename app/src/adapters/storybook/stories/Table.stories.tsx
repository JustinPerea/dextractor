// Table stories for the Storybook sample kit (MIT).
import type { Meta, StoryObj } from "@storybook/react";
import { Table } from "../kit/Table";
import "../kit/kit.css";

const rows = [
  { id: "1", customer: "Ada Lovelace", status: "Paid", tone: "success" as const, amount: "$120.00", selected: true },
  { id: "2", customer: "Grace Hopper", status: "Pending", tone: "warning" as const, amount: "$113.00" },
  { id: "3", customer: "Alan Turing", status: "Failed", tone: "danger" as const, amount: "$106.00" },
];

const meta = {
  title: "Kit/Table",
  component: Table,
  args: { caption: "Orders", rows, selectable: true },
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rest: Story = {};
export const Plain: Story = { args: { selectable: false } };
