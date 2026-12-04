import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";

const headers = ["TrackingID", "Creation Date/Time", "Status", "Defect Type"];
const rows = [
  ["M-I1", "2026-03-31", "01_Issue_Open", "01_Code/ Enhancement"],
  ["A-I1", "2026-04-01", "07_Issue_Closed", "01_Code/ Enhancement"],
  ["A-I2", "2026-04-02", "01_Issue_Open", 1],
  ["A-I3", "2026-04-03", "08_Issue_Rejected", "02_Configuration"],
  ["A-I4", "2026-04-04", "02_Issue_In_Progress", " 02_configuration "],
  ["A-I5", "2026-04-05", "Closed", "10"],
  ["A-I6", "2026-04-20", "01_Issue_Open", null],
  ["A-I7", "2026-04-21", "01_Issue_Open", "99_Unknown Type"],
  ["A-I8", "2026-04-22", "01_Issue_Open", "15_Change Request"],
  ["A-C1", "2026-04-23", "18_CR_Closed", "01_Code/ Enhancement"],
  ["A-C2", "2026-04-24", "10_CR_Open", "15_Change Request"],
  ["N-I1", "2026-05-01", "07_Issue_Closed", "02_Configuration"],
];

test("Table 6 groups April Issues by Defect Type and uses all April Issues for percentages", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-defect-type-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ rows, headers }),
  });
  await page.getByLabel("Report month").selectOption("2026-04", { timeout: 5000 });
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Defect Type", exact: true }).click();
  await page.getByText("View defect type details", { exact: true }).click();
  const table = page.getByRole("table", { name: /Issue status by defect type/i });
  await table.waitFor({ timeout: 5000 });

  const labels = await table.getByRole("rowheader").allTextContents();
  assert.equal(labels.length, 18, "17 report categories and Grand Total");
  assert.equal(new Set(labels).size, labels.length);
  assert.ok(!labels.some((label) => /Change Request/i.test(label)));

  const expected = [
    ["01_Code/ Enhancement", 1, 12.5, 1, 12.5],
    ["02_Configuration", 1, 12.5, 1, 12.5],
    ["10_New Requirement", 1, 12.5, 0, 0],
    ["18_Data Feed Fault External", 0, 0, 0, 0],
    ["Grand Total", 3, 37.5, 2, 25],
  ];

  for (const [type, ...metrics] of expected) {
    const row = table.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: type, exact: true }),
    });
    const values = (await row.getByRole("cell").allTextContents()).map((value) => value.trim());
    assert.equal(values.length, metrics.length, type);
    for (const index of [0, 2]) assert.match(values[index], /^\d+$/);
    for (const index of [1, 3]) assert.match(values[index], /^\d+(\.\d+)?%$/);
    assert.deepEqual(values.map((value) => Number(value.replace(/%$/, ""))), metrics, type);
  }

  const section = page.getByRole("region", { name: /Issue status by defect type/i });
  await section.getByText(/\b3 issues\b.*\bdefect type\b/i).waitFor({ timeout: 5000 });
});
