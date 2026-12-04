import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";
const headers = ["TrackingID", "Creation Date/Time", "Status", "Company", "Severity"];
const rows = [
  ["M-I1", "2026-03-31", "01_Issue_Open", "Entity A", "Sev 4"],
  ["A-I1", "2026-04-01", "07_Issue_Closed", "Entity A", "Sev 1"],
  ["A-I2", "2026-04-02", "01_Issue_Open", "Entity A", " sev 2 "],
  ["A-I3", "2026-04-03", "08_Issue_Rejected", "Entity A", "Sev 3 - High"],
  ["A-I4", "2026-04-04", "02_Issue_In_Progress", "Entity B", "Sev 3 - Medium"],
  ["A-I5", "2026-04-05", "Closed", "Entity B", "Sev 4"],
  ["A-I6", "2026-04-10", "01_Issue_Open", null, "Sev 2"],
  ["A-I7", "2026-04-11", "01_Issue_Open", "Entity B", "Unmapped"],
  ["A-I8", "2026-04-12", "01_Issue_Open", "Entity C", null],
  ["A-C1", "2026-04-20", "18_CR_Closed", "Entity A", "Sev 1"],
  ["N-I1", "2026-05-01", "07_Issue_Closed", "Entity B", "Sev 4"],
];

test("Table 7 reports April Issues by Company and Severity including Sev 1 and warns about unmatched severity", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-company-severity-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ rows, headers }),
  });
  await page.getByLabel("Report month").selectOption("2026-04", { timeout: 5000 });
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();
  const table = page.getByRole("table", { name: /Issues by company and severity/i });
  await table.waitFor({ timeout: 5000 });

  assert.deepEqual(await table.getByRole("columnheader").allTextContents(),
    ["Company", "Sev 1", "Sev 2", "Sev 3 - High", "Sev 3 - Medium", "Sev 4", "Grand Total"],
  );
  const expected = [
    ["Entity A", 1, 1, 1, 0, 0, 3],
    ["Entity B", 0, 0, 0, 1, 1, 2],
    ["Entity C", 0, 0, 0, 0, 0, 0],
    ["Unassigned", 0, 1, 0, 0, 0, 1],
    ["Grand Total", 1, 2, 1, 1, 1, 6],
  ];
  assert.equal(await table.getByRole("rowheader").count(), expected.length);
  assert.equal(await table.getByRole("rowheader").last().textContent(), "Grand Total");
  for (const [company, ...metrics] of expected) {
    const row = table.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: company, exact: true }),
    });
    assert.deepEqual((await row.getByRole("cell").allTextContents()).map((value) => value.trim()), metrics.map(String), company);
  }

  const section = page.getByRole("region", { name: /Issues by company and severity/i });
  await section.getByText(/\b2 issues\b.*\bunmatched severity\b/i).waitFor({ timeout: 5000 });
});
