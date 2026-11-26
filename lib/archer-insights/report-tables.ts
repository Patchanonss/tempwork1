import {
  archerCompanyHeaders, archerCompanyRowValues, archerCompanySeverityHeaders,
  archerCompanySeverityRowValues, archerCompanySeverityTitle, archerCompanyTitle,
  archerGroupedStatusRowValues, archerPeriodHeaders, archerPeriodRowValues,
  archerPeriodTitle, archerReportTitle, archerSlaHeaders, archerSlaRowCounts,
  archerSlaTitle, archerTableHeaders, archerTableRows, archerUnverified,
  defectTypeStatusGrouping, formatArcherPercent, severityStatusGrouping, type ArcherReport,
} from "../archer-report";
import { isObject, type AnalysisReport, type AnalysisTable, type TableEvidence } from "./contract";

const tables = [
  { title: archerPeriodTitle, headers: archerPeriodHeaders },
  { title: archerReportTitle, headers: archerTableHeaders },
  { title: archerSlaTitle, headers: archerSlaHeaders },
  { title: archerCompanyTitle, headers: archerCompanyHeaders },
  severityStatusGrouping,
  defectTypeStatusGrouping,
  { title: archerCompanySeverityTitle, headers: archerCompanySeverityHeaders },
];

export const maxAnalysisBytes = 32 * 1024;

export function buildAnalysisReport(report: ArcherReport): AnalysisReport {
  const sla = report.slaBySeverity;
  const company = report.issuesByCompany;
  const severity = report.issueStatusBySeverity;
  const defectType = report.issueStatusByDefectType;
  const companySeverity = report.issuesByCompanyAndSeverity;
  return {
    period: report.period,
    tables: [
      { number: 1, rows: archerPeriodRowValues(report), notes: [] },
      {
        number: 2,
        rows: archerTableRows(report),
        notes: report.openingBacklogVerified ? [] : ["Opening Backlog is unverified because the workbook has no usable records for the prior month."],
      },
      {
        number: 3,
        rows: sla.rows?.map((row) => [
          ...archerSlaRowCounts(row), formatArcherPercent(row.withinShare), formatArcherPercent(row.beyondShare),
        ]) ?? null,
        notes: sla.notes.map(({ text }) => text),
      },
      {
        number: 4,
        rows: company.rows?.map((row) => archerCompanyRowValues(row, formatArcherPercent)) ?? null,
        notes: [company.note],
      },
      {
        number: 5,
        rows: severity.rows?.map((row) => archerGroupedStatusRowValues(row, formatArcherPercent)) ?? null,
        notes: severity.notes.map(({ text }) => text),
      },
      {
        number: 6,
        rows: defectType.rows?.map((row) => archerGroupedStatusRowValues(row, formatArcherPercent)) ?? null,
        notes: defectType.notes.map(({ text }) => text),
      },
      {
        number: 7,
        rows: companySeverity.rows?.map(archerCompanySeverityRowValues) ?? null,
        notes: [companySeverity.note.text],
      },
    ],
  };
}

function isTable(value: unknown, index: number): value is AnalysisTable {
  if (!isObject(value) || Object.keys(value).length !== 3 || value.number !== index + 1 ||
      !Array.isArray(value.notes) || value.notes.length > 3 ||
      !value.notes.every((note) => typeof note === "string" && note.length <= 512)) return false;

  if (value.rows === null) return index >= 2 && value.notes.length > 0;
  if (!Array.isArray(value.rows) || value.rows.length === 0) return false;
  if (index < 2 && value.rows.length !== (index === 0 ? 2 : 6)) return false;

  const { headers } = tables[index];
  return value.rows.every((row) => Array.isArray(row) && row.length === headers.length &&
    row.every((cell, column) => {
      if (column === 0 || (index === 2 && column === 1)) {
        return typeof cell === "string" && cell.length > 0 && cell.length <= 1024;
      }
      if (headers[column].endsWith("(%)")) {
        return typeof cell === "string" && (cell === "-" || /^(?:100|\d{1,2})(?:\.\d{1,2})?%$/.test(cell));
      }
      if (index === 1 && cell === archerUnverified) return true;
      return typeof cell === "number" && Number.isSafeInteger(cell) && cell >= 0;
    }));
}

export function isAnalysisReport(value: unknown): value is AnalysisReport {
  return isObject(value) && Object.keys(value).length === 2 &&
    typeof value.period === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value.period) &&
    Array.isArray(value.tables) && value.tables.length === tables.length && value.tables.every(isTable);
}

export function prepareAnalysis(report: AnalysisReport) {
  const evidence = new Map<string, TableEvidence>();
  const titledTables = report.tables.map(({ number, rows, notes }, index) => {
    const { title, headers } = tables[index];
    return {
      number, title, headers, notes,
      rows: rows?.map((values, rowIndex) => {
        const id = `T${number}-R${rowIndex + 1}`;
        evidence.set(id, { id, table: number, headers, values });
        return { id, values };
      }) ?? null,
    };
  });
  return { evidence, input: JSON.stringify({ period: report.period, tables: titledTables }) };
}
