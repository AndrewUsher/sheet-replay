import { expect, type Page } from "@playwright/test";
export async function createRecipe(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("input[accept*='.csv']").setInputFiles("docs/demo/monday-1.csv");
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
