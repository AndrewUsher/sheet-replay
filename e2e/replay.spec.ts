import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseCSV } from "../src/csv";

async function createRecipe(page: Page) {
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

test("customer data stays in memory and offline", async ({ page, context }) => {
  const marker = crypto.randomUUID();
  const requests: { url: string; body: string | null }[] = [];
  page.on("request", (req) => requests.push({ url: req.url(), body: req.postData() }));
  await page.goto("/", { waitUntil: "networkidle" });
  const choose = () =>
    page.locator("input[accept*='.csv']").setInputFiles({
      name: "private.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Customer,Status\n" + marker + ",Open\nExample,Cancelled"),
    });
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await context.setOffline(true);
  await choose();
  await click("Cancelled");
  await click("Apply");
  await click("Save recipe");
  await page.getByLabel("Recipe name").fill("Local only");
  await click("Save locally");
  await expect(page.getByText("Saved Local only")).toBeVisible();
  await click("Close file");
  await click("Replay");
  await choose();
  const download = page.waitForEvent("download");
  await click("Download CSV");
  expect(readFileSync(await (await download).path(), "utf8")).toContain(marker);
  await click("Close file");
  await page.getByText("Export recipe").click();
  const json = page.waitForEvent("download");
  await click("Download JSON");
  const exported = JSON.parse(readFileSync(await (await json).path(), "utf8"));
  expect(Object.keys(exported).sort()).toEqual(["name", "sourceHeaders", "steps", "version"]);
  expect(JSON.stringify(exported)).not.toContain(marker);
  const js = page.waitForEvent("download");
  await click("Download JavaScript");
  expect(readFileSync(await (await js).path(), "utf8")).not.toContain(marker);
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText("Local only", { exact: true })).toBeVisible();
  await expect(page.getByText(marker)).toHaveCount(0);
  expect(JSON.stringify(requests)).not.toContain(marker);
  for (const request of requests)
    expect(new URL(request.url).origin).toBe(new URL(page.url()).origin);
  expect(JSON.stringify(await context.storageState({ indexedDB: true }))).not.toContain(marker);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(marker);
});

test("blocked runs allow retry and all-cancelled results export headers only", async ({ page }) => {
  await createRecipe(page);
  const second = readFileSync("docs/demo/monday-2.csv", "utf8");
  const upload = (data: string) =>
    page
      .locator("input[accept*='.csv']")
      .setInputFiles({ name: "changed.csv", mimeType: "text/csv", buffer: Buffer.from(data) });
  const retry = () => page.getByRole("button", { name: "Choose another file" }).click();
  await upload(second);
  await expect(page.getByRole("button", { name: "Download with warnings" })).toBeVisible();
  for (const [data, reason] of [
    [second.replace("Order Date", "Date"), "Missing column Order Date"],
    [
      second
        .trim()
        .split("\n")
        .map((line, i) => line + (i ? ",x" : ",Last name"))
        .join("\n"),
      "Duplicate column Last name",
    ],
  ]) {
    await retry();
    await upload(data);
    await expect(page.getByRole("alert")).toContainText(reason);
    await expect(page.getByRole("button", { name: /Download/ })).toHaveCount(0);
  }
  await retry();
  await upload(second.replaceAll("Open", "Cancelled"));
  await expect(page.getByText(/excluded the last rows/)).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download headers only" }).click();
  const csv = readFileSync(await (await pending).path(), "utf8");
  expect(csv).toBe(readFileSync("docs/demo/expected.csv", "utf8").split("\n")[0]);
});

test("closing the rule dialog respects the next keyboard action", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Try sample").press("Enter");
  await button("Status").press("Enter");
  await page.keyboard.press("Escape");
  await expect(button("Status")).toBeFocused();
  await button("Cancelled").press("Enter");
  await button("Apply").press("Enter");
  await button("Save recipe").press("Enter");
  const field = page.getByLabel("Recipe name");
  await field.pressSequentially("Orders");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Orders");
});

test("share JSON across browser profiles without overwriting another recipe", async ({
  page,
  browser,
}) => {
  await createRecipe(page);
  await page.getByText("Cancel replay").click();
  await page.getByText("Export recipe").click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("Supplier orders.json");
  const other = await browser.newPage();
  try {
    await other.goto(page.url(), { waitUntil: "networkidle" });
    const click = (name: string) => other.getByRole("button", { name, exact: true }).click();
    const upload = async (buffer: Buffer) => {
      const chooser = other.waitForEvent("filechooser");
      await click("Import recipe");
      await (await chooser).setFiles({ name: "shared.json", mimeType: "application/json", buffer });
    };
    await upload(Buffer.from("broken"));
    await expect(other.getByRole("alert")).toContainText("valid SheetReplay JSON");
    const data = readFileSync(await file.path());
    await upload(data);
    await click("Save imported recipe");
    await expect(other.getByText("Imported Supplier orders")).toBeVisible();
    await upload(data);
    await expect(other.getByLabel("Recipe name")).toHaveValue("Supplier orders (2)");
    await click("Save imported recipe");
    await expect(other.locator("article")).toHaveCount(2);
    await other.reload();
    await other
      .locator("article")
      .filter({ hasText: "Supplier orders (2)" })
      .getByText("Replay", { exact: true })
      .click();
    await other.locator("input[accept*='.csv']").setInputFiles("docs/demo/monday-2.csv");
    await expect(other.getByText(/Record 3 · Ordered on · TBC/)).toBeVisible();
  } finally {
    await other.close();
  }
});

test("bulk backup restores independent copies and rolls back concurrent conflicts", async ({
  page,
  browser,
}) => {
  await createRecipe(page);
  await page.getByText("Cancel replay").click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await page.getByRole("dialog").getByLabel("Recipe name").fill("Weekly");
  await page.getByRole("dialog").getByRole("button", { name: "Duplicate" }).click();
  await expect(page.locator("article")).toHaveCount(2);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export all recipes" }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("sheet-replay-recipes.json");
  const backup = readFileSync(await file.path());
  const data = JSON.parse(backup.toString());
  expect(data.recipes).toHaveLength(2);
  const context = await browser.newContext();
  const other = await context.newPage();
  try {
    await other.goto(page.url(), { waitUntil: "networkidle" });
    const click = (name: string) => other.getByRole("button", { name, exact: true }).click();
    const upload = (buffer: Buffer) =>
      other
        .getByLabel("Recipe JSON file")
        .setInputFiles({ name: "library.json", mimeType: "application/json", buffer });
    await upload(Buffer.from(JSON.stringify({ ...data, recipes: [data.recipes[0], null] })));
    await expect(other.getByRole("alert")).toContainText("Recipe 2");
    await expect(other.locator("article")).toHaveCount(0);
    await upload(backup);
    await click("Import 2 recipes");
    await expect(other.getByText("Imported 2 recipes")).toBeVisible();
    await other.reload();
    await expect(other.locator("article")).toHaveCount(2);
    await upload(backup);
    const inputs = other.getByLabel("Recipe name");
    await expect(inputs.first()).toHaveValue(data.recipes[0].name + " (2)");
    await inputs.last().fill("Conflict");
    const tab = await other.context().newPage();
    await tab.goto(page.url(), { waitUntil: "networkidle" });
    await tab.getByRole("button", { name: "Duplicate" }).first().click();
    await tab.getByRole("dialog").getByLabel("Recipe name").fill("Conflict");
    await tab.getByRole("dialog").getByRole("button", { name: "Duplicate" }).click();
    await expect(tab.locator("article")).toHaveCount(3);
    await expect(other.getByRole("alert")).toContainText("unique");
    await expect(other.getByRole("button", { name: "Import 2 recipes" })).toBeDisabled();
    await other.reload();
    await expect(other.locator("article")).toHaveCount(3);
    await expect(other.getByText(data.recipes[0].name + " (2)", { exact: true })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

async function uploadRecipes(page: Page, names: string[], column = "Status") {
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
test("choose individual recipes from a backup", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await uploadRecipes(page, ["Orders", "Invoices", "Clients"]);
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Clear selection");
  await expect(page.getByRole("button", { name: "Import 0 recipes" })).toBeDisabled();
  await click("Select all");
  await page.getByRole("checkbox", { name: "Invoices" }).uncheck();
  await click("Import 2 recipes");
  await expect(page.locator("article")).toHaveCount(2);
  await page.reload();
  await expect(page.locator("article")).toHaveCount(2);
  expect((await page.locator("article strong").allTextContents()).sort()).toEqual([
    "Clients",
    "Orders",
  ]);
});

test("mix skip, replace, keep both and unchecked recipes in one import", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const names = ["Orders", "Clients", "Invoices"];
  await uploadRecipes(page, names);
  await click("Import 3 recipes");
  await expect(page.locator("article")).toHaveCount(3);
  await uploadRecipes(page, [...names, "Unchecked", "New"], "Date");
  await page.getByRole("checkbox", { name: "Unchecked" }).uncheck();
  await page.getByLabel("Conflict for Orders").selectOption({ label: "Skip" });
  await page.getByLabel("Conflict for Clients").selectOption({ label: "Replace" });
  await expect(page.getByLabel("Conflict for Invoices")).toHaveValue("keep");
  await expect(page.getByText("2 new · 1 to replace · 2 skipped")).toBeVisible();
  await click("Import 3 recipes");
  await expect(page.locator("article")).toHaveCount(5);
  await page.reload();
  for (const [name, column] of [
    ["Orders", "Status"],
    ["Clients", "Date"],
    ["Invoices", "Status"],
    ["Invoices (2)", "Date"],
    ["New", "Date"],
  ]) {
    await expect(
      page.locator("article").filter({ has: page.getByText(name, { exact: true }) }),
    ).toContainText("Requires " + column);
  }
  await expect(page.locator("article")).toHaveCount(5);
});

test("changing a replacement target in another tab rolls back new entries", async ({
  page,
  context,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await uploadRecipes(page, ["Original"]);
  await page.getByText("Save imported recipe").click();
  await expect(page.locator("article")).toHaveCount(1);
  await uploadRecipes(page, ["New", "Original"], "Date");
  await page.getByLabel("Conflict for Original").selectOption("replace");
  const tab = await context.newPage();
  await tab.goto(page.url(), { waitUntil: "networkidle" });
  await tab.getByRole("button", { name: "Rename" }).click();
  await tab.getByRole("dialog").getByLabel("Recipe name").fill("Renamed");
  await tab.getByRole("dialog").getByRole("button", { name: "Rename" }).click();
  await expect(tab.locator("article strong")).toHaveText("Renamed");
  await page.getByText("Import 2 recipes").click();
  await expect(page.getByRole("alert")).toContainText("Nothing was imported");
  await page.reload();
  await expect(page.locator("article strong")).toHaveText("Renamed");
});

test("apply one choice to all selected conflicts and override individual recipes", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const names = ["Orders", "Clients", "Invoices"];
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const group = page.getByRole("group", { name: /Apply to all/ });
  await uploadRecipes(page, names);
  await expect(group).toHaveCount(0);
  await click("Import 3 recipes");
  await expect(page.locator("article")).toHaveCount(3);
  await uploadRecipes(page, [...names, "New"], "Date");
  const invoices = page.getByRole("checkbox", { name: "Invoices" });
  await invoices.uncheck();
  await expect(group).toHaveAccessibleName("Apply to all 2 selected conflicts");
  await click("Skip");
  await expect(page.getByText("1 new · 0 to replace · 3 skipped")).toBeVisible();
  await click("Keep both");
  await expect(page.getByText("3 new · 0 to replace · 1 skipped")).toBeVisible();
  await click("Replace");
  await expect(page.getByText("1 new · 2 to replace · 1 skipped")).toBeVisible();
  await invoices.check();
  await expect(page.getByLabel("Conflict for Invoices")).toHaveValue("keep");
  await expect(group.locator('[aria-pressed="true"]')).toHaveCount(0);
  await page.getByLabel("Conflict for Orders").selectOption("skip");
  await click("Import 3 recipes");
  await expect(page.locator("article")).toHaveCount(5);
  await page.reload();
  for (const [name, column] of [
    ["Orders", "Status"],
    ["Clients", "Date"],
    ["Invoices", "Status"],
    ["Invoices (2)", "Date"],
    ["New", "Date"],
  ]) {
    await expect(
      page.locator("article").filter({ has: page.getByText(name, { exact: true }) }),
    ).toContainText("Requires " + column);
  }
});
