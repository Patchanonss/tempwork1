import ExcelJS from "exceljs";
import type { WorkerResult, OutlierRow } from "@/types/dataset";
import { sanitizeNumeric } from "@/lib/masking";
import {
  archerCompanyHeaders,
  archerCompanyRowValues,
  archerCompanySeverityHeaders,
  archerCompanySeverityRowValues,
  archerCompanySeverityTitle,
  archerCompanyTitle,
  archerGroupedStatusRowValues,
  archerPeriodHeaders,
  archerPeriodRowValues,
  archerPeriodTitle,
  archerReportFilename,
  archerReportTitle,
  archerSlaHeaders,
  archerSlaRowCounts,
  archerSlaTitle,
  archerTableHeaders,
  archerTableRows,
  formatArcherMonth,
  type ArcherGroupedStatusReport,
  type ArcherReport,
} from "./archer-report";

export async function exportArcherExcel(report: ArcherReport): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const month = formatArcherMonth(report.period);
  const countColumn = { width: 16, numFmt: "#,##0" };
  const percentColumn = { width: 19, numFmt: "0.00%" };
  const periodCountColumns = [
    { width: 30 }, { ...countColumn, width: 21 }, { ...countColumn, width: 21 },
  ];
  const table1 = addArcherSheet(workbook, "Table 1", archerPeriodTitle, month, periodCountColumns);
  const periodRows = addArcherTable(table1, archerPeriodHeaders, archerPeriodRowValues(report));
  styleArcherTotalRow(periodRows[periodRows.length - 1]);

  const table2 = addArcherSheet(workbook, "Table 2", archerReportTitle, month, periodCountColumns);
  addArcherTable(table2, archerTableHeaders, archerTableRows(report));

  const table3 = addArcherSheet(workbook, "Table 3", archerSlaTitle, month, [
    { width: 22 }, { width: 23 }, countColumn, countColumn, countColumn, percentColumn, percentColumn,
  ]);
  const sla = report.slaBySeverity;
  if (sla.rows) {
    const rows = addArcherTable(table3, archerSlaHeaders, sla.rows.map((row) => [
      ...archerSlaRowCounts(row), row.withinShare ?? "-", row.beyondShare ?? "-",
    ]));
    styleArcherTotalRow(rows[rows.length - 1]);
  }
  sla.notes.forEach(({ text }, index) => {
    addArcherSheetNote(table3, (sla.rows ? 12 : 4) + index, archerSlaHeaders.length, text);
  });

  const table4 = addArcherSheet(workbook, "Table 4", archerCompanyTitle, month, [
    { width: 42 }, countColumn, countColumn, percentColumn, countColumn, { ...percentColumn, width: 24 },
  ]);
  const { rows: companyRows, note: companyNote } = report.issuesByCompany;
  if (companyRows) {
    const rows = addArcherTable(table4, archerCompanyHeaders, companyRows.map((row) =>
      archerCompanyRowValues(row, (share) => share ?? "-"),
    ));
    rows.forEach((row, index) => wrapCompanyName(row, companyRows[index].company));
    const total = rows[rows.length - 1];
    styleArcherTotalRow(total);
    addArcherSheetNote(table4, total.number + 2, archerCompanyHeaders.length, companyNote);
  } else {
    addArcherSheetNote(table4, 4, archerCompanyHeaders.length, companyNote);
  }

  function addGroupedStatusSheet(name: string, status: ArcherGroupedStatusReport, groupWidth: number) {
    const sheet = addArcherSheet(workbook, name, status.title, month, [
      { width: groupWidth }, countColumn, percentColumn, countColumn, { ...percentColumn, width: 24 },
    ]);
    let noteRow = 4;
    if (status.rows) {
      const rows = addArcherTable(sheet, status.headers, status.rows.map((row) =>
        archerGroupedStatusRowValues(row, (share) => share ?? "-"),
      ));
      const total = rows[rows.length - 1];
      styleArcherTotalRow(total);
      noteRow = total.number + 2;
    }
    status.notes.forEach(({ text }, index) => {
      addArcherSheetNote(sheet, noteRow + index, status.headers.length, text);
    });
  }

  addGroupedStatusSheet("Table 5", report.issueStatusBySeverity, 28);
  addGroupedStatusSheet("Table 6", report.issueStatusByDefectType, 38);

  const table7 = addArcherSheet(workbook, "Table 7", archerCompanySeverityTitle, month, [
    { width: 42 }, countColumn, countColumn, { ...countColumn, width: 18 }, { ...countColumn, width: 20 },
    countColumn, countColumn,
  ]);
  const { rows: companySeverityRows, note: companySeverityNote } = report.issuesByCompanyAndSeverity;
  let noteRow = 4;
  if (companySeverityRows) {
    const rows = addArcherTable(table7, archerCompanySeverityHeaders, companySeverityRows.map(archerCompanySeverityRowValues));
    rows.forEach((row, index) => wrapCompanyName(row, companySeverityRows[index].company));
    const total = rows[rows.length - 1];
    styleArcherTotalRow(total);
    noteRow = total.number + 2;
  }
  addArcherSheetNote(table7, noteRow, archerCompanySeverityHeaders.length, companySeverityNote.text);

  await downloadExcelWorkbook(workbook, `${archerReportFilename(report.period)}.xlsx`);
}

function wrapCompanyName(row: ExcelJS.Row, name: string) {
  row.getCell(1).alignment = { vertical: "middle", wrapText: true };
  const lines = name.split(/\r?\n/).reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 36)), 0);
  row.height = Math.min(408, Math.max(20, lines * 16));
}

function styleArcherTotalRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
  });
}

function addArcherSheetNote(sheet: ExcelJS.Worksheet, rowNumber: number, columns: number, text: string) {
  sheet.mergeCells(rowNumber, 1, rowNumber, columns);
  const row = sheet.getRow(rowNumber);
  const cell = row.getCell(1);
  cell.value = text;
  cell.font = { size: 11, color: { argb: "FF475569" } };
  cell.alignment = { vertical: "middle", wrapText: true };
  row.height = 28;
}

function addArcherSheet(
  workbook: ExcelJS.Workbook,
  name: string,
  title: string,
  month: string,
  columns: { width: number; numFmt?: string }[],
) {
  const sheet = workbook.addWorksheet(name, { views: [{ showGridLines: false }] });
  sheet.columns = columns.map(({ width, numFmt }) => ({
    width,
    style: { numFmt, alignment: { vertical: "middle", horizontal: numFmt ? "right" : "left" } },
  }));
  sheet.mergeCells(1, 1, 1, columns.length);
  sheet.getCell("A1").value = title;
  sheet.getCell("A1").font = { bold: true, size: 16, color: { argb: "FF0F172A" } };
  sheet.getRow(1).height = 26;
  sheet.mergeCells(2, 1, 2, columns.length);
  sheet.getCell("A2").value = month;
  sheet.getCell("A2").font = { size: 12, color: { argb: "FF475569" } };
  sheet.getRow(2).height = 20;
  return sheet;
}

function addArcherTable(sheet: ExcelJS.Worksheet, headers: string[], values: (string | number)[][]) {
  const header = sheet.getRow(4);
  header.values = headers;
  header.height = 22;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
  });

  const rows = sheet.addRows(values);
  rows.forEach((row, index) => {
    row.height = 20;
    if (index % 2 === 0) {
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      });
    }
  });
  return rows;
}

export interface ExportExcelOptions {
  result: WorkerResult;
  reportTitle?: string;
  primaryNumericColumn?: string;
  aiInsights?: string;
  showOriginalNames?: boolean;
}

/**
 * Resolves the primary numeric column to analyze.
 */
export function getPrimaryNumericColumn(result: WorkerResult, selected?: string): string {
  if (selected && result.summary.numericColumns.includes(selected)) {
    return selected;
  }
  if (result.summary.numericColumns.length > 0) {
    return result.summary.numericColumns[0];
  }
  return result.headers[0] || "Value";
}

/**
 * Calculates KPIs for the selected numeric column.
 */
export function calculateReportKpis(result: WorkerResult, col: string) {
  const stat = result.summary.columnStats[col];
  const rows = result.rows || result.previewRows || [];
  
  let total = 0;
  let count = 0;

  for (const r of rows) {
    const val = sanitizeNumeric(String(r[col] ?? ""));
    if (!isNaN(val)) {
      total += val;
      count++;
    }
  }

  const average = count > 0 ? total / count : (stat?.mean ?? 0);
  const rowCount = result.summary.totalRows;
  
  const colOutliers = result.evidenceJson.outliers.filter((o) => o.triggerColumn === col);
  const outlierCount = colOutliers.length > 0 ? colOutliers.length : result.evidenceJson.outliers.length;

  return {
    total,
    average,
    rowCount,
    outlierCount,
  };
}

/**
 * Extracts Top 10 Pareto data for the selected column.
 */
export function getParetoTop10(
  result: WorkerResult,
  numericCol: string,
  showOriginalNames: boolean = false
) {
  const paretoItem = result.evidenceJson.pareto.find((p) => p.column === numericCol)
    || result.evidenceJson.pareto[0];

  const firstSensitiveCol = result.maskedColumns[0];
  const labelCol = firstSensitiveCol || result.headers.find((h) => h !== numericCol) || result.headers[0];

  if (!paretoItem || !paretoItem.top10 || paretoItem.top10.length === 0) {
    // Fallback: derive from rows
    const rows = [...(result.rows || result.previewRows || [])];
    rows.sort((a, b) => {
      const vA = sanitizeNumeric(String(a[numericCol] ?? ""));
      const vB = sanitizeNumeric(String(b[numericCol] ?? ""));
      return (isNaN(vB) ? 0 : vB) - (isNaN(vA) ? 0 : vA);
    });

    const top10Rows = rows.slice(0, 10);
    const sumTotal = rows.reduce((acc, r) => {
      const v = sanitizeNumeric(String(r[numericCol] ?? ""));
      return acc + (isNaN(v) ? 0 : v);
    }, 0);

    return top10Rows.map((r, idx) => {
      let label = r[labelCol] || `Item #${idx + 1}`;
      if (showOriginalNames && result.reverseMaskingMap[label]) {
        label = result.reverseMaskingMap[label];
      }
      const val = sanitizeNumeric(String(r[numericCol] ?? "")) || 0;
      const share = sumTotal > 0 ? val / sumTotal : 0;
      return { rank: idx + 1, label, value: val, share };
    });
  }

  const grandTotal = paretoItem.total || 1;
  return paretoItem.top10.map((r, idx) => {
    let label = r[labelCol] || r.item || r.name || `Item #${idx + 1}`;
    if (showOriginalNames && result.reverseMaskingMap[label]) {
      label = result.reverseMaskingMap[label];
    }
    const val = sanitizeNumeric(String(r[numericCol] ?? "")) || 0;
    const share = grandTotal > 0 ? val / grandTotal : 0;
    return { rank: idx + 1, label, value: val, share };
  });
}

/**
 * Builds and downloads a multi-sheet formatted Excel workbook (.xlsx).
 */
export async function exportExcelWorkbook(options: ExportExcelOptions): Promise<void> {
  const {
    result,
    reportTitle = result.sourceName || "Executive_Report",
    showOriginalNames = false,
  } = options;

  const primaryCol = getPrimaryNumericColumn(result, options.primaryNumericColumn);
  const kpis = calculateReportKpis(result, primaryCol);
  const paretoData = getParetoTop10(result, primaryCol, showOriginalNames);
  const aiInsights = options.aiInsights || "การกระจายตัวของข้อมูลแสดงให้เห็นกลุ่มลูกค้าสำคัญที่สร้างมูลค่าหลัก (Pareto Distribution) ควบคู่กับรายการผิดปกติที่ต้องติดตามตรวจสอบ";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Local-First Parser & Export Studio";
  workbook.created = new Date();

  // Colors & Common Styles
  const darkSlateArgb = "FF1E293B"; // #1E293B
  const whiteArgb = "FFFFFFFF";
  const lightZebraArgb = "FFF8FAFC"; // #F8FAFC
  const borderArgb = "FFE2E8F0"; // #E2E8F0
  const kpiBoxBgArgb = "FFF1F5F9"; // #F1F5F9
  const calloutBgArgb = "FFF0F9FF"; // #F0F9FF
  const calloutBorderArgb = "FFBAE6FD"; // #BAE6FD

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: borderArgb } },
    left: { style: "thin", color: { argb: borderArgb } },
    bottom: { style: "thin", color: { argb: borderArgb } },
    right: { style: "thin", color: { argb: borderArgb } },
  };

  // ════════════════════════════════════════════════════════════════════════════
  // SHEET 1: Executive_Summary
  // ════════════════════════════════════════════════════════════════════════════
  const wsSummary = workbook.addWorksheet("Executive_Summary", {
    views: [{ showGridLines: true }],
  });

  // Title Block
  wsSummary.mergeCells("A1:F1");
  const titleCell = wsSummary.getCell("A1");
  titleCell.value = reportTitle;
  titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: darkSlateArgb } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  wsSummary.getRow(1).height = 28;

  wsSummary.mergeCells("A2:F2");
  const metaCell = wsSummary.getCell("A2");
  metaCell.value = `วันที่สร้าง: ${new Date().toLocaleDateString("th-TH")} | แหล่งที่มา: ${result.sourceName} | วิเคราะห์คอลัมน์: ${primaryCol} | รายการทั้งหมด: ${result.summary.totalRows.toLocaleString()} แถว`;
  metaCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF64748B" } };
  metaCell.alignment = { vertical: "middle", horizontal: "left" };
  wsSummary.getRow(2).height = 18;

  // KPI Summary Block
  wsSummary.getCell("A4").value = "ตัวชี้วัดสำคัญ (Key Performance Indicators)";
  wsSummary.getCell("A4").font = { name: "Calibri", size: 12, bold: true, color: { argb: darkSlateArgb } };
  wsSummary.getRow(4).height = 22;

  const kpiLabels = [
    `ยอดรวม (${primaryCol})`,
    `ค่าเฉลี่ย (${primaryCol})`,
    "จำนวนแถวทั้งหมด (Rows)",
    "รายการผิดปกติ (Outliers > 2 SD)",
  ];
  const kpiValues = [
    kpis.total,
    kpis.average,
    kpis.rowCount,
    kpis.outlierCount,
  ];
  const kpiFormats = ["#,##0.00", "#,##0.00", "#,##0", "#,##0"];

  // Header row for KPIs
  const kpiHeaderRow = wsSummary.getRow(5);
  kpiHeaderRow.height = 24;
  kpiLabels.forEach((label, idx) => {
    const colNum = idx + 1;
    const cell = kpiHeaderRow.getCell(colNum);
    cell.value = label;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: whiteArgb } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: darkSlateArgb } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = thinBorder;
  });

  // Value row for KPIs
  const kpiValRow = wsSummary.getRow(6);
  kpiValRow.height = 28;
  kpiValues.forEach((val, idx) => {
    const colNum = idx + 1;
    const cell = kpiValRow.getCell(colNum);
    cell.value = val;
    cell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF0F172A" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: kpiBoxBgArgb } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.numFmt = kpiFormats[idx];
    cell.border = thinBorder;
  });

  // AI Executive Insights Block
  wsSummary.getCell("A8").value = "ข้อคิดเห็นและสรุปเชิงบริหาร (AI Executive Insights)";
  wsSummary.getCell("A8").font = { name: "Calibri", size: 12, bold: true, color: { argb: darkSlateArgb } };
  wsSummary.getRow(8).height = 22;

  wsSummary.mergeCells("A9:F10");
  const insightCell = wsSummary.getCell("A9");
  insightCell.value = aiInsights;
  insightCell.font = { name: "Calibri", size: 10, color: { argb: "FF0369A1" } };
  insightCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: calloutBgArgb } };
  insightCell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
  insightCell.border = {
    top: { style: "thin", color: { argb: calloutBorderArgb } },
    left: { style: "thin", color: { argb: calloutBorderArgb } },
    bottom: { style: "thin", color: { argb: calloutBorderArgb } },
    right: { style: "thin", color: { argb: calloutBorderArgb } },
  };

  // Pareto Top 10 Table
  const paretoStartRow = 12;
  wsSummary.getCell(`A${paretoStartRow}`).value = `ตารางสัดส่วนยอดสูงสุด 10 อันดับแรก (Pareto Top 10 Distribution: ${primaryCol})`;
  wsSummary.getCell(`A${paretoStartRow}`).font = { name: "Calibri", size: 12, bold: true, color: { argb: darkSlateArgb } };
  wsSummary.getRow(paretoStartRow).height = 22;

  const paretoHeaders = ["อันดับ", "รายการ / หน่วยงาน", `มูลค่า (${primaryCol})`, "สัดส่วน (%)", "สะสม (%)"];
  const pHeaderRow = wsSummary.getRow(paretoStartRow + 1);
  pHeaderRow.height = 24;
  paretoHeaders.forEach((h, i) => {
    const cell = pHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: whiteArgb } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: darkSlateArgb } };
    cell.alignment = { vertical: "middle", horizontal: i === 1 ? "left" : "center" };
    cell.border = thinBorder;
  });

  let cumulativeShare = 0;
  paretoData.forEach((item, idx) => {
    cumulativeShare += item.share;
    const rIdx = paretoStartRow + 2 + idx;
    const row = wsSummary.getRow(rIdx);
    row.height = 20;

    const isZebra = idx % 2 === 1;
    const bgArgb = isZebra ? lightZebraArgb : whiteArgb;

    const c1 = row.getCell(1);
    c1.value = item.rank;
    c1.alignment = { vertical: "middle", horizontal: "center" };

    const c2 = row.getCell(2);
    c2.value = item.label;
    c2.alignment = { vertical: "middle", horizontal: "left" };

    const c3 = row.getCell(3);
    c3.value = item.value;
    c3.numFmt = "#,##0.00";
    c3.alignment = { vertical: "middle", horizontal: "right" };

    const c4 = row.getCell(4);
    c4.value = item.share;
    c4.numFmt = "0.00%";
    c4.alignment = { vertical: "middle", horizontal: "right" };

    const c5 = row.getCell(5);
    c5.value = cumulativeShare;
    c5.numFmt = "0.00%";
    c5.alignment = { vertical: "middle", horizontal: "right" };

    [c1, c2, c3, c4, c5].forEach((c) => {
      c.font = { name: "Calibri", size: 10 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgArgb } };
      c.border = thinBorder;
    });
  });

  // Outliers Table
  const outlierStartRow = paretoStartRow + 3 + paretoData.length;
  wsSummary.getCell(`A${outlierStartRow}`).value = "รายการค่าผิดปกติทางสถิติ (Statistical Outliers > 2 SD)";
  wsSummary.getCell(`A${outlierStartRow}`).font = { name: "Calibri", size: 12, bold: true, color: { argb: darkSlateArgb } };
  wsSummary.getRow(outlierStartRow).height = 22;

  const outlierHeaders = ["ลำดับแถว", "คอลัมน์ที่ผิดปกติ", "Z-Score", "ทิศทาง (Direction)", "ข้อมูลประกอบ"];
  const oHeaderRow = wsSummary.getRow(outlierStartRow + 1);
  oHeaderRow.height = 24;
  outlierHeaders.forEach((h, i) => {
    const cell = oHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: whiteArgb } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: darkSlateArgb } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = thinBorder;
  });

  const outlierList = result.evidenceJson.outliers.slice(0, 15);
  if (outlierList.length === 0) {
    const emptyRow = wsSummary.getRow(outlierStartRow + 2);
    wsSummary.mergeCells(`A${outlierStartRow + 2}:E${outlierStartRow + 2}`);
    const emptyCell = emptyRow.getCell(1);
    emptyCell.value = "ไม่พบรายการที่มีค่าเบี่ยงเบนเกิน 2 ส่วนเบี่ยงเบนมาตรฐาน (No statistical outliers detected)";
    emptyCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF64748B" } };
    emptyCell.alignment = { vertical: "middle", horizontal: "center" };
    emptyCell.border = thinBorder;
    emptyRow.height = 22;
  } else {
    outlierList.forEach((o, idx) => {
      const rIdx = outlierStartRow + 2 + idx;
      const row = wsSummary.getRow(rIdx);
      row.height = 20;

      const isZebra = idx % 2 === 1;
      const bgArgb = isZebra ? lightZebraArgb : whiteArgb;

      const c1 = row.getCell(1);
      c1.value = o.rowIndex + 1;
      c1.alignment = { vertical: "middle", horizontal: "center" };

      const c2 = row.getCell(2);
      c2.value = o.triggerColumn;
      c2.alignment = { vertical: "middle", horizontal: "left" };

      const c3 = row.getCell(3);
      c3.value = o.zScore;
      c3.numFmt = "0.00";
      c3.alignment = { vertical: "middle", horizontal: "center" };

      const c4 = row.getCell(4);
      c4.value = o.direction.toUpperCase();
      c4.alignment = { vertical: "middle", horizontal: "center" };

      // Sample context from row
      const firstEntry = Object.entries(o.row).find(([k]) => k !== o.triggerColumn);
      let contextText = firstEntry ? `${firstEntry[0]}: ${firstEntry[1]}` : "";
      if (showOriginalNames) {
        for (const [masked, original] of Object.entries(result.reverseMaskingMap)) {
          if (contextText.includes(masked)) {
            contextText = contextText.replace(masked, original);
          }
        }
      }
      const c5 = row.getCell(5);
      c5.value = contextText;
      c5.alignment = { vertical: "middle", horizontal: "left" };

      [c1, c2, c3, c4, c5].forEach((c) => {
        c.font = { name: "Calibri", size: 10 };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgArgb } };
        c.border = thinBorder;
      });
    });
  }

  // Auto-fit columns for Executive_Summary
  wsSummary.columns = [
    { width: 14 },
    { width: 34 },
    { width: 22 },
    { width: 18 },
    { width: 26 },
    { width: 16 },
  ];

  // ════════════════════════════════════════════════════════════════════════════
  // SHEET 2: Cleaned_Data
  // ════════════════════════════════════════════════════════════════════════════
  const wsData = workbook.addWorksheet("Cleaned_Data", {
    views: [{ state: "frozen", ySplit: 1, showGridLines: true }],
  });

  const headers = result.headers;
  const allRows = result.rows || result.previewRows || [];

  // Add Header Row
  const dataHeaderRow = wsData.getRow(1);
  dataHeaderRow.height = 26;
  headers.forEach((h, idx) => {
    const cell = dataHeaderRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: whiteArgb } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: darkSlateArgb } };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = thinBorder;
  });

  // Populate Data Rows
  const numericSet = new Set(result.summary.numericColumns);

  allRows.forEach((r, rowIdx) => {
    const rowNum = rowIdx + 2;
    const row = wsData.getRow(rowNum);
    row.height = 19;
    const isZebra = rowIdx % 2 === 1;
    const bgArgb = isZebra ? lightZebraArgb : whiteArgb;

    headers.forEach((h, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      let rawVal = r[h] ?? "";

      // Unmask if requested
      if (showOriginalNames && result.maskedColumns.includes(h)) {
        if (result.reverseMaskingMap[rawVal]) {
          rawVal = result.reverseMaskingMap[rawVal];
        }
      }

      if (numericSet.has(h)) {
        const num = sanitizeNumeric(String(rawVal));
        if (!isNaN(num)) {
          cell.value = num;
          cell.numFmt = "#,##0.00";
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.value = rawVal;
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      } else {
        cell.value = rawVal;
        cell.alignment = { vertical: "middle", horizontal: "left" };
      }

      cell.font = { name: "Calibri", size: 10 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgArgb } };
      cell.border = thinBorder;
    });
  });

  // Enable AutoFilter
  if (headers.length > 0 && allRows.length > 0) {
    wsData.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: allRows.length + 1, column: headers.length },
    };
  }

  // Auto-fit column widths for Cleaned_Data
  headers.forEach((h, idx) => {
    let maxLen = h.length;
    const sampleLimit = Math.min(allRows.length, 50);
    for (let i = 0; i < sampleLimit; i++) {
      const strVal = String(allRows[i][h] ?? "");
      if (strVal.length > maxLen) {
        maxLen = strVal.length;
      }
    }
    const col = wsData.getColumn(idx + 1);
    col.width = Math.min(Math.max(maxLen + 4, 12), 45);
  });

  const safeFilename = reportTitle.replace(/[/\\?%*:|"<>]/g, "_");
  await downloadExcelWorkbook(workbook, `${safeFilename}.xlsx`);
}

async function downloadExcelWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(blob, filename);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
