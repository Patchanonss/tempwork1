import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";

const headers = ["TrackingID", "Creation Date/Time", "Status", "Severity"];
const rows = [
  ["M-I1", "2026-03-31", "01_Issue_Open", "Sev 4"],
  ["A-I1", "2026-04-01", "07_Issue_Closed", "Sev 1"],
  ["A-I2", "2026-04-02", "01_Issue_Open", "Sev 1"],
  ["A-I3", "2026-04-03", "08_Issue_Rejected", "sev 2"],
  ["A-I4", "2026-04-04", "02_Issue_In_Progress", "Sev 2"],
  ["A-I5", "2026-04-05", "Closed", "Sev 3 - High"],
  ["A-I6", "2026-04-30", "01_Issue_Open", "Sev 3 - Medium"],
  ["A-I7", "2026-04-20", "01_Issue_Open", "Unmapped"],
  ["A-C1", "2026-04-20", "18_CR_Closed", "Sev 4"],
  ["N-I1", "2026-05-01", "07_Issue_Closed", "Sev 4"],
];

test("Table 5 reports status by severity without SLA data and uses all April Issues as the denominator", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-severity-status-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ rows, headers }),
  });
  await page.getByLabel("Report month").selectOption("2026-04", { timeout: 5000 });
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Severity", exact: true }).click();
  await page.getByText("View severity details", { exact: true }).click();
  const table = page.getByRole("table", { name: /Issue status by severity/i });
  await table.waitFor({ timeout: 5000 });

  const expected = [
    ["Sev 4", 0, 0, 0, 0],
    ["Sev 3 - Medium", 0, 0, 1, 14.29],
    ["Sev 3 - High", 1, 14.29, 0, 0],
    ["Sev 2", 1, 14.29, 1, 14.29],
    ["Sev 1", 1, 14.29, 1, 14.29],
    ["Grand Total", 3, 42.86, 3, 42.86],
  ];

  assert.deepEqual(await table.getByRole("rowheader").allTextContents(), expected.map(([severity]) => severity));
  for (const [severity, ...metrics] of expected) {
    const row = table.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: severity, exact: true }),
    });
    const values = (await row.getByRole("cell").allTextContents()).map((value) => value.trim());
    assert.equal(values.length, metrics.length, severity);
    for (const index of [0, 2]) assert.match(values[index], /^\d+$/);
    for (const index of [1, 3]) assert.match(values[index], /^\d+(\.\d+)?%$/);
    assert.deepEqual(values.map((value) => Number(value.replace(/%$/, ""))), metrics, severity);
  }

  const section = page.getByRole("region", { name: /Issue status by severity/i });
  await section.getByText(/\b1 issue\b.*\bunmatched severity\b/i).waitFor({ timeout: 5000 });
});
