import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseCSV } from "../src/csv";

async function createRecipe(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("input[type=file]").setInputFiles("docs/demo/monday-1.csv");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Cancelled");
  await click("Apply");
  await click("Internal ID");
  await click("Remove");
  for (const name of ["Agent", "Notes"]) await page.getByRole("checkbox", { name }).check();
  await click("Apply");
  for (const action of ["Trim", "Split"]) {
    await click("Customer Name");
    await click(action);
    await click("Apply");
  }
  await click("Order Date");
  await page.getByLabel("New name").fill("Ordered on");
  await click("Apply");
  await click("Ordered on");
  await click("Format date");
  await page.getByLabel("Input format").selectOption("DD/MM/YYYY");
  await click("Apply");
  await click("Save column order");
  await click("Apply");
  await expect(page.getByRole("row")).toHaveCount(3);
  await click("Save recipe");
  await page.getByLabel("Recipe name").fill("Supplier orders");
  await click("Save locally");
  await expect(page.getByText("Saved Supplier orders")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Supplier orders", { exact: true })).toBeVisible();
  await expect(page.getByText("Lovelace")).toHaveCount(0);
  await click("Replay");
}
test("one recipe cleans both Mondays", async ({ page }) => {
  await createRecipe(page);
  await page.locator("input[type=file]").setInputFiles("docs/demo/monday-2.csv");
  await expect(page.getByText(/Record 3 · Ordered on · TBC/)).toBeVisible();
  await page.getByRole("button", { name: "Before" }).click();
  await expect(page.getByText("4 · Excluded")).toBeVisible();
  await page.getByRole("button", { name: "After" }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download with warnings" }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("monday-2-cleaned.csv");
  expect(parseCSV(readFileSync(await file.path(), "utf8"))).toEqual(
    parseCSV(readFileSync("docs/demo/expected.csv", "utf8")),
  );
});
