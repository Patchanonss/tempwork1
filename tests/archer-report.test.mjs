import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateArcherReport } from "../lib/archer-report.ts";
import { aprilRows } from "./archer-fixture.mjs";

const records = aprilRows.map(([trackingId, creationDateTime, status], index) => ({
  trackingId,
  creationDateTime,
  status,
  sheet: "Archer Data",
  row: index + 5,
}));

const aprilTotals = [[2, 1], [4, 3], [6, 4], [2, 2], [4, 2], [4, 2]];
const totals = (report) => report.metrics.map(({ issues, crs }) => [issues.value, crs.value]);

test("April Table 2 counts Issues and CRs and identifies the contributing records", () => {
  const report = calculateArcherReport(records, "2026-04");

  assert.equal(report.period, "2026-04");
  assert.deepEqual(totals(report), aprilTotals);

  function evidence(group) {
    return report.metrics.map((metric) => [
      metric[group].added.map(({ trackingId }) => trackingId),
      metric[group].deducted.map(({ trackingId }) => trackingId),
    ]);
  }

  assert.deepEqual(evidence("issues"), [
    [["M-I1", "M-I2"], []],
    [["A-I1", "A-I2", "A-I3", "A-I4"], []],
    [["M-I1", "M-I2", "A-I1", "A-I2", "A-I3", "A-I4"], []],
    [["A-I2", "A-I3"], []],
    [["M-I1", "M-I2", "A-I1", "A-I2", "A-I3", "A-I4"], ["A-I2", "A-I3"]],
    [["M-I1", "M-I2", "A-I1", "A-I2", "A-I3", "A-I4"], ["A-I2", "A-I3"]],
  ]);
  assert.deepEqual(evidence("crs"), [
    [["M-C1"], []],
    [["A-C1", "A-C2", "A-C3"], []],
    [["M-C1", "A-C1", "A-C2", "A-C3"], []],
    [["A-C2", "A-C3"], []],
    [["M-C1", "A-C1", "A-C2", "A-C3"], ["A-C2", "A-C3"]],
    [["M-C1", "A-C1", "A-C2", "A-C3"], ["A-C2", "A-C3"]],
  ]);
});

test("reordering the workbook keeps April totals and membership", () => {
  const reordered = [...records].reverse().map((record, index) => ({ ...record, row: index + 5 }));
  const report = calculateArcherReport(reordered, "2026-04");

  assert.deepEqual(totals(report), aprilTotals);
  assert.deepEqual(report.metrics[1].issues.added.map(({ trackingId }) => trackingId).sort(),
    ["A-I1", "A-I2", "A-I3", "A-I4"]);
  assert.deepEqual(report.metrics[0].crs.added.map(({ trackingId }) => trackingId), ["M-C1"]);
});

test("missing March leaves the opening balance and dependent totals unverified", () => {
  const report = calculateArcherReport(
    records.filter(({ creationDateTime }) => !creationDateTime.startsWith("2026-03")),
    "2026-04",
  );

  assert.equal(report.openingBacklogVerified, false);
  assert.deepEqual(totals(report), [[null, null], [4, 3], [null, null], [2, 2], [null, null], [null, null]]);
});

test("March terminal records establish a verified zero opening balance", () => {
  const report = calculateArcherReport(
    records.filter(({ trackingId }) => !["M-I1", "M-I2", "M-C1"].includes(trackingId)),
    "2026-04",
  );

  assert.equal(report.openingBacklogVerified, true);
  assert.deepEqual(totals(report), [[0, 0], [4, 3], [4, 3], [2, 2], [2, 1], [2, 1]]);
  assert.deepEqual(report.metrics[0].issues.added, []);
  assert.deepEqual(report.metrics[0].crs.added, []);
});

test("plain Closed has the same Issue counts and evidence as 07_Issue_Closed", () => {
  const mockRecords = records.map((record) =>
    record.status === "07_Issue_Closed" ? { ...record, status: "Closed" } : record,
  );
  const report = calculateArcherReport(mockRecords, "2026-04");

  assert.deepEqual(totals(report), aprilTotals);
  assert.deepEqual(report.metrics[0].issues.added.map(({ trackingId }) => trackingId), ["M-I1", "M-I2"]);
  assert.deepEqual(report.metrics[3].issues.added.map(({ trackingId }) => trackingId), ["A-I2", "A-I3"]);
  assert.deepEqual(report.metrics[3].crs.added.map(({ trackingId }) => trackingId), ["A-C2", "A-C3"]);
});
