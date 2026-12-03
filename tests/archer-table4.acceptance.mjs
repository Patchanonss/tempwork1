import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";

const headers = ["TrackingID", "Creation Date/Time", "Status", "Company"];
const rows = [
  ["M-I1", "2026-03-31", "01_Issue_Open", "Entity A"],
  ["A-I1", "2026-04-01", "07_Issue_Closed", "Entity A"],
  ["A-I2", "2026-04-02", "08_Issue_Rejected", "Entity A"],
  ["A-I3", "2026-04-03", "01_Issue_Open", "Entity A"],
  ["A-I4", "2026-04-05", "Closed", "Entity B"],
  ["A-I5", "2026-04-06", "02_Issue_In_Progress", "Entity B"],
  ["A-I6", "2026-04-30", "01_Issue_Open", null],
  ["A-C1", "2026-04-20", "18_CR_Closed", "Entity A"],
  ["N-I1", "2026-05-01", "07_Issue_Closed", "Entity B"],
];

test("Table 4 reports April company counts and shares of all April Issues", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-company-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ rows, headers }),
  });
  await page.getByLabel("Report month").selectOption("2026-04", { timeout: 5000 });
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();
  await page.getByText("View company details (Table 4)", { exact: true }).click();
  const table = page.getByRole("table", { name: /Table 4.*Company/i });
  await table.waitFor({ timeout: 5000 });

  const expected = [
    ["Entity A", 3, 2, 33.33, 1, 16.67],
    ["Entity B", 2, 1, 16.67, 1, 16.67],
    ["Unassigned", 1, 0, 0, 1, 16.67],
    ["Grand Total", 6, 3, 50, 3, 50],
  ];

  assert.equal(await table.getByRole("row").count(), expected.length + 1);
  for (const [company, ...metrics] of expected) {
    const row = table.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: company, exact: true }),
    });
    const values = (await row.getByRole("cell").allTextContents()).map((value) => value.trim());
    assert.equal(values.length, metrics.length, company);
    for (const index of [0, 1, 3]) assert.match(values[index], /^\d+$/);
    for (const index of [2, 4]) assert.match(values[index], /^\d+(\.\d+)?%$/);
    assert.deepEqual(values.map((value) => Number(value.replace(/%$/, ""))), metrics, company);
  }
});
