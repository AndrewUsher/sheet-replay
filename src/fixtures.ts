import { readFileSync } from "node:fs";
import type { Recipe } from "./engine";
import { parseCSV } from "./csv";
export const fixture = (name: string) =>
  parseCSV(readFileSync("docs/demo/" + name + ".csv", "utf8"));
export const orders: Recipe = {
  name: "Supplier orders",
  id: "demo",
  version: 1,
  updated: 1,
  steps: [
    { id: "1", type: "Exclude", column: "Status", value: "Cancelled" },
    { id: "2", type: "Remove", columns: ["Internal ID", "Agent", "Notes"] },
    { id: "3", type: "Trim", columns: ["Customer Name"] },
    {
      id: "4",
      type: "Split",
      column: "Customer Name",
      delimiter: " ",
      left: "First name",
      right: "Last name",
    },
    { id: "5", type: "Rename", column: "Order Date", to: "Ordered on" },
    { id: "6", type: "Date", column: "Ordered on", format: "DD/MM/YYYY" },
    {
      id: "7",
      type: "Reorder",
      columns: ["Order ID", "First name", "Last name", "Ordered on", "Status"],
    },
  ],
};
