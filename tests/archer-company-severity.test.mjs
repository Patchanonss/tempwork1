import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateArcherReport } from "../lib/archer-report.ts";
import { readArcherWorkbook } from "../lib/archer-workbook.ts";
import { createArcherFixture } from "./archer-fixture.mjs";

test("Company × Severity counts workbook labels and preserves source evidence", async () => {
  const headers = ["TrackingID", "Creation Date/Time", "Status", "Company", "Severity"];
  const rows = [
    ["A-1", "2037-03-01", "01_Issue_Open", "Entity A", "sev2"],
    ["A-2", "2037-03-02", "07_Issue_Closed", "Entity A", "high"],
    ["A-3", "2037-03-03", "01_Issue_Open", "Entity A", "medium"],
    ["A-4", "2037-03-04", "01_Issue_Open", "Entity A", "Sev 1"],
    ["B-1", "2037-03-05", "01_Issue_Open", "Entity B", "Sev 4"],
    ["B-2", "2037-03-06", "01_Issue_Open", "Entity B", " SEV 2 "],
    ["B-3", "2037-03-07", "01_Issue_Open", "Entity B", "unknown"],
    ["B-4", "2037-03-08", "01_Issue_Open", "Entity B", null],
    ["CR", "2037-03-09", "10_CR_Open", "Entity A", "sev2"],
    ["PREV", "2037-02-28", "01_Issue_Open", "Entity A", "high"],
    ["NEXT", "2037-04-01", "01_Issue_Open", "Entity B", "medium"],
  ];
  const buffer = await createArcherFixture({ rows, headers });
  const workbook = readArcherWorkbook(Uint8Array.from(buffer).buffer);
  const report = calculateArcherReport(
    workbook.records, "2037-03", workbook.missingSlaColumns, workbook.hasCompanyColumn,
    workbook.hasDefectTypeColumn,
  );
  const table = report.issuesByCompanyAndSeverity;
  const ids = (records) => records.map(({ trackingId }) => trackingId);

  assert.deepEqual(table.rows.map(({ company, bySeverity, total }) => ({
    company,
    bySeverity: bySeverity.map(ids),
    total: ids(total),
  })), [
    { company: "Entity A", bySeverity: [["A-4"], ["A-1"], ["A-2"], ["A-3"], []], total: ["A-4", "A-1", "A-2", "A-3"] },
    { company: "Entity B", bySeverity: [[], ["B-2"], [], [], ["B-1"]], total: ["B-2", "B-1"] },
    { company: "Grand Total", bySeverity: [["A-4"], ["A-1", "B-2"], ["A-2"], ["A-3"], ["B-1"]], total: ["A-4", "A-1", "B-2", "A-2", "A-3", "B-1"] },
  ]);
  assert.match(table.note.text, /2 issues have unmatched severity/);
  assert.deepEqual(ids(table.note.evidence.records), ["B-3", "B-4"]);
});
