import { expect, test } from "@playwright/test";

test("inspect and repair warnings, then apply a saved recipe to the open file", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByLabel("Recipe JSON file").setInputFiles({
    name: "trim.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        name: "Trim dates",
        version: 1,
        steps: [{ id: "1", type: "Trim", columns: ["Date"] }],
      }),
    ),
  });
  await button("Save imported recipe").click();
  await expect(page.getByText("Imported Trim dates")).toBeVisible();

  await page.locator("input[accept*='.csv']").setInputFiles({
    name: "dates.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Date\nbad\n13/01/2026"),
  });
  await button("Date").click();
  await button("Format date").click();
  await button("Apply").click();
  await expect(button("Download with warnings")).toBeVisible();
  await button("Inspect step 1").click();
  const modal = page.getByRole("dialog", { name: "Inspect step" });
  await expect(modal.getByText("13/01/2026", { exact: true })).toBeVisible();
  await expect(modal.getByText("2026-01-13", { exact: true })).toBeVisible();
  await button("Close inspection").click();
  await button("Show record 2").click();
  await expect(page.getByRole("row", { name: /2 bad/ })).toBeFocused();
  await button("Back to cleaned preview").click();
  await button("Undo").click();
  await expect(button("Download with warnings")).toHaveCount(0);
  await button("Redo").click();
  await expect(button("Download with warnings")).toBeVisible();

  await button("Delete").click();
  const apply = button("Apply to open CSV");
  page.once("dialog", (dialog) => dialog.dismiss());
  await apply.click();
  await expect(button("Undo")).toBeEnabled();
  page.once("dialog", (dialog) => dialog.accept());
  await apply.click();
  await expect(page.getByRole("heading", { name: "dates.csv" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Trim dates · Replay results/ })).toBeVisible();
});
