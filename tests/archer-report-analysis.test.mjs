import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ExcelJS from "exceljs";
import { chromium } from "playwright";
import { createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";
const endpoint = new URL("/api/analyze", url).toString();

test("dashboard and exports remain usable when analysis fails and is retried", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const failures = [
    { status: 504, code: "timeout", message: "The AI provider did not respond in time. Try again." },
    { status: 429, code: "rate_limit", message: "The AI provider returned a rate limit. Try again later." },
    { status: 502, code: "invalid_response", message: "The analysis returned an invalid result. Try again." },
  ];
  const responses = [failures[0], null];
  let posts = 0;
  await page.route(endpoint, async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { mode: "mock" } });
    }
    const failure = responses[posts++];
    if (failure) {
      return route.fulfill({ status: failure.status, json: { ok: false, mode: "mock", error: { code: failure.code, message: failure.message } } });
    }
    return route.fulfill({ json: { ok: true, mode: "mock", insights: [{ observation: "Sample observation", limitation: "Review the records", evidenceIds: ["T2-R1"] }], evidence: [{ id: "T2-R1", table: 2, headers: ["Metric", "Issues", "CRs"], values: ["Opening Backlog", 1, 0] }] } });
  });
  await page.goto(url);
  const workbook = await createArcherFixture({ rows: [
    ["PREV", "2026-03-01", "01_Issue_Open"],
    ["OPEN", "2026-04-01", "01_Issue_Open"],
    ["CLOSED", "2026-04-02", "07_Issue_Closed"],
  ] });
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "analysis-failure.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: workbook,
  });
  await page.getByLabel("Report month").selectOption("2026-04");
  const dashboard = page.getByRole("region", { name: "Monthly operations dashboard" });
  const analysis = page.getByRole("region", { name: "AI report analysis" });
  await analysis.getByText(/Mock mode/).waitFor();

  async function checkDashboardAndExports() {
    const carry = dashboard.getByRole("group", { name: "Carry Forward", exact: true });
    assert.equal(await carry.getByRole("button", { name: "Carry Forward, Issues: 2" }).isVisible(), true);
    for (const format of ["PDF", "XLSX"]) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: `Download ${format}` }).click(),
      ]);
      const buffer = await readFile(await download.path());
      if (format === "PDF") {
        assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
      } else {
        const exported = new ExcelJS.Workbook();
        await exported.xlsx.load(buffer);
        assert.equal(exported.getWorksheet("Table 2").getCell("A2").value, "April 2026");
        assert.equal(exported.getWorksheet("Table 2").getCell("B10").value, 2);
      }
    }
  }

  await checkDashboardAndExports();
  for (const { message } of failures.slice(0, 1)) {
    await analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" }).check();
    assert.match(await analysis.getByRole("alert").innerText(), new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.equal(await analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" }).isEnabled(), true);
    await checkDashboardAndExports();
    await analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" }).uncheck();
    await analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" }).check();
    await analysis.getByText("Observations ready for review.").waitFor();
    assert.equal(await analysis.getByRole("alert").count(), 0);
    await analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" }).uncheck();
  }
  await analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" }).check();
  assert.equal(posts, 2);
});

test("analysis sends all seven tables of the selected workbook month without raw records", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const requests = [];
  let releaseRequest;
  const hold = new Promise((resolve) => { releaseRequest = resolve; });
  await page.route(endpoint, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { mode: "mock" } });
    requests.push(route.request());
    if (requests.length === 1) await hold;
    const report = route.request().postDataJSON().report;
    const [period, issues, crs] = report.tables[0].rows[0];
    return route.fulfill({ json: {
      ok: true, mode: "mock",
      insights: [{ observation: `${issues} new ${issues === 1 ? "issue" : "issues"} and ${crs} new change request${crs === 1 ? "" : "s"}`, limitation: "Review the records.", evidenceIds: ["T1-R1"] }],
      evidence: [{ id: "T1-R1", table: 1, headers: ["Period", "Total Issues", "Total CRs"], values: [period, issues, crs] }],
    } });
  });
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

  const nextResult = () => page.waitForResponse((res) => res.url() === endpoint && res.request().method() === "POST");
  const aprilResult = nextResult();
  try {
    const toggle = analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" });
    await toggle.check();
    await analysis.getByText("Analyzing the selected month's report.").waitFor();
    assert.equal(await toggle.isEnabled(), true);
    await toggle.check();
  } finally {
    releaseRequest();
  }

  const result = await (await aprilResult).json();
  await analysis.getByText("Observations ready for review.").waitFor();
  await analysis.getByText("Review AI observations and evidence", { exact: true }).click();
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
  await analysis.getByRole("checkbox", { name: "Include AI insights in preview and PDF" }).check();
  const mayData = await (await mayResult).json();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].postDataJSON().report.period, "2026-05");
  assert.deepEqual(requests[1].postDataJSON().report.tables[0].rows[0], ["May 2026", 1, 0]);
  assert.match(mayData.insights[0].observation, /1 new issue and 0 new change requests/);
});

test("live insight appears in the dashboard and the PDF toggle resets on month change", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage();
  let posts = 0;
  await page.route(endpoint, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { mode: "live" } });
    posts++;
    return route.fulfill({ json: {
      ok: true, mode: "live", insights: [{ observation: "Live backlog observation.", limitation: "Review the records.", evidenceIds: ["T2-R1"] }],
      evidence: [{ id: "T2-R1", table: 2, headers: ["Metric", "Issues", "CRs"], values: ["Opening Backlog", 1, 0] }],
    } });
  });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "example.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherFixture({ rows: [
      ["PREV", "2026-03-01", "01_Issue_Open"],
      ["APR", "2026-04-01", "01_Issue_Open"],
      ["MAY", "2026-05-01", "01_Issue_Open"],
    ] }),
  });
  const month = page.getByLabel("Report month");
  await month.selectOption("2026-04");
  const toggle = page.getByRole("checkbox", { name: "Include AI insights in preview and PDF" });
  async function pdfFilename() {
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
    return download.suggestedFilename();
  }
  assert.match(await pdfFilename(), /without-ai\.pdf$/);
  await toggle.check();
  const dashboard = page.getByRole("region", { name: "Monthly operations dashboard" });
  await dashboard.getByText("Live backlog observation.").waitFor();
  assert.equal(await dashboard.getByText("AI insight", { exact: true }).isVisible(), true);
  assert.match(await pdfFilename(), /with-ai\.pdf$/);
  await toggle.uncheck();
  assert.match(await pdfFilename(), /without-ai\.pdf$/);
  await toggle.check();
  assert.equal(posts, 1);
  await month.selectOption("2026-05");
  assert.equal(await toggle.isChecked(), false);
  assert.match(await pdfFilename(), /without-ai\.pdf$/);
});

test("dashboard includes Table 2 workload and carry forward when AI overlooks CRs", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage();
  let slaOnly = false;
  await page.route(endpoint, async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { mode: "live" } });
    const evidenceId = slaOnly ? "T3-R6" : "T2-R1";
    return route.fulfill({ json: {
      ok: true, mode: "live",
      insights: [{ observation: "Issue metrics were reviewed.", limitation: "Review the records.", evidenceIds: [evidenceId] }],
      evidence: [{ id: evidenceId, table: slaOnly ? 3 : 2, headers: ["Metric", "Issues", "CRs"], values: ["Opening Backlog", 0, 1] }],
    } });
  });
  await page.goto(url);
  const cases = [
    {
      name: "cr-only.xlsx",
      rows: [
        ["FEB-C1", "2037-02-01", "10_CR_Open"],
        ...Array.from({ length: 8 }, (_, index) => [
          `MAR-C${index + 1}`, "2037-03-01", index < 3 ? "18_CR_Closed" : "10_CR_Open",
        ]),
      ],
      summary: "Table 2 | Total Workload: 0 Issues / 9 CRs | Carry Forward: 0 Issues / 6 CRs",
    },
    {
      name: "mixed.xlsx",
      rows: [
        ["FEB-I1", "2037-02-01", "07_Issue_Closed"],
        ...Array.from({ length: 12 }, (_, index) => [
          `MAR-I${index + 1}`, "2037-03-01", index < 9 ? "07_Issue_Closed" : "01_Issue_Open",
        ]),
        ...Array.from({ length: 8 }, (_, index) => [
          `MAR-C${index + 1}`, "2037-03-01", index < 2 ? "18_CR_Closed" : "10_CR_Open",
        ]),
      ],
      summary: "Table 2 | Total Workload: 12 Issues / 8 CRs | Carry Forward: 3 Issues / 6 CRs",
    },
    {
      name: "missing-prior.xlsx",
      rows: [["MAR-C1", "2037-03-01", "10_CR_Open"]],
      summary: "Table 2 | Total Workload: Unverified | Carry Forward: Unverified",
    },
  ];

  for (const { name, rows, summary } of cases) {
    slaOnly = name === "missing-prior.xlsx";
    await page.getByLabel("Archer workbook").setInputFiles({
      name, mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: await createArcherFixture({ rows }),
    });
    await page.getByText(name, { exact: true }).waitFor();
    await page.getByLabel("Report month").selectOption("2037-03");
    const toggle = page.getByRole("checkbox", { name: "Include AI insights in preview and PDF" });
    const dashboard = page.getByRole("region", { name: "Monthly operations dashboard" });
    assert.equal(await dashboard.getByText(summary, { exact: true }).count(), 0);
    await toggle.check();
    await dashboard.getByText(summary, { exact: true }).waitFor();
    if (slaOnly) {
      assert.equal(await dashboard.getByRole("heading", { name: "Report summary" }).isVisible(), true);
      assert.equal(await dashboard.getByText("Issue metrics were reviewed.", { exact: true }).count(), 0);
      assert.equal(await page.getByRole("region", { name: "SLA, company & severity" }).getByText("Issue metrics were reviewed.", { exact: true }).isVisible(), true);
    } else {
      assert.equal(await dashboard.getByText("Issue metrics were reviewed.", { exact: true }).isVisible(), true);
    }
    await toggle.uncheck();
    assert.equal(await dashboard.getByText(summary, { exact: true }).count(), 0);
  }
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
