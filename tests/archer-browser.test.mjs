import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "playwright";
import { aprilRows, createArcherFixture } from "./archer-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";
let workbookNumber = 0;

async function openReport(t) {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "America/Los_Angeles" });
  page.setDefaultTimeout(5000);
  await page.goto(url, { waitUntil: "networkidle" });
  return page;
}

async function upload(page, options = {}) {
  const workbook = await createArcherFixture({
    // Real Excel date cells at both April boundaries and on May 1.
    rows: aprilRows.map(([id, date, status]) => [
      id, ["A-I1", "A-I4", "N-C1"].includes(id) ? new Date(date.replace(" ", "T") + "Z") : date, status,
    ]),
    ...options,
  });
  const button = page.getByRole("button", { name: /^(Choose|Change) workbook$/ });
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    button.click(),
  ]);
  const name = `synthetic-archer-${++workbookNumber}.xlsx`;
  await chooser.setFiles({
    name,
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: workbook,
  });
  await page.getByText(name, { exact: true }).waitFor();
  return workbook;
}

async function downloadPdf(page, period) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF", exact: true }).click(),
  ]);
  assert.equal(file.suggestedFilename(), `archer-dashboard-${new Date(`${period}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).toLowerCase().replace(/\W+/g, "-")}-without-ai.pdf`);
  return readFile(await file.path());
}

test("report tabs support keyboard navigation, retain the month and reset on replacement", async (t) => {
  const page = await openReport(t);
  await upload(page);
  await page.getByLabel("Report month").selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  const overview = page.getByRole("tab", { name: "Overview", exact: true });
  const sla = page.getByRole("tab", { name: "SLA", exact: true });
  const defect = page.getByRole("tab", { name: "Defect Type", exact: true });
  assert.equal(await overview.getAttribute("aria-selected"), "true");
  await overview.focus();
  await overview.press("ArrowRight");
  assert.equal(await sla.getAttribute("aria-selected"), "true");
  await sla.press("End");
  assert.equal(await defect.getAttribute("aria-selected"), "true");
  assert.equal(await page.getByLabel("Report month").inputValue(), "2026-04");
  await defect.press("Home");
  assert.equal(await overview.getAttribute("aria-selected"), "true");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();
  await upload(page);
  await page.getByLabel("Report month").selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  assert.equal(await overview.getAttribute("aria-selected"), "true");
});

test("Case 8 shows Workload & Backlog first with carry forward split between Issues and CRs", async (t) => {
  const page = await openReport(t);
  const rows = [
    ["FEB-I1", "2037-02-01", "07_Issue_Closed"],
    ...Array.from({ length: 12 }, (_, index) => [
      `MAR-I${index + 1}`,
      "2037-03-01",
      index < 9 ? "07_Issue_Closed" : "01_Issue_Open",
    ]),
    ...Array.from({ length: 8 }, (_, index) => [
      `MAR-C${index + 1}`,
      "2037-03-01",
      index < 2 ? "18_CR_Closed" : "10_CR_Open",
    ]),
  ];
  await upload(page, { rows });
  await page.getByLabel("Report month").selectOption("2037-03");

  const workload = page.getByRole("region", { name: "Monthly operations dashboard" });
  await workload.waitFor();
  const reportHeadings = page.getByRole("heading", {
    name: /^(Monthly operations dashboard|AI report analysis|Reporting period|Monthly workload|SLA by severity|Issues by company|Issue status by severity|Issue status by defect type)/,
  });
  assert.equal((await reportHeadings.allTextContents())[0], "Monthly operations dashboard");
  assert.equal(await workload.getByText("March 2037", { exact: true }).isVisible(), true);
  assert.equal(await workload.getByRole("group", { name: "Opening Backlog", exact: true }).getByText("0", { exact: true }).isVisible(), true);
  assert.equal(await workload.getByRole("group", { name: "New Opened", exact: true }).getByText("20", { exact: true }).isVisible(), true);
  const carry = workload.getByRole("group", { name: "Carry Forward", exact: true });
  assert.equal(await carry.getByText("9", { exact: true }).isVisible(), true);
  assert.equal(await carry.getByText("3 Issues", { exact: true }).isVisible(), true);
  const crs = carry.getByRole("button", { name: "Carry Forward, CRs: 6" });
  await crs.focus();
  await crs.press("Enter");
  const evidence = workload.getByRole("region", { name: "Carry Forward — CRs" });
  assert.deepEqual(await evidence.getByRole("rowheader").allTextContents(), ["MAR-C3", "MAR-C4", "MAR-C5", "MAR-C6", "MAR-C7", "MAR-C8"]);

  await workload.getByRole("button", { name: "Carry Forward, Issues: 3" }).click();
  assert.deepEqual(await workload.getByRole("region", { name: "Carry Forward — Issues" }).getByRole("rowheader").allTextContents(), ["MAR-I10", "MAR-I11", "MAR-I12"]);
  await page.getByLabel("Report month").selectOption("2037-02");
  assert.equal(await workload.getByText("February 2037", { exact: true }).isVisible(), true);
  assert.equal(await workload.getByRole("region", { name: /Carry Forward —/ }).count(), 0);
});

test("Case 9 shows unverified backlog and charts only known newly opened counts", async (t) => {
  const page = await openReport(t);
  await upload(page, { rows: [
    ...Array.from({ length: 12 }, (_, index) => [`MAR-I${index + 1}`, "2037-03-01", index < 8 ? "07_Issue_Closed" : "01_Issue_Open"]),
    ...Array.from({ length: 4 }, (_, index) => [`MAR-C${index + 1}`, "2037-03-01", index === 0 ? "18_CR_Closed" : "10_CR_Open"]),
  ] });
  await page.getByLabel("Report month").selectOption("2037-03");

  const workload = page.getByRole("region", { name: "Monthly operations dashboard" });

  const carry = workload.getByRole("group", { name: "Carry Forward", exact: true });
  assert.equal(await carry.getByText("Unverified", { exact: true }).isVisible(), true);
  assert.equal(await carry.getByRole("button").count(), 0);
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  const table = page.getByRole("table", { name: "Monthly workload — March 2037" });
  assert.deepEqual(await table.getByRole("row", { name: /^Total Workload/ }).getByRole("cell").allTextContents(), ["Unverified", "Unverified"]);
  assert.deepEqual(await table.getByRole("row", { name: /^Closed \/ Rejected/ }).getByRole("cell").allTextContents(), ["8", "1"]);
});

test("Case 11 shows verified zero Issues next to the CR backlog", async (t) => {
  const page = await openReport(t);
  await upload(page, { rows: [
    ["FEB-C1", "2037-02-01", "10_CR_Open"],
    ...Array.from({ length: 8 }, (_, index) => [`MAR-C${index + 1}`, "2037-03-01", index < 3 ? "18_CR_Closed" : "10_CR_Open"]),
  ] });
  await page.getByLabel("Report month").selectOption("2037-03");

  const workload = page.getByRole("region", { name: "Monthly operations dashboard" });
  assert.deepEqual(await workload.locator('[role="group"]').all().then(async (groups) => {
    const names = await Promise.all(groups.map((group) => group.getAttribute("aria-label")));
    return names.filter((name) => ["Opening Backlog", "New Opened", "Closed / Rejected", "Carry Forward"].includes(name));
  }), ["Opening Backlog", "New Opened", "Closed / Rejected", "Carry Forward"]);
  for (const [metric, crs] of [["Opening Backlog", 1], ["New Opened", 8], ["Closed / Rejected", 3], ["Carry Forward", 6]]) {
    const card = workload.getByRole("group", { name: metric, exact: true });
    assert.equal(await card.getByRole("button", { name: `${metric}, Issues: 0` }).isVisible(), true);
    assert.equal(await card.getByRole("button", { name: `${metric}, CRs: ${crs}` }).isVisible(), true);
  }
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  const table = page.getByRole("table", { name: "Monthly workload — March 2037" });
  assert.deepEqual(await table.getByRole("row", { name: /^Total Workload/ }).getByRole("cell").allTextContents(), ["0", "9"]);
});

test("Case 3 displays total workload and retains matching closing backlog details", async (t) => {
  const page = await openReport(t);
  await upload(page, { rows: [
    ...Array.from({ length: 9 }, (_, index) => [`FEB-I${index + 1}`, "2037-02-01", "01_Issue_Open"]),
    ...Array.from({ length: 15 }, (_, index) => [`MAR-I${index + 1}`, "2037-03-01", index < 4 ? "07_Issue_Closed" : index === 4 ? "08_Issue_Rejected" : "01_Issue_Open"]),
  ] });
  await page.getByLabel("Report month").selectOption("2037-03");
  const workload = page.getByRole("region", { name: "Monthly operations dashboard" });
  const carry = workload.getByRole("group", { name: "Carry Forward", exact: true });
  assert.equal(await carry.getByRole("button", { name: "Carry Forward, Issues: 19" }).isVisible(), true);
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  const table = page.getByRole("table", { name: "Monthly workload — March 2037" });
  assert.deepEqual(await table.getByRole("row", { name: /^Closing Backlog/ }).getByRole("cell").allTextContents(), ["19", "0"]);
});

test("Table 1 reviews monthly Issues and CRs", async (t) => {
  const page = await openReport(t);
  await upload(page);
  const month = page.getByLabel("Report month");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View reporting period", { exact: true }).click();
  const period = page.getByRole("region", { name: /Reporting period/ });
  const table = period.getByRole("table", { name: /Reporting period/ });
  await table.waitFor();
  assert.deepEqual(await page.getByRole("heading", { name: /^(Monthly workload|Reporting period)/ }).allTextContents(), [
    "Monthly workload — April 2026", "Reporting period",
  ]);

  const monthlyIssues = table.getByRole("button", { name: "April 2026, Issues: 4" });
  await monthlyIssues.click();
  const issueEvidence = period.getByRole("region", { name: "April 2026 — Issues" });
  assert.deepEqual(await issueEvidence.getByRole("rowheader").allTextContents(), ["A-I1", "A-I2", "A-I3", "A-I4"]);
  assert.equal(await monthlyIssues.getAttribute("aria-pressed"), "true");
  assert.equal(await table.getByRole("button", { name: "Total Number, Issues: 4" }).getAttribute("aria-pressed"), "false");

  await table.getByRole("button", { name: "Total Number, CRs: 3" }).click();
  const crEvidence = period.getByRole("region", { name: "Total Number — CRs" });
  assert.deepEqual(await crEvidence.getByRole("rowheader").allTextContents(), ["A-C1", "A-C2", "A-C3"]);

  for (const [value, label, issues, crs] of [
    ["2026-04", "April 2026", 4, 3],
    ["2026-05", "May 2026", 0, 1],
    ["2025-04", "April 2025", 1, 0],
  ]) {
    await month.selectOption(value);
    const monthly = table.getByRole("row", { name: new RegExp(`^${label}`) });
    await monthly.waitFor();
    const counts = [String(issues), String(crs)];
    assert.deepEqual(await monthly.getByRole("cell").allTextContents(), counts);
    assert.deepEqual(await table.getByRole("row", { name: /^Total Number/ }).getByRole("cell").allTextContents(), counts);
  }
  assert.equal(await crEvidence.count(), 0);
  assert.equal((await downloadPdf(page, "2025-04")).subarray(0, 5).toString(), "%PDF-");
});

test("the browser imports an Archer workbook and reviews the selected month's contributing rows", async (t) => {
  const page = await openReport(t);
  await upload(page);
  const month = page.getByLabel("Report month");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  const table = page.getByRole("table", { name: "Monthly workload — April 2026" });
  assert.deepEqual(await table.getByRole("row").allTextContents(), [
    "MetricIssuesCRs", "Opening Backlog21", "New Opened43", "Total Workload64",
    "Closed / Rejected22", "Closing Backlog42", "Carry Forward42",
  ]);

  await table.getByRole("button", { name: "New Opened, Issues: 4" }).click();
  const evidence = page.getByRole("region", { name: "New Opened — Issues" });
  assert.deepEqual(await evidence.getByRole("rowheader").allTextContents(), ["A-I1", "A-I2", "A-I3", "A-I4"]);
  assert.deepEqual(await evidence.getByRole("row").last().getByRole("cell").allTextContents(),
    ["2026-04-30 23:59:59", "02_Issue_In_Progress", "Archer Data", "14", "Added"]);

  await month.selectOption("2026-05");
  const may = page.getByRole("table", { name: "Monthly workload — May 2026" });
  assert.equal(await may.getByRole("row", { name: /New Opened/ }).textContent(), "New Opened01");
  assert.equal(await evidence.count(), 0);
});

test("Table 2 displays numeric and unverified counts and downloads the selected month as PDF", async (t) => {
  const page = await openReport(t);
  await upload(page);
  const month = page.getByLabel("Report month");
  await month.waitFor();
  assert.equal(await page.getByRole("button", { name: /Download (PDF|XLSX)/ }).count(), 0);

  async function checkMonth(period, monthLabel, counts) {
    await month.selectOption(period);
    await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
    await page.getByRole("tab", { name: "Overview", exact: true }).click();
    const summary = page.getByText("View workload details", { exact: true });
    if (!await summary.evaluate((element) => element.parentElement.open)) await summary.click();
    const table = page.getByRole("table", { name: `Monthly workload — ${monthLabel}` });
    await table.waitFor();
    await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "SLA", exact: true }).click();
    await page.getByText(/Missing workbook columns for SLA by severity.*Severity, SLA Resolutions/).waitFor();
    await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Overview", exact: true }).click();
    const rows = [
      ["Metric", "Issues", "CRs"],
      ...["Opening Backlog", "New Opened", "Total Workload", "Closed / Rejected", "Closing Backlog", "Carry Forward"]
        .map((label, index) => [label, ...counts[index]]),
    ];
    assert.deepEqual(await table.getByRole("row").allTextContents(), rows.map((row) => row.join("")));

    const pdf = await downloadPdf(page, period);
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    assert.equal(pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length, 3);
    assert.equal(await page.getByRole("button", { name: "Download XLSX", exact: true }).count(), 0);
  }

  await checkMonth("2026-04", "April 2026", [[2, 1], [4, 3], [6, 4], [2, 2], [4, 2], [4, 2]]);
  const unverified = ["Unverified", "Unverified"];
  await checkMonth("2026-03", "March 2026", [unverified, [3, 2], unverified, [1, 1], unverified, unverified]);

  await upload(page, { rows: aprilRows.filter(([id]) => !["M-I1", "M-I2", "M-C1"].includes(id)) });
  await checkMonth("2026-04", "April 2026", [[0, 0], [4, 3], [4, 3], [2, 2], [2, 1], [2, 1]]);
});

test("Table 3 reviews contributing rows and SLA shares for the selected month", async (t) => {
  const page = await openReport(t);
  await upload(page, {
    headers: ["Tracking ID", "Creation Date/Time", "Status", "Severity", "SLA Resolutions"],
    rows: [
      ["A-I1", "08/04/2026", "01_Issue_Open", " sev 3 – high ", " Within SLA "],
      ["A-I2", "2026-04-09", "Closed", "Sev 3 - High", ""],
      ["A-I3", "2026-04-10", "01_Issue_Open", "Sev 8", "Within SLA"],
      ["A-I4", "2026-04-11", "01_Issue_Open", "Sev 4", "Beyond SLA"],
      ["M-C1", "2026-05-01", "10_CR_Open", "Sev 1", "Within SLA"],
    ],
  });
  await page.getByLabel("Date order").selectOption("dayFirst");
  const month = page.getByLabel("Report month");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "SLA", exact: true }).click();
  const april = page.getByRole("region", { name: /SLA by severity.*April 2026/ });
  await april.getByText("View SLA details", { exact: true }).click();
  const table = april.getByRole("table", { name: /SLA by severity/ });
  const grandTotal = table.getByRole("row", { name: /^Grand Total/ });
  assert.deepEqual(await grandTotal.getByRole("cell").allTextContents(), ["-", "3", "1", "2", "33.33%", "66.67%"]);

  async function checkEvidence(button, title, ids) {
    const scope = typeof button === "string" ? table : april;
    await scope.getByRole("button", { name: button }).click();
    const evidence = april.getByRole("region", { name: title });
    assert.deepEqual(await evidence.getByRole("rowheader").allTextContents(), ids);
  }

  await checkEvidence("Sev 3 - High, Within SLA: 1", "Sev 3 - High — Within SLA", ["A-I1"]);
  await checkEvidence("Sev 3 - High, Beyond SLA: 1", "Sev 3 - High — Beyond SLA", ["A-I2"]);
  await checkEvidence(/Review source rows for Missing/, /Missing or unrecognized SLA Resolutions/, ["A-I2"]);
  await checkEvidence(/Review source rows for Unmatched/, "Unmatched severity", ["A-I3"]);

  const pdf = await downloadPdf(page, "2026-04");
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");

  await month.selectOption("2026-05");
  await page.getByText("View SLA details", { exact: true }).click();
  const may = page.getByRole("table", { name: /SLA by severity.*May 2026/ });
  assert.deepEqual(
    await may.getByRole("row", { name: /^Grand Total/ }).getByRole("cell").allTextContents(),
    ["-", "0", "0", "0", "-", "-"],
  );
  assert.equal(await page.getByRole("region", { name: "Unmatched severity" }).count(), 0);
});

test("Table 4 traces issues by company for the selected month", async (t) => {
  const page = await openReport(t);
  const headers = ["Tracking ID", "Creation Date/Time", "Status", "Company", "Severity", "SLA Resolutions"];
  const rows = [
    ["M-I1", "2026-03-31", "01_Issue_Open", "Entity A", "Sev 1", "Within SLA"],
    ["A-I1", "05/04/2026", "08_Issue_Rejected", " Entity A ", "Sev 2", "Within SLA"],
    ["A-I2", "2026-04-06", "Closed", "บริษัทตัวอย่าง", "Sev 3 - High", "Beyond SLA"],
    ["A-I3", "2026-04-07", "02_Issue_In_Progress", " ", "Sev 4", "Within SLA"],
    ["A-C1", "2026-04-20", "18_CR_Closed", "Entity A", "Sev 1", "Beyond SLA"],
    ["M-C1", "2026-05-01", "10_CR_Open", "Entity B", "Sev 1", "Within SLA"],
  ];
  await upload(page, { headers, rows });
  const order = page.getByLabel("Date order");
  const month = page.getByLabel("Report month");
  await order.selectOption("dayFirst");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();
  const april = page.getByRole("region", { name: /Issues by company — April 2026/ });
  await april.getByText("View company details", { exact: true }).click();
  const table = april.getByRole("table", { name: /Issues by company/ });
  await table.waitFor();
  const grandTotal = table.getByRole("row", { name: /^Grand Total/ });
  assert.deepEqual(await grandTotal.getByRole("cell").allTextContents(), ["3", "2", "66.67%", "1", "33.33%"]);

  await april.getByRole("group", { name: "Entity A status" }).getByRole("button", { name: "Entity A, Closed: 1" }).click();
  const closed = april.getByRole("region", { name: "Entity A — Closed" });
  assert.deepEqual(await closed.getByRole("rowheader").allTextContents(), ["A-I1"]);
  await table.getByRole("button", { name: "Unassigned, Carry Forward: 1" }).click();
  const carryForward = april.getByRole("region", { name: "Unassigned — Carry Forward" });
  assert.deepEqual(await carryForward.getByRole("rowheader").allTextContents(), ["A-I3"]);

  assert.equal((await downloadPdf(page, "2026-04")).subarray(0, 5).toString(), "%PDF-");

  await month.selectOption("2026-05");
  await page.getByText("View company details", { exact: true }).click();
  const may = page.getByRole("table", { name: /Issues by company — May 2026/ });
  await may.waitFor();
  assert.deepEqual(await may.getByRole("row", { name: /^Grand Total/ }).getByRole("cell").allTextContents(),
    ["0", "0", "-", "0", "-"]);
  assert.equal(await carryForward.count(), 0);

  await upload(page, {
    headers: headers.filter((_, index) => index !== 3),
    rows: rows.map((row) => row.filter((_, index) => index !== 3)),
  });
  await order.selectOption("dayFirst");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();
  await page.getByText(/Missing workbook column for Issues by company.*Company/).waitFor();
});

test("Table 5 traces severity counts without requiring SLA columns", async (t) => {
  const page = await openReport(t);
  const headers = ["Tracking ID", "Creation Date/Time", "Status", "Severity", "Company"];
  const rows = [
    ["M-I1", "2026-03-31", "07_Issue_Closed", "Sev 4", "Entity A"],
    ["A-I1", "05/04/2026", "Closed", " sev 3 – HIGH ", "Entity A"],
    ["A-I2", "2026-04-06", "07_Issue_Closed", "Sev 4", "Entity A"],
    ["A-I3", "2026-04-07", "02_Issue_In_Progress", "Sev 2", "Entity B"],
    ["A-I4", "2026-04-08", "08_Issue_Rejected", "Sev 9", "Entity B"],
    ["A-I5", "2026-04-09", "01_Issue_Open", " ", "Entity B"],
    ["A-C1", "2026-04-20", "18_CR_Closed", "Sev 4", "Entity A"],
    ["M-C1", "2026-05-01", "10_CR_Open", "Sev 2", "Entity B"],
  ];
  await upload(page, { headers, rows });
  const order = page.getByLabel("Date order");
  const month = page.getByLabel("Report month");
  await order.selectOption("dayFirst");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Severity", exact: true }).click();
  const april = page.getByRole("region", { name: /Issue status by severity.*April 2026/ });
  await april.getByText("View severity details", { exact: true }).click();
  const table = april.getByRole("table", { name: /Issue status by severity/ });
  await table.waitFor();
  assert.deepEqual(await table.getByRole("row", { name: /^Grand Total/ }).getByRole("cell").allTextContents(),
    ["2", "40%", "1", "20%"]);
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "SLA", exact: true }).click();
  await page.getByText(/Missing workbook columns for SLA by severity \(SLA Resolutions\)/).waitFor();
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Severity", exact: true }).click();

  async function checkEvidence(button, title, ids) {
    const scope = button.startsWith("Review ") ? april : table;
    await scope.getByRole("button", { name: button }).click();
    const source = april.getByRole("region", { name: title, exact: true });
    assert.deepEqual(await source.getByRole("rowheader").allTextContents(), ids);
  }

  await checkEvidence("Sev 3 - High, Closed: 1", "Sev 3 - High — Closed", ["A-I1"]);
  await checkEvidence("Sev 2, Carry Forward: 1", "Sev 2 — Carry Forward", ["A-I3"]);
  await checkEvidence("Review source rows for Unmatched severity", "Unmatched severity", ["A-I4", "A-I5"]);

  assert.equal((await downloadPdf(page, "2026-04")).subarray(0, 5).toString(), "%PDF-");

  await month.selectOption("2026-05");
  await page.getByText("View severity details", { exact: true }).click();
  const may = page.getByRole("table", { name: /Issue status by severity.*May 2026/ });
  await may.waitFor();
  assert.deepEqual(await may.getByRole("row", { name: /^Grand Total/ }).getByRole("cell").allTextContents(),
    ["0", "-", "0", "-"]);
  assert.equal(await page.getByRole("region", { name: "Unmatched severity", exact: true }).count(), 0);

  await upload(page, {
    headers: headers.filter((_, index) => index !== 3),
    rows: rows.map((row) => row.filter((_, index) => index !== 3)),
  });
  await order.selectOption("dayFirst");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Severity", exact: true }).click();
  await page.getByText(/Missing workbook column for Issue status by severity \(Severity\)/).waitFor();
});

test("Table 6 traces defect type counts and sends composite and excluded codes to review", async (t) => {
  const page = await openReport(t);
  const headers = ["Tracking ID", "Creation Date/Time", "Status", "Defect Type", "Severity", "Company", "SLA Resolutions"];
  const rows = [
    ["M-I1", "2026-03-31", "07_Issue_Closed", "01"],
    ["A-I1", "05/04/2026", "08_Issue_Rejected", " 01_code/ enhancement "],
    ["A-I2", "2026-04-06", "01_Issue_Open", 1],
    ["A-I3", "2026-04-07", "Closed", "01"],
    ["A-I4", "2026-04-08", "01_Issue_Open", "10"],
    ["A-I5", "2026-04-09", "Closed", 10],
    ["A-I6", "2026-04-10", "Closed", "01_Code/ Enhancement; 02_Configuration"],
    ["A-I7", "2026-04-11", "01_Issue_Open", 15],
    ["A-I8", "2026-04-12", "01_Issue_Open", " "],
    ["A-I9", "2026-04-13", "01_Issue_Open", "01_Configuration"],
    ["A-I10", "2026-04-14", "01_Issue_Open", "99"],
    ["A-C1", "2026-04-20", "18_CR_Closed", "15_Change Request"],
    ["M-C1", "2026-05-01", "10_CR_Open", "02_Configuration"],
  ].map((row) => [...row, "Sev 1", "Entity A", "Within SLA"]);
  await upload(page, { headers, rows });
  const order = page.getByLabel("Date order");
  const month = page.getByLabel("Report month");
  await order.selectOption("dayFirst");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Defect Type", exact: true }).click();
  const april = page.getByRole("region", { name: /Issue status by defect type.*April 2026/ });
  await april.getByText("View defect type details", { exact: true }).click();
  const table = april.getByRole("table", { name: /Issue status by defect type/ });
  await table.waitFor();
  assert.equal(await table.getByRole("rowheader").count(), 18);
  assert.deepEqual(await table.getByRole("row", { name: /^Grand Total/ }).getByRole("cell").allTextContents(),
    ["3", "30%", "2", "20%"]);

  async function checkEvidence(button, title, ids) {
    const scope = button.startsWith("Review ") ? april : table;
    await scope.getByRole("button", { name: button, exact: true }).click();
    const evidence = april.getByRole("region", { name: title, exact: true });
    assert.deepEqual(await evidence.getByRole("rowheader").allTextContents(), ids);
  }

  await checkEvidence("01_Code/ Enhancement, Closed: 2", "01_Code/ Enhancement — Closed", ["A-I1", "A-I3"]);
  await april.getByRole("group", { name: "10_New Requirement status" }).getByRole("button", { name: "10_New Requirement, Carry Forward: 1" }).click();
  assert.deepEqual(await april.getByRole("region", { name: "10_New Requirement — Carry Forward" }).getByRole("rowheader").allTextContents(), ["A-I4"]);
  await checkEvidence("10_New Requirement, Carry Forward: 1", "10_New Requirement — Carry Forward", ["A-I4"]);
  await checkEvidence("Review source rows for Defect Type review", "Defect Type review",
    ["A-I6", "A-I7", "A-I8", "A-I9", "A-I10"]);

  assert.equal((await downloadPdf(page, "2026-04")).subarray(0, 5).toString(), "%PDF-");

  await month.selectOption("2026-05");
  await page.getByText("View defect type details", { exact: true }).click();
  const may = page.getByRole("table", { name: /Issue status by defect type.*May 2026/ });
  await may.waitFor();
  assert.deepEqual(await may.getByRole("row", { name: /^Grand Total/ }).getByRole("cell").allTextContents(),
    ["0", "-", "0", "-"]);
  assert.equal(await page.getByRole("region", { name: "Defect Type review", exact: true }).count(), 0);

  await upload(page, {
    headers: headers.filter((_, index) => index !== 3),
    rows: rows.map((row) => row.filter((_, index) => index !== 3)),
  });
  await order.selectOption("dayFirst");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Defect Type", exact: true }).click();
  await page.getByText(/Missing workbook column for Issue status by defect type \(Defect Type\)/).waitFor();
});

test("Table 7 traces company and severity counts, their totals, and unmatched rows", async (t) => {
  const page = await openReport(t);
  const headers = ["Tracking ID", "Creation Date/Time", "Status", "Company", "Severity", "Defect Type"];
  const rows = [
    ["M-I1", "2026-03-31", "01_Issue_Open", "Entity B", "Sev 4"],
    ["A-I1", "05/04/2026", "Closed", " Entity A ", " sev 1 "],
    ["A-I2", "2026-04-06", "02_Issue_In_Progress", "Entity A", "sev 3 – high"],
    ["A-I3", "2026-04-07", "08_Issue_Rejected", " ", "Sev 1"],
    ["A-I4", "2026-04-08", "01_Issue_Open", "Entity B", "Sev 9"],
    ["A-I5", "2026-04-09", "01_Issue_Open", "Entity A", ""],
    ["A-C1", "2026-04-20", "18_CR_Closed", "CR Company", "Sev 4"],
    ["M-C1", "2026-05-01", "10_CR_Open", "Entity A", "Sev 2"],
  ].map((row) => [...row, "01"]);
  await upload(page, { headers, rows });
  const order = page.getByLabel("Date order");
  const month = page.getByLabel("Report month");
  await order.selectOption("dayFirst");
  await month.selectOption("2026-04");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();
  const april = page.getByRole("region", { name: /Issues by company and severity.*April 2026/ });
  const table = april.getByRole("table", { name: /Issues by company and severity/ });
  await table.waitFor();
  assert.deepEqual(await table.getByRole("rowheader").allTextContents(), ["Entity A", "Entity B", "Unassigned", "Grand Total"]);
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "SLA", exact: true }).click();
  await page.getByText(/Missing workbook columns for SLA by severity \(SLA Resolutions\)/).waitFor();
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();

  async function checkEvidence(button, title, ids) {
    await april.getByRole("button", { name: button, exact: true }).click();
    const source = april.getByRole("region", { name: title, exact: true });
    assert.deepEqual((await source.getByRole("rowheader").allTextContents()).sort(), ids);
  }

  await checkEvidence("Entity A, Sev 3 - High: 1", "Entity A — Sev 3 - High", ["A-I2"]);
  await checkEvidence("Entity A, Grand Total: 2", "Entity A — Grand Total", ["A-I1", "A-I2"]);
  await checkEvidence("Grand Total, Sev 1: 2", "Grand Total — Sev 1", ["A-I1", "A-I3"]);
  await checkEvidence("Grand Total, Grand Total: 3", "Grand Total — Grand Total", ["A-I1", "A-I2", "A-I3"]);
  await checkEvidence("Review source rows for Unmatched severity", "Unmatched severity", ["A-I4", "A-I5"]);

  assert.equal((await downloadPdf(page, "2026-04")).subarray(0, 5).toString(), "%PDF-");

  await month.selectOption("2026-05");
  const may = page.getByRole("table", { name: /Issues by company and severity.*May 2026/ });
  await may.waitFor();
  assert.deepEqual(await may.getByRole("rowheader").allTextContents(), ["Grand Total"]);
  assert.deepEqual(await may.getByRole("cell").allTextContents(), Array(6).fill("0"));
  assert.equal(await page.getByRole("region", { name: "Unmatched severity", exact: true }).count(), 0);

  for (const [removed, expected] of [[[3], "Company"], [[4], "Severity"], [[3, 4], "Company, Severity"]]) {
    await upload(page, {
      headers: headers.filter((_, index) => !removed.includes(index)),
      rows: rows.map((row) => row.filter((_, index) => !removed.includes(index))),
    });
    await order.selectOption("dayFirst");
    await month.selectOption("2026-04");
    await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByRole("tab", { name: "Company", exact: true }).click();
    const message = `Missing workbook ${removed.length === 1 ? "column" : "columns"} for Issues by company and severity (${expected}).`;
    await page.getByText(message, { exact: true }).waitFor();
  }
});

test("ambiguous Archer text dates require a date order before calculating or downloading Table 2", async (t) => {
  const page = await openReport(t);
  const ambiguous = ["AMB-I", "08/06/2026 9:05 PM", "Closed"];
  const rows = [
    ["M-I", "2026-05-12", "01_Issue_Open"],
    ["J-I", new Date("2026-06-30T23:59:59Z"), "07_Issue_Closed"],
    ["J-C", "06/14/2026", "18_CR_Closed"],
    ["L-I", "21/07/2026", "01_Issue_Open"],
    ["A-C", "2026-08-02", "21_CR_Rejected"],
  ];
  await upload(page, { rows: [...rows, ambiguous] });
  const month = page.getByLabel("Report month");
  const order = page.getByLabel("Date order");
  await month.waitFor();
  assert.equal(await month.isDisabled(), true);
  assert.equal(await page.getByRole("button", { name: /Download (PDF|XLSX)/ }).count(), 0);
  assert.match(await page.getByRole("status").textContent(), /YYYY-MM-DD/);

  await order.selectOption("dayFirst");
  await month.selectOption("2026-06");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  const june = page.getByRole("table", { name: "Monthly workload — June 2026" });
  await june.getByRole("button", { name: "Closed / Rejected, Issues: 2" }).click();
  const evidence = page.getByRole("region", { name: "Closed / Rejected — Issues" });
  const issue = evidence.getByRole("row", { name: /AMB-I/ });
  assert.equal(await issue.getByRole("cell").first().textContent(), "2026-06-08 21:05:00");
  assert.equal(await june.getByRole("row", { name: /Closed \/ Rejected/ }).textContent(), "Closed / Rejected21");

  await month.selectOption("2026-07");
  const july = page.getByRole("table", { name: "Monthly workload — July 2026" });
  assert.equal(await july.getByRole("row", { name: /Opening Backlog/ }).textContent(), "Opening Backlog00");

  await order.selectOption("monthFirst");
  assert.equal(await month.inputValue(), "");
  assert.equal(await page.getByRole("button", { name: /Download (PDF|XLSX)/ }).count(), 0);
  await month.selectOption("2026-08");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  const august = page.getByRole("table", { name: "Monthly workload — August 2026" });
  await august.getByRole("button", { name: "Closed / Rejected, Issues: 1" }).click();
  assert.equal(await issue.getByRole("cell").first().textContent(), "2026-08-06 21:05:00");
  assert.equal(await august.getByRole("row", { name: /Closed \/ Rejected/ }).textContent(), "Closed / Rejected11");

  const pdf = await downloadPdf(page, "2026-08");
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");

  await upload(page, { rows: [...rows, ["AMB-I", "2026-06-08", "Closed"]] });
  await month.selectOption("2026-06");
  await page.getByText("Review source data and AI analysis", { exact: true }).evaluate((summary) => { summary.parentElement.open = true; });
  await page.getByText("View workload details", { exact: true }).click();
  assert.equal(await order.count(), 0);
  assert.equal(await june.getByRole("row", { name: /Closed \/ Rejected/ }).textContent(), "Closed / Rejected21");
});
