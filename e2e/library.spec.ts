import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

async function backup(page: Page, names: string[], column: string) {
  const recipes = names.map((name) => ({
    version: 1,
    name,
    steps: [{ id: "1", type: "Trim", columns: [column] }],
  }));
  await page.getByLabel("Recipe JSON file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, recipes })),
  });
}

test("searching the library still exports all recipes", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await backup(page, ["Orders", "Suppliers"], "Status");
  await page.getByRole("button", { name: "Import 2 recipes" }).click();
  const search = page.getByRole("searchbox", { name: "Search saved recipes" });
  await search.fill("SUPPL");
  await expect(page.locator("article strong")).toHaveText("Suppliers");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export all recipes" }).click();
  const data = JSON.parse(readFileSync(await (await pending).path(), "utf8"));
  expect(data.recipes.map((recipe: { name: string }) => recipe.name).sort()).toEqual([
    "Orders",
    "Suppliers",
  ]);
  await search.fill("missing");
  await expect(page.getByText("No recipes match your search.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.locator("article")).toHaveCount(2);
});

test("review distinguishes repeated entries and recomputes unused suggestions", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await backup(page, ["Orders"], "Status");
  await page.getByRole("button", { name: "Save imported recipe" }).click();
  await expect(page.locator("article strong")).toHaveText("Orders");

  await backup(page, ["Orders", "Orders", "Orders"], "Date");
  const second = page.getByLabel("Conflict for Orders · backup entry 2");
  const names = page.getByLabel("Recipe name", { exact: true });
  await expect(names.nth(2)).toHaveValue("Orders (4)");
  await names.nth(2).fill("My copy");
  await page.getByRole("checkbox", { name: "Orders · backup entry 1" }).uncheck();
  await expect(names.first()).toHaveValue("Orders (2)");
  await expect(names.last()).toHaveValue("My copy");
  await second.selectOption("replace");
  await expect(page.getByRole("region", { name: "Saved rules" })).toContainText("Trim Status");
  await expect(page.getByRole("region", { name: "Incoming rules" })).toContainText("Trim Date");
  await page
    .getByRole("group", { name: /Apply to all/ })
    .getByRole("button", { name: "Replace" })
    .click();
  await expect(page.getByText("Only one entry can replace this recipe.")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Import 2 recipes" })).toBeDisabled();
  await second.selectOption("skip");
  await page.getByRole("button", { name: "Import 1 recipe" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("Requires Date");
});

test("library dialogs validate locally and broadcast changes to other tabs", async ({
  page,
  context,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const tab = await context.newPage();
  await tab.goto("/", { waitUntil: "networkidle" });
  await backup(page, ["Original", "Reserved"], "Status");
  await page.getByRole("button", { name: "Import 2 recipes" }).click();
  await expect(tab.locator("article")).toHaveCount(2);

  const original = page.locator("article").filter({ hasText: "Original" });
  const rename = original.getByRole("button", { name: "Rename" });
  const dialog = page.getByRole("dialog");
  const name = dialog.getByLabel("Recipe name");
  await rename.click();
  await name.fill(" ");
  await name.press("Enter");
  await expect(dialog.getByRole("alert")).toContainText("Enter a recipe name");
  await name.fill("Reserved");
  await name.press("Enter");
  await expect(dialog.getByRole("alert")).toContainText("unique");
  await name.press("Escape");
  await expect(rename).toBeFocused();
  await expect(page.getByRole("button", { name: "Export all recipes" })).toBeEnabled();

  const otherRename = tab
    .locator("article")
    .filter({ hasText: "Original" })
    .getByRole("button", { name: "Rename" });
  await rename.click();
  await otherRename.click();
  const otherDialog = tab.getByRole("dialog");
  await otherDialog.getByLabel("Recipe name").fill("Current");
  await otherDialog.getByRole("button", { name: "Rename" }).click();
  await expect(page.locator("article strong").filter({ hasText: "Current" })).toHaveCount(1);
  await name.fill("Stale");
  await name.press("Enter");
  await expect(dialog.getByRole("alert")).toContainText("changed or was deleted");
  await name.press("Escape");

  await page
    .locator("article")
    .filter({ hasText: "Current" })
    .getByRole("button", { name: "Delete" })
    .click();
  await page.keyboard.press("Escape");
  await expect(tab.locator("article")).toHaveCount(2);
  await page
    .locator("article")
    .filter({ hasText: "Current" })
    .getByRole("button", { name: "Delete" })
    .click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(tab.locator("article strong")).toHaveText(["Reserved"]);
});

test("deleting a recipe while another tab edits it preserves the draft", async ({
  page,
  context,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await backup(page, ["Orders"], "Status");
  await page.getByRole("button", { name: "Save imported recipe" }).click();
  await page.getByRole("button", { name: "Replay", exact: true }).click();
  await page.locator("input[accept*='.csv']").setInputFiles({
    name: "orders.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Status\nOpen"),
  });
  await page.getByRole("button", { name: "Edit steps" }).click();
  const tab = await context.newPage();
  await tab.goto("/", { waitUntil: "networkidle" });
  await tab.getByRole("button", { name: "Delete", exact: true }).click();
  await tab.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(tab.locator("article")).toHaveCount(0);

  await page.getByRole("button", { name: "Save recipe", exact: true }).click();
  const update = page.getByRole("checkbox", { name: "Update original · Orders" });
  await update.check();
  await page.getByRole("button", { name: "Update original", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("changed or was deleted");
  await update.uncheck();
  await page.getByRole("button", { name: "Save as copy" }).click();
  await expect(tab.locator("article strong")).toHaveText("Orders copy");
});
