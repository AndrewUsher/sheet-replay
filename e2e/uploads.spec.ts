import { readFileSync } from "node:fs";
import { parseCSV } from "../src/csv";
import { expect, test, type Page } from "@playwright/test";

function upload(page: Page, name: string, data: string | Buffer) {
  return page.locator("input[accept*='.csv']").setInputFiles({
    name,
    mimeType: "text/csv",
    buffer: Buffer.isBuffer(data) ? data : Buffer.from(data),
  });
}

test("a newer CSV wins and a pending read remains cancellable", async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      postMessage(payload: { file: File }) {
        if (payload.file.name === "slow.csv") {
          window.addEventListener("finish-slow-read", () => super.postMessage(payload), {
            once: true,
          });
        } else super.postMessage(payload);
      }
    };
  });
  await page.goto("/", { waitUntil: "networkidle" });
  const large = "ID\n" + Array.from({ length: 25_000 }, (_, index) => index).join("\n");
  await upload(page, "slow.csv", large);
  await expect(page.getByText("Reading slow.csv…")).toBeVisible();
  await upload(page, "latest.csv", "ID\n0001");
  await expect(page.getByRole("heading", { name: "latest.csv" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-slow-read")));
  await expect(page.getByRole("heading", { name: "latest.csv" })).toBeVisible();
  await page.getByRole("button", { name: "Close file" }).click();
  await upload(page, "slow.csv", large);
  await page.getByRole("button", { name: "Cancel file read" }).click();
  await expect(page.getByText("Reading slow.csv…")).toHaveCount(0);
  await upload(page, "retry.csv", "ID\n0002");
  await expect(page.getByRole("heading", { name: "retry.csv" })).toBeVisible();
});

test("upload diagnoses invalid encoding and multiple dropped files", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await upload(page, "legacy.csv", Buffer.from([0xff, 0x80]));
  await expect(page.getByRole("alert")).toContainText("Save it as a UTF-8 CSV");
  await page.getByRole("region", { name: "Open CSV" }).evaluate((zone) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(["A\n1"], "first.csv"));
    dataTransfer.items.add(new File(["A\n2"], "second.csv"));
    zone.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
  });
  await expect(page.getByRole("alert")).toContainText("Drop one CSV at a time");
  await page.getByLabel("Delimiter").selectOption(";");
  await upload(page, "semicolon.csv", 'ID;Note\n0001;"first; second"');
  await expect(page.getByRole("button", { name: "first; second" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("spreadsheet-safe download escapes values while exact download preserves them", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await upload(page, "formulas.csv", "=Header,Text\n=1+1,ordinary");
  await page.getByRole("button", { name: "Save column order" }).click();
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  async function download(label: string) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: label, exact: true }).click();
    return parseCSV(readFileSync(await (await pending).path(), "utf8"));
  }
  const exact = await download("Download CSV");
  expect(exact.headers).toEqual(["=Header", "Text"]);
  expect(exact.rows).toEqual([["=1+1", "ordinary"]]);
  await page.getByText("CSV download options", { exact: true }).click();
  const safe = await download("Download spreadsheet-safe CSV");
  expect(safe.headers).toEqual(["'=Header", "Text"]);
  expect(safe.rows).toEqual([["'=1+1", "ordinary"]]);
});
