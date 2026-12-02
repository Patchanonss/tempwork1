import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";
const endpoint = new URL("/api/analyze", url).toString();

test("analysis sends all seven tables of the selected workbook month without raw records", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(url);

  const workbook = await createArcherFixture({
    headers: ["TrackingID", "Creation Date/Time", "Status", "Company", "Severity", "Defect Type", "SLA Resolutions", "Notes"],
    rows: [
      ["PRIVATE-MAR", "2026-03-05", "01_Issue_Open", "Entity Alpha", "Sev 2", "02_Configuration", "Within SLA"],
      ["PRIVATE-APR-1", "2026-04-12", "07_Issue_Closed", "Entity Alpha", "Sev 2", "02_Configuration", "Within SLA", "Workbook-only notes"],
      ["PRIVATE-APR-2", "2026-04-13", "01_Issue_Open", "Entity Beta", "Sev 3 - High", "12_Data Issue", "Beyond SLA"],
      ["PRIVATE-APR-3", "2026-04-14", "10_CR_Open", "Entity Beta", "Sev 2", "15_Change Request", ""],
      ["PRIVATE-MAY", "2026-05-02", "01_Issue_Open", "Entity May", "Sev 4", "03_UI Improvement", "Within SLA"],
    ],
  });
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "workbook-private-title.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: workbook,
  });

  const analysis = page.getByRole("region", { name: "AI report analysis" });
  const month = page.getByLabel("Report month");
  assert.equal(await analysis.count(), 0);
  await month.selectOption("2026-04");
  await analysis.getByText(/Mock mode.*April 2026/).waitFor();

  let releaseRequest;
  const hold = new Promise((resolve) => { releaseRequest = resolve; });
  const requests = [];
  await page.route(endpoint, async (route) => {
    if (route.request().method() === "POST") {
      requests.push(route.request());
      await hold;
    }
    await route.continue();
  });

  const nextResult = () => page.waitForResponse((res) => res.url() === endpoint && res.request().method() === "POST");
  const aprilResult = nextResult();
  try {
    await analysis.getByRole("button", { name: "Analyze Tables 1–7" }).click();
    const busy = analysis.getByRole("button", { name: "Analyzing report…" });
    await busy.waitFor();
    assert.equal(await busy.isDisabled(), true);
    await busy.evaluate((button) => button.click());
  } finally {
    releaseRequest();
  }

  const result = await (await aprilResult).json();
  await analysis.getByText("Observations ready for review.").waitFor();
  await analysis.getByRole("heading", { name: "Example AI insights" }).waitFor();
  assert.equal(requests.length, 1);
  const { mode, report } = requests[0].postDataJSON();
  assert.equal(mode, "mock");
  assert.equal(report.period, "2026-04");
  assert.deepEqual(report.tables.map((table) => table.number), [1, 2, 3, 4, 5, 6, 7]);
  assert.doesNotMatch(requests[0].postData(), /PRIVATE-|Workbook-only notes|workbook-private-title|Entity May|trackingId/);
  const groups = [
    ["April 2026", 2, 1],
    ["Closing Backlog", 2, 1],
    ["Sev 2", "2 Business Days", 1, 1, 0, "50%", "0%"],
    ["Entity Alpha", 1, 1, "50%", 0, "0%"],
    ["Sev 2", 1, "50%", 0, "0%"],
    ["02_Configuration", 1, "50%", 0, "0%"],
    ["Entity Alpha", 0, 1, 0, 0, 0, 1],
  ];
  report.tables.forEach((table, index) => {
    assert.deepEqual(table.rows.find(([label]) => label === groups[index][0]), groups[index]);
  });

  assert.equal(result.ok, true);
  assert.match(result.insights[0].observation, /2 new issues and 1 new change request/);
  const evidence = analysis.locator("details").filter({ hasText: "Table 1 · April 2026" });
  await evidence.getByText("Table 1 · April 2026", { exact: true }).click();
  await evidence.getByText("Total Issues", { exact: true }).waitFor();

  await month.selectOption("2026-05");
  await analysis.getByText(/Mock mode.*May 2026/).waitFor();
  assert.equal(await analysis.getByText("Observations ready for review.").count(), 0);
  const mayResult = nextResult();
  await analysis.getByRole("button", { name: "Analyze Tables 1–7" }).click();
  const mayData = await (await mayResult).json();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].postDataJSON().report.period, "2026-05");
  assert.deepEqual(requests[1].postDataJSON().report.tables[0].rows[0], ["May 2026", 1, 0]);
  assert.match(mayData.insights[0].observation, /1 new issue and 0 new change requests/);
});

test("analysis rejects raw workbook data, incomplete reports and oversized submissions", async () => {
  for (const [body, status, code] of [
    [{ mode: "mock", workbook: "raw data" }, 400, "invalid_request"],
    [{ mode: "mock", report: { period: "2026-04", tables: [] } }, 400, "invalid_request"],
    [{ report: " ".repeat(33 * 1024) }, 413, "report_too_large"],
  ]) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status);
    assert.equal((await response.json()).error.code, code);
  }
});
