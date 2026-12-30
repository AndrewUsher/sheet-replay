import { expect, test } from "@playwright/test";

test("page warning details and track a source record across comparisons", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const steps = [
    { id: "1", type: "Exclude", column: "Status", value: "Cancelled" },
    { id: "2", type: "Date", column: "Date", format: "DD/MM/YYYY" },
    { id: "3", type: "Date", column: "Date", format: "YYYY-MM-DD" },
  ];
  await page.getByLabel("Recipe JSON file").setInputFiles({
    name: "review.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ name: "Review dates", version: 1, steps })),
  });
  await button("Save imported recipe").click();
  await button("Replay").click();
  const data = Array.from(
    { length: 60 },
    (_, index) => `bad,${index === 50 ? "Cancelled" : "Open"}`,
  );
  await page.locator("input[accept*='.csv']").setInputFiles({
    name: "dates.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Date,Status\n" + data.join("\n")),
  });
  await expect(page.getByText("Review 118 warnings")).toBeVisible();
  await button("Before").click();
  await button("Next").click();
  await expect(page.getByRole("rowheader", { name: "52 · Excluded" })).toBeVisible();
  await button("After").click();
  await expect(page.getByText("Record 52 was excluded. Choose Before to see it.")).toBeVisible();
  await button("Before").click();
  await expect(page.getByRole("rowheader", { name: "52 · Excluded" })).toBeVisible();

  await page.getByLabel("Filter warnings by step").selectOption("3");
  await expect(
    page.getByText("Step 3 · Convert Date from YYYY-MM-DD to ISO").first(),
  ).toBeVisible();
  await button("Next warnings").click();
  await button("Next warnings").click();
  await button("Show record 61").click();
  await expect(page.getByRole("row", { name: /61 bad Open/ })).toBeFocused();
  await button("After").click();
  await expect(page.getByRole("rowheader", { name: "61", exact: true })).toBeVisible();
});
