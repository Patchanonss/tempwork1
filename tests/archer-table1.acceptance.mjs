import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";
const rows = [
  ["M-I1", "2026-03-31 23:59:59", "01_Issue_Open"],
  ["M-C1", "2026-03-31 23:59:59", "10_CR_Open"],
  ["A-I1", "2026-04-01 00:00:00", "01_Issue_Open"],
  ["A-I2", "2026-04-05 09:00:00", "07_Issue_Closed"],
  ["A-I3", "2026-04-30 23:59:59", "08_Issue_Rejected"],
  ["A-C1", "2026-04-02 09:00:00", "10_cr_open"],
  ["A-C2", "2026-04-03 09:00:00", "21_CR_Rejected"],
  ["N-C1", "2026-05-01 00:00:00", "10_CR_Open"],
];

test("Table 1 counts Issues and CRs opened in the selected month and agrees with Table 2", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-period-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ rows }),
  });
  const month = page.getByLabel("Report month");

  for (const [period, label, expected] of [
    ["2026-04", "April 2026", ["3", "2"]],
    ["2026-05", "May 2026", ["0", "1"]],
  ]) {
    await month.selectOption(period, { timeout: 5000 });
    if (period === "2026-04") {
      await page.getByText("View reporting period (Table 1)", { exact: true }).click();
      await page.getByText("View workload details (Table 2)", { exact: true }).click();
    }
    const table = page.getByRole("table", { name: /Table 1.*Issues by Period/i });
    await table.waitFor({ timeout: 5000 });
    const headings = await table.getByRole("columnheader").allTextContents();
    assert.equal(headings.length, 3);
    assert.equal(headings[0].trim(), "Period");
    assert.equal(headings[1].trim(), "Total Issues");
    assert.match(headings[2].trim(), /^Total CRs?\b/);
    const labels = await table.getByRole("rowheader").allTextContents();
    assert.equal(labels.length, 2);
    assert.equal(labels[0].trim(), label);
    assert.match(labels[1].trim(), /^Total Number\*?$/);
    for (const row of (await table.getByRole("row").all()).slice(1)) {
      assert.deepEqual((await row.getByRole("cell").allTextContents()).map((value) => value.trim()), expected);
    }

    const workload = page.getByRole("table", { name: /Table 2/ });
    const opened = workload.getByRole("row", { name: /^New Opened/ });
    assert.deepEqual((await opened.getByRole("cell").allTextContents()).map((value) => value.trim()), expected);
  }
});
