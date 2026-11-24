import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { chromium } from "playwright";
import { createArcherRcaFixture, rcaOracle } from "./archer-rca-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";

test("Table 8 shows its review state and the monthly report can export before any findings are approved", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-rca-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherRcaFixture(),
  });
  await page.getByLabel("Report month").selectOption(rcaOracle.period, { timeout: 5000 });

  const rca = page.getByRole("region", { name: /Table 8.*Root Cause Analysis/i });
  await rca.getByText(/no approved findings/i).waitFor({ timeout: 5000 });

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download XLSX", exact: true }).click(),
  ]);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await readFile(await download.path()));
  assert.deepEqual(workbook.worksheets.map(({ name }) => name),
    ["Table 1", "Table 2", "Table 3", "Table 4", "Table 5", "Table 6", "Table 7"],
  );
  assert.deepEqual(workbook.getWorksheet("Table 2").getRow(6).values.slice(1), ["New Opened", 8, 1]);
});
