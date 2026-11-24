import * as XLSX from "xlsx";
import type { ArcherRecord } from "./archer-report";

const requiredColumns = [
  { label: "Tracking ID", names: ["trackingid"] },
  { label: "Creation Date/Time", names: ["creationdatetime", "creationdate"] },
  { label: "Status", names: ["status"] },
];

const slaColumns = [
  { label: "Severity", names: ["severity"] },
  { label: "SLA Resolutions", names: ["slaresolutions", "slaresolution"] },
];
const optionalReportColumns = [
  ...slaColumns,
  { label: "Company", names: ["company"] },
  { label: "Defect Type", names: ["defecttype"] },
];

interface ArcherRowProblem {
  sheet: string;
  row: number;
  trackingId: string;
  message: string;
}

export type ArcherDateOrder = "dayFirst" | "monthFirst";

interface ArcherAmbiguousDate {
  record: Omit<ArcherRecord, "creationDateTime">;
  value: string;
  dates: Record<ArcherDateOrder, string>;
}

export interface ArcherWorkbook {
  sheet: string;
  headerRow: number;
  records: ArcherRecord[];
  ambiguousDates: ArcherAmbiguousDate[];
  problems: ArcherRowProblem[];
  missingSlaColumns: string[];
  hasCompanyColumn: boolean;
  hasDefectTypeColumn: boolean;
}

type WorksheetRow = Map<number, XLSX.CellObject>;

function worksheetRows(sheet: XLSX.WorkSheet) {
  const rows = new Map<number, WorksheetRow>();
  for (const [address, cell] of Object.entries(sheet)) {
    if (address.startsWith("!") || cell.v == null || cell.v === "") continue;
    const { r, c } = XLSX.utils.decode_cell(address);
    if (!rows.has(r)) rows.set(r, new Map());
    rows.get(r)!.set(c, cell);
  }
  return [...rows].sort(([a], [b]) => a - b);
}

function headerColumns(row: WorksheetRow, fields = requiredColumns) {
  const names = new Map(
    [...row].map(([column, cell]) => [String(cell.v).toLowerCase().replace(/[^a-z]/g, ""), column]),
  );
  return fields.map(({ names: aliases }) => aliases.map((name) => names.get(name))
    .find((column) => column !== undefined));
}

function calendarDate(value: unknown, date1904: boolean): string | ArcherAmbiguousDate["dates"] | null {
  // Work with Excel's day and fraction directly to avoid the browser's local time zone.
  if (typeof value === "number" && Number.isFinite(value)) {
    const day = Math.floor(value);
    if (day < 0 || day > 2958465 || (!date1904 && (day === 0 || day === 60))) return null;
    const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, day < 60 ? 31 : 30);
    const fraction = Math.min(Math.round((value - day) * 86400000), 86399999);
    const date = new Date(epoch + day * 86400000 + fraction);
    if (date.getUTCFullYear() > 9999) return null;
    return date.toISOString().slice(0, 19).replace("T", " ");
  }
  if (typeof value !== "string") return null;

  // Keep the written calendar date even when a text cell includes a time-zone suffix.
  const match = value.trim().match(
    /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:\s*(AM|PM))?(?:\s*(?:Z|[+-]\d{2}:?\d{2}))?)?$/i,
  );
  if (!match) return null;
  const [, date, hour = "0", minute = "0", second = "0", meridiem] = match;
  const [first, middle, last] = date.split(/[-/]/).map(Number);
  const yearFirst = /^\d{4}/.test(date);
  const year = yearFirst ? first : last;
  let hours = Number(hour);
  const minutes = Number(minute);
  const seconds = Number(second);
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = hours % 12 + (meridiem.toUpperCase() === "PM" ? 12 : 0);
  }
  if (year < 100 || hours > 23 || minutes > 59 || seconds > 59) return null;

  function normalize(month: number, day: number) {
    const parsed = new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
      return null;
    }
    return parsed.toISOString().slice(0, 19).replace("T", " ");
  }

  if (yearFirst) return normalize(middle, last);

  const dayFirst = normalize(middle, first);
  const monthFirst = normalize(first, middle);
  return dayFirst && monthFirst && dayFirst !== monthFirst
    ? { dayFirst, monthFirst }
    : dayFirst ?? monthFirst;
}

export function readArcherWorkbook(buffer: ArrayBuffer): ArcherWorkbook {
  const signature = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  if (signature[0] !== 0x50 || signature[1] !== 0x4b || signature[2] !== 3 || signature[3] !== 4) {
    throw new Error("Choose a valid XLSX workbook.");
  }
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: "array", cellDates: false });
  } catch {
    throw new Error("Could not read the XLSX workbook.");
  }

  let closestHeader: (number | undefined)[] = [];
  for (const sheet of workbook.SheetNames) {
    const rows = worksheetRows(workbook.Sheets[sheet]);
    for (const [header, cells] of rows) {
      const columns = headerColumns(cells);
      if (columns.filter((column) => column !== undefined).length >
          closestHeader.filter((column) => column !== undefined).length) {
        closestHeader = columns;
      }
      if (!columns.every((column) => column !== undefined)) continue;

      const [idColumn, dateColumn, statusColumn] = columns;
      const optionalColumns = headerColumns(cells, optionalReportColumns);
      const [severityColumn, resolutionColumn, companyColumn, defectTypeColumn] = optionalColumns;
      const missingSlaColumns = slaColumns.filter((_, index) => optionalColumns[index] === undefined)
        .map(({ label }) => label);
      const hasCompanyColumn = companyColumn !== undefined;
      const hasDefectTypeColumn = defectTypeColumn !== undefined;
      const records: ArcherRecord[] = [];
      const ambiguousDates: ArcherAmbiguousDate[] = [];
      const problems: ArcherRowProblem[] = [];
      for (const [index, cells] of rows) {
        if (index <= header) continue;
        const id = cells.get(idColumn);
        const date = cells.get(dateColumn);
        const status = String(cells.get(statusColumn)?.v ?? "").trim();
        const trackingId = String(id?.w ?? id?.v ?? "").trim();
        if (!trackingId && !status && date == null) continue;

        const row = index + 1;
        const severity = severityColumn === undefined ? undefined : String(cells.get(severityColumn)?.v ?? "");
        const slaResolution = resolutionColumn === undefined ? undefined : String(cells.get(resolutionColumn)?.v ?? "");
        const company = companyColumn === undefined ? undefined : String(cells.get(companyColumn)?.v ?? "");
        const defectType = defectTypeColumn === undefined ? undefined : String(cells.get(defectTypeColumn)?.v ?? "");
        const record = { trackingId, status, severity, slaResolution, company, defectType, sheet, row };
        const parsedDate = calendarDate(date?.v, workbook.Workbook?.WBProps?.date1904 === true);
        if (!parsedDate) {
          problems.push({ sheet, row, trackingId, message: "Invalid Creation Date/Time" });
        } else if (!trackingId || !status) {
          problems.push({ sheet, row, trackingId, message: "Missing Tracking ID or Status" });
        } else if (typeof parsedDate === "string") {
          records.push({ ...record, creationDateTime: parsedDate });
        } else {
          ambiguousDates.push({ record, value: String(date?.v).trim(), dates: parsedDate });
        }
      }
      return {
        sheet, headerRow: header + 1, records, ambiguousDates, problems, missingSlaColumns, hasCompanyColumn, hasDefectTypeColumn,
      };
    }
  }

  const missing = requiredColumns.filter((_, index) => closestHeader[index] === undefined);
  throw new Error(`Missing required columns: ${missing.map(({ label }) => label).join(", ")}.`);
}
