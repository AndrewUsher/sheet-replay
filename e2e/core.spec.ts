import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

import { parseCSV } from "../src/csv";

import { createRecipe } from "./createRecipe";

test("one recipe cleans both Mondays", async ({ page }) => {
  await createRecipe(page);
  await page.locator("input[accept*='.csv']").setInputFiles("docs/demo/monday-2.csv");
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
