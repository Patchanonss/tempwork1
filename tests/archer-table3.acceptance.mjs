import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";

const headers = ["TrackingID", "Creation Date/Time", "Status", "Severity", "SLA Response", "SLA Resolutions"];
const rows = [
  ["M-I1", "2026-03-31", "01_Issue_Open", "Sev 1", "Within SLA", "Within SLA"],
  ["A-I1", "2026-04-01", "01_Issue_Open", "Sev 1", "Beyond SLA", "Within SLA"],
  ["A-I2", "2026-04-02", "07_Issue_Closed", "Sev 1", "Within SLA", "Beyond SLA"],
  ["A-I3", "2026-04-03", "02_Issue_In_Progress", "Sev 1", "Within SLA", null],
  ["A-I4", "2026-04-04", "01_Issue_Open", "sev 2", "Beyond SLA", " within SLA "],
  ["A-I5", "2026-04-05", "07_Issue_Closed", "Sev 2", "Within SLA", "Pending QA"],
  ["A-I6", "2026-04-06", "08_Issue_Rejected", "Sev 3 - High", "Within SLA", "breached SLA"],
  ["A-I7", "2026-04-30", "07_Issue_Closed", "Sev 3 - Medium", "Beyond SLA", "Within SLA"],
  ["A-C1", "2026-04-20", "10_CR_Open", "Sev 4", "Within SLA", "Within SLA"],
  ["N-I1", "2026-05-01", "01_Issue_Open", "Sev 4", "Within SLA", "Within SLA"],
];

test("Table 3 reports resolution SLA by severity for April using the whole-table denominator", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-sla-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ rows, headers }),
  });
  await page.getByLabel("Report month").selectOption("2026-04", { timeout: 5000 });
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "SLA", exact: true }).click();
  await page.getByText("View SLA details", { exact: true }).click();
  const table = page.getByRole("table", { name: /SLA by severity/i });
  await table.waitFor({ timeout: 5000 });

  const expected = [
    ["Sev 1", "6 Business Hours", 3, 1, 2, 14.29, 28.57],
    ["Sev 2", "2 Business Days", 2, 1, 1, 14.29, 14.29],
    ["Sev 3 - High", "4 Business Days", 1, 0, 1, 0, 14.29],
    ["Sev 3 - Medium", "6 Business Days", 1, 1, 0, 14.29, 0],
    ["Sev 4", "15 Business Days", 0, 0, 0, 0, 0],
    ["Grand Total", "", 7, 3, 4, 42.86, 57.14],
  ];

  for (const [label, target, ...metrics] of expected) {
    const row = table.getByRole("row").filter({
      has: page.getByRole("rowheader", { name: label, exact: true }),
    });
    const [targetText, ...values] = await row.getByRole("cell").allTextContents();
    assert.equal(targetText?.trim().replace(/^[-—]$/, ""), target, label);
    assert.equal(values.length, metrics.length, label);
    for (const count of values.slice(0, 3)) assert.match(count.trim(), /^\d+$/);
    for (const percentage of values.slice(3)) assert.match(percentage.trim(), /^\d+(\.\d+)?%$/);
    assert.deepEqual(values.map((value) => Number(value.trim().replace(/%$/, ""))), metrics, label);
  }

  await page.getByText(/2 issues.*missing or unrecognized.*included in Beyond SLA/i).waitFor({ timeout: 5000 });
});

test("Case 2 shows within-severity and overall Beyond SLA denominators and opens contributing records", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(url);
  const counts = [
    ["Sev 1", 0, 1],
    ["Sev 2", 6, 6],
    ["Sev 3 - High", 3, 1],
    ["Sev 3 - Medium", 2, 0],
    ["Sev 4", 1, 0],
  ];
  const caseRows = counts.flatMap(([severity, within, beyond]) => [
    ...Array.from({ length: within }, (_, index) => [`${severity}-W${index}`, "2037-03-01", "01_Issue_Open", severity, "Within SLA", "Within SLA"]),
    ...Array.from({ length: beyond }, (_, index) => [`${severity}-B${index}`, "2037-03-01", "01_Issue_Open", severity, "Beyond SLA", "Beyond SLA"]),
  ]);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "case-2.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ headers, rows: caseRows }),
  });
  await page.getByLabel("Report month").selectOption("2037-03", { timeout: 5000 });
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "SLA", exact: true }).click();
  const sla = page.getByRole("region", { name: /SLA by severity.*March 2037/ });
  const sev2 = sla.getByRole("group", { name: "Sev 2 SLA" });
  assert.match(await sev2.innerText(), /50% of Sev 2/);
  assert.match(await sev2.innerText(), /6 of 8 Beyond SLA overall/);
  await sev2.getByRole("button", { name: "Sev 2, Beyond SLA: 6" }).click();
  const evidence = sla.getByRole("region", { name: "Sev 2 — Beyond SLA" });
  assert.deepEqual(await evidence.getByRole("rowheader").allTextContents(),
    Array.from({ length: 6 }, (_, index) => `Sev 2-B${index}`));
});
