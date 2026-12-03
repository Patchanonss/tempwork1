import jsPDF from "jspdf";
import autoTable, { type CellHookData, type UserOptions } from "jspdf-autotable";
import type { WorkerResult } from "@/types/dataset";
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
  archerSlaHeaders,
  archerSlaRowCounts,
  archerSlaTitle,
  archerTableHeaders,
  archerTableRows,
  formatArcherMonth,
  formatArcherPercent,
  type ArcherGroupedStatusReport,
  type ArcherReport,
} from "./archer-report";
import {
  getPrimaryNumericColumn,
  calculateReportKpis,
  getParetoTop10,
} from "./export-excel";

const summaryTableStyles = {
  theme: "striped",
  styles: { font: "helvetica", fontSize: 9, cellPadding: 2.5, textColor: [15, 23, 42] },
  headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
  alternateRowStyles: { fillColor: [241, 245, 249] },
} satisfies UserOptions;

function styleSummaryCell({ cell, column, row, section, table }: CellHookData, firstNumericColumn: number) {
  if (section === "head" && column.index >= firstNumericColumn) cell.styles.halign = "right";
  if (section === "body" && row.index === table.body.length - 1) {
    cell.styles.fontStyle = "bold";
    cell.styles.fillColor = [226, 232, 240];
  }
}

export async function exportArcherPdf(report: ArcherReport): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const month = formatArcherMonth(report.period);
  const margin = 18;
  const tableMargin = { left: margin, right: margin };
  const pageTitleY = 24;
  const contentWidth = doc.internal.pageSize.getWidth() - 2 * margin;

  doc.setProperties({ title: `Archer Report - ${month}` });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text("Archer Report", margin, 25);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(71, 85, 105);
  doc.text(month, margin, 34);

  function sectionTitle(title: string, y: number) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
  }

  function wrapNotes(notes: string[]): string[][] {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    return notes.map((text) => doc.splitTextToSize(text, contentWidth));
  }

  const noteHeight = (lines: string[]) => 4 * lines.length + 2;

  function writeNotes(notes: string[], y: number) {
    doc.setTextColor(71, 85, 105);
    for (const lines of wrapNotes(notes)) {
      doc.text(lines, margin, y);
      y += noteHeight(lines);
    }
    return y;
  }

  function nextSectionHeading(previousBottom: number, minimumSpace: number) {
    const headingY = previousBottom + 12;
    if (headingY + minimumSpace <= doc.internal.pageSize.getHeight() - margin) return headingY;
    doc.addPage();
    return pageTitleY;
  }

  const countColumns = {
    1: { cellWidth: 44, halign: "right" },
    2: { cellWidth: 44, halign: "right" },
  } satisfies NonNullable<UserOptions["columnStyles"]>;
  let periodBottom = 51;
  sectionTitle(archerPeriodTitle, 46);
  autoTable(doc, {
    ...summaryTableStyles,
    startY: 51,
    margin: tableMargin,
    columnStyles: countColumns,
    head: [archerPeriodHeaders],
    body: archerPeriodRowValues(report),
    didParseCell: (cell) => styleSummaryCell(cell, 1),
    didDrawPage: ({ cursor }) => { if (cursor) periodBottom = cursor.y; },
  });

  const workloadHeading = nextSectionHeading(periodBottom, 80);
  let workloadBottom = workloadHeading + 5;
  sectionTitle("Table 2", workloadHeading);
  autoTable(doc, {
    ...summaryTableStyles,
    startY: workloadBottom,
    margin: tableMargin,
    styles: { ...summaryTableStyles.styles, fontSize: 10, cellPadding: 3 },
    headStyles: { ...summaryTableStyles.headStyles, halign: "right" },
    columnStyles: countColumns,
    head: [[{ content: archerTableHeaders[0], styles: { halign: "left" } }, ...archerTableHeaders.slice(1)]],
    body: archerTableRows(report),
    didDrawPage: ({ cursor }) => { if (cursor) workloadBottom = cursor.y; },
  });

  const sla = report.slaBySeverity;
  const slaNotes = sla.notes.map(({ text }) => text);
  const slaNoteSpace = wrapNotes(slaNotes).reduce((height, lines) => height + noteHeight(lines), 0);
  const slaHeading = nextSectionHeading(workloadBottom, (sla.rows ? 78 : 7) + slaNoteSpace);
  sectionTitle(archerSlaTitle, slaHeading);
  let notesY = slaHeading + 7;
  if (sla.rows) {
    autoTable(doc, {
      ...summaryTableStyles,
      startY: slaHeading + 5,
      margin: tableMargin,
      columnStyles: {
        0: { cellWidth: 29 },
        1: { cellWidth: 35 },
        2: { cellWidth: 19, halign: "right" },
        3: { cellWidth: 21, halign: "right" },
        4: { cellWidth: 21, halign: "right" },
        5: { cellWidth: 24.5, halign: "right" },
        6: { cellWidth: 24.5, halign: "right" },
      },
      head: [archerSlaHeaders],
      body: sla.rows.map((row) => [
        ...archerSlaRowCounts(row),
        formatArcherPercent(row.withinShare),
        formatArcherPercent(row.beyondShare),
      ]),
      didParseCell: (cell) => styleSummaryCell(cell, 2),
      didDrawPage: ({ cursor }) => { if (cursor) notesY = cursor.y + 7; },
    });
  }

  const afterSla = writeNotes(slaNotes, notesY);

  const { rows: companyRows, note: companyNote } = report.issuesByCompany;
  const usesThai = companyRows?.some(({ company }) => /[\u0E00-\u0E7F]/u.test(company));
  const fontBase64 = usesThai ? await loadThaiFontBase64({ localOnly: true }) : null;
  if (fontBase64) {
    doc.addFileToVFS("Sarabun-Regular.ttf", fontBase64);
    doc.addFont("Sarabun-Regular.ttf", "Sarabun", "normal");
  }

  function drawCompanyTable(
    title: string,
    note: string,
    table: Pick<UserOptions, "head" | "body" | "columnStyles">,
  ) {
    const tableTop = 51;
    let bottom = tableTop;
    doc.addPage();
    autoTable(doc, {
      ...summaryTableStyles,
      ...table,
      startY: tableTop,
      margin: { ...tableMargin, top: tableTop, bottom: margin },
      showHead: "everyPage",
      rowPageBreak: "avoid",
      willDrawPage: () => {
        sectionTitle(title, pageTitleY);
        writeNotes([month, note], pageTitleY + 8);
      },
      didParseCell: (data) => {
        styleSummaryCell(data, 1);
        const { cell, column, row, section, table } = data;
        if (fontBase64 && column.index === 0 && section === "body" && row.index < table.body.length - 1) {
          cell.styles.font = "Sarabun";
        }
      },
      didDrawPage: ({ cursor }) => { if (cursor) bottom = cursor.y; },
    });
    return bottom;
  }

  let afterCompany = afterSla;
  if (companyRows) {
    afterCompany = drawCompanyTable(archerCompanyTitle, companyNote, {
      columnStyles: {
        0: { cellWidth: 65 },
        1: { cellWidth: 19, halign: "right" },
        2: { cellWidth: 17, halign: "right" },
        3: { cellWidth: 20, halign: "right" },
        4: { cellWidth: 25, halign: "right" },
        5: { cellWidth: 28, halign: "right" },
      },
      head: [archerCompanyHeaders],
      body: companyRows.map((row) => archerCompanyRowValues(row, formatArcherPercent)),
    });
  } else {
    const headingY = nextSectionHeading(afterSla, 26);
    sectionTitle(archerCompanyTitle, headingY);
    afterCompany = writeNotes([month, companyNote], headingY + 8);
  }

  function drawGroupedStatusSection(status: ArcherGroupedStatusReport, previousBottom: number, minimumSpace: number) {
    const headingY = nextSectionHeading(previousBottom, status.rows ? minimumSpace : 26);
    const notes = [month, ...status.notes.map(({ text }) => text)];
    sectionTitle(status.title, headingY);
    const tableTop = writeNotes(notes, headingY + 8) + 1;
    if (!status.rows) return tableTop;

    let tableBottom = tableTop;
    autoTable(doc, {
      ...summaryTableStyles,
      startY: tableTop,
      margin: { ...tableMargin, top: pageTitleY + tableTop - headingY, bottom: margin },
      showHead: "everyPage",
      rowPageBreak: "avoid",
      columnStyles: {
        0: { cellWidth: 60 },
        1: { cellWidth: 23, halign: "right" },
        2: { cellWidth: 25, halign: "right" },
        3: { cellWidth: 31, halign: "right" },
        4: { cellWidth: 35, halign: "right" },
      },
      head: [status.headers],
      body: status.rows.map((row) => archerGroupedStatusRowValues(row, formatArcherPercent)),
      didParseCell: (cell) => styleSummaryCell(cell, 1),
      willDrawPage: ({ pageNumber }) => {
        if (pageNumber > 1) {
          sectionTitle(status.title, pageTitleY);
          writeNotes(notes, pageTitleY + 8);
        }
      },
      didDrawPage: ({ cursor }) => { if (cursor) tableBottom = cursor.y; },
    });
    return tableBottom;
  }

  const afterSeverity = drawGroupedStatusSection(report.issueStatusBySeverity, afterCompany, 103);
  const afterDefectType = drawGroupedStatusSection(report.issueStatusByDefectType, afterSeverity, 72);

  const { rows: companySeverityRows, note: companySeverityNote } = report.issuesByCompanyAndSeverity;
  if (companySeverityRows) {
    drawCompanyTable(archerCompanySeverityTitle, companySeverityNote.text, {
      columnStyles: {
        0: { cellWidth: 56 },
        1: { cellWidth: 16, halign: "right" },
        2: { cellWidth: 16, halign: "right" },
        3: { cellWidth: 20, halign: "right" },
        4: { cellWidth: 23, halign: "right" },
        5: { cellWidth: 16, halign: "right" },
        6: { cellWidth: 27, halign: "right" },
      },
      head: [archerCompanySeverityHeaders],
      body: companySeverityRows.map(archerCompanySeverityRowValues),
    });
  } else {
    const headingY = nextSectionHeading(afterDefectType, 26);
    sectionTitle(archerCompanySeverityTitle, headingY);
    writeNotes([month, companySeverityNote.text], headingY + 8);
  }

  doc.save(`${archerReportFilename(report.period)}.pdf`);
}

export interface ExportPdfOptions {
  result: WorkerResult;
  reportTitle?: string;
  primaryNumericColumn?: string;
  aiInsights?: string;
  showOriginalNames?: boolean;
}

let cachedFontBase64: string | null = null;

/**
 * Loads a Thai-compatible font (Sarabun-Regular.ttf).
 * Tries local static path first, then CDN fallback.
 */
export async function loadThaiFontBase64({ localOnly = false } = {}): Promise<string | null> {
  if (cachedFontBase64) return cachedFontBase64;

  const fontUrls = [
    "/fonts/Sarabun-Regular.ttf",
    "https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-Regular.ttf",
    "https://cdn.jsdelivr.net/gh/google/fonts/ofl/sarabun/Sarabun-Regular.ttf",
  ];

  for (const url of localOnly ? fontUrls.slice(0, 1) : fontUrls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const buffer = await res.arrayBuffer();
        let binary = "";
        const bytes = new Uint8Array(buffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        cachedFontBase64 = btoa(binary);
        return cachedFontBase64;
      }
    } catch {
      // try next url
    }
  }

  console.warn("Thai font could not be loaded; falling back to default PDF font.");
  return null;
}

/**
 * Generates an executive A4 PDF report matching the live preview studio.
 */
export async function exportPdfReport(options: ExportPdfOptions): Promise<void> {
  const {
    result,
    reportTitle = result.sourceName || "Executive_Report",
    showOriginalNames = false,
  } = options;

  const primaryCol = getPrimaryNumericColumn(result, options.primaryNumericColumn);
  const kpis = calculateReportKpis(result, primaryCol);
  const paretoData = getParetoTop10(result, primaryCol, showOriginalNames);
  const aiInsights = options.aiInsights || "การกระจายตัวของข้อมูลแสดงให้เห็นกลุ่มลูกค้าสำคัญที่สร้างมูลค่าหลัก (Pareto Distribution) ควบคู่กับรายการผิดปกติที่ต้องติดตามตรวจสอบ";

  // Create A4 PDF (210 x 297 mm)
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const fontBase64 = await loadThaiFontBase64();
  const fontName = fontBase64 ? "Sarabun" : "helvetica";

  if (fontBase64) {
    doc.addFileToVFS("Sarabun-Regular.ttf", fontBase64);
    doc.addFont("Sarabun-Regular.ttf", "Sarabun", "normal");
    doc.setFont("Sarabun", "normal");
  }

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182 mm
  let currentY = 14;

  // 1. Top Decorative Accent Line & Header Banner
  doc.setFillColor(30, 41, 59); // #1E293B (Dark Slate)
  doc.rect(marginX, currentY, contentWidth, 22, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont(fontName, "bold");
  doc.setFontSize(14);
  doc.text(reportTitle, marginX + 6, currentY + 9);

  doc.setFont(fontName, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225); // Slate 300
  const metaLine = `วันที่พิมพ์: ${new Date().toLocaleDateString("th-TH")}   |   แหล่งข้อมูล: ${result.sourceName}   |   การวิเคราะห์: ${primaryCol}   |   ทั้งหมด: ${result.summary.totalRows.toLocaleString()} รายการ`;
  doc.text(metaLine, marginX + 6, currentY + 16);

  currentY += 28;

  // 2. 4 KPI Summary Cards
  const cardGap = 4;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const cardHeight = 18;

  const kpiItems = [
    {
      label: `ยอดรวม (${primaryCol})`,
      value: kpis.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      color: [2, 132, 199], // sky-600
    },
    {
      label: `ค่าเฉลี่ย (${primaryCol})`,
      value: kpis.average.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      color: [79, 70, 229], // indigo-600
    },
    {
      label: "จำนวนแถว (Rows)",
      value: kpis.rowCount.toLocaleString(),
      color: [16, 185, 129], // emerald-600
    },
    {
      label: "ค่าผิดปกติ (Outliers)",
      value: `${kpis.outlierCount} แถว`,
      color: [249, 115, 22], // orange-500
    },
  ];

  kpiItems.forEach((item, idx) => {
    const cardX = marginX + idx * (cardWidth + cardGap);
    
    // Background card box
    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, currentY, cardWidth, cardHeight, 1.5, 1.5, "FD");

    // Label
    doc.setFont(fontName, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(item.label, cardX + cardWidth / 2, currentY + 5.5, { align: "center" });

    // Value
    doc.setFont(fontName, "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(item.value, cardX + cardWidth / 2, currentY + 13, { align: "center" });
  });

  currentY += cardHeight + 8;

  // 3. AI Executive Insights Box
  doc.setFillColor(240, 249, 255); // sky-50
  doc.setDrawColor(186, 230, 253); // sky-200
  doc.setLineWidth(0.4);
  
  // Calculate text height
  doc.setFont(fontName, "normal");
  doc.setFontSize(8.5);
  const splitInsights = doc.splitTextToSize(aiInsights, contentWidth - 12);
  const insightsBoxHeight = Math.max(18, splitInsights.length * 4.5 + 10);
  
  doc.roundedRect(marginX, currentY, contentWidth, insightsBoxHeight, 1.5, 1.5, "FD");

  // Title icon / label inside box
  doc.setFont(fontName, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(3, 105, 161); // sky-700
  doc.text("💡 ข้อคิดเห็นเชิงบริหาร (AI Executive Insights)", marginX + 6, currentY + 6);

  // Insights text
  doc.setFont(fontName, "normal");
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59); // slate-800
  doc.text(splitInsights, marginX + 6, currentY + 12);

  currentY += insightsBoxHeight + 8;

  // 4. Section: Pareto Top 10 Table
  doc.setFont(fontName, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`ตารางสัดส่วน 10 อันดับแรก (Pareto Top 10 Distribution: ${primaryCol})`, marginX, currentY);
  currentY += 3;

  const paretoBody = paretoData.map((p) => [
    `#${p.rank}`,
    p.label,
    p.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    `${(p.share * 100).toFixed(2)}%`,
  ]);

  autoTable(doc, {
    startY: currentY,
    margin: { left: marginX, right: marginX },
    theme: "plain",
    styles: {
      font: fontName,
      fontSize: 8,
      cellPadding: 2,
      textColor: [51, 65, 85],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      font: fontName,
      fontSize: 8,
      halign: "left",
    },
    columnStyles: {
      0: { cellWidth: 16, halign: "center" },
      1: { cellWidth: "auto", halign: "left" },
      2: { cellWidth: 38, halign: "right" },
      3: { cellWidth: 26, halign: "right" },
    },
    head: [["อันดับ", "รายการ / หน่วยงาน", `มูลค่า (${primaryCol})`, "สัดส่วน (%)"]],
    body: paretoBody,
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 8;

  // Check if we need a new page for Outliers
  if (currentY > pageHeight - 65) {
    doc.addPage();
    currentY = 16;
  }

  // 5. Section: Outliers Table
  doc.setFont(fontName, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text("รายการค่าผิดปกติทางสถิติ (Statistical Outliers > 2 SD)", marginX, currentY);
  currentY += 3;

  const outlierRows = result.evidenceJson.outliers.slice(0, 10).map((o) => {
    let context = "";
    const firstCol = Object.entries(o.row).find(([k]) => k !== o.triggerColumn);
    if (firstCol) {
      context = `${firstCol[0]}: ${firstCol[1]}`;
    }
    if (showOriginalNames) {
      for (const [masked, original] of Object.entries(result.reverseMaskingMap)) {
        if (context.includes(masked)) {
          context = context.replace(masked, original);
        }
      }
    }

    return [
      `แถว ${o.rowIndex + 1}`,
      o.triggerColumn,
      `${o.zScore.toFixed(2)}`,
      o.direction === "high" ? "สูงกว่าปกติ (High)" : "ต่ำกว่าปกติ (Low)",
      context || "-",
    ];
  });

  if (outlierRows.length === 0) {
    outlierRows.push(["-", "-", "-", "-", "ไม่พบรายการที่มีค่าเบี่ยงเบนเกิน 2 ส่วนเบี่ยงเบนมาตรฐาน"]);
  }

  autoTable(doc, {
    startY: currentY,
    margin: { left: marginX, right: marginX },
    theme: "plain",
    styles: {
      font: fontName,
      fontSize: 8,
      cellPadding: 2,
      textColor: [51, 65, 85],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      font: fontName,
      fontSize: 8,
      halign: "left",
    },
    columnStyles: {
      0: { cellWidth: 20, halign: "center" },
      1: { cellWidth: 35, halign: "left" },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 32, halign: "center" },
      4: { cellWidth: "auto", halign: "left" },
    },
    head: [["แถวที่", "คอลัมน์", "Z-Score", "ทิศทาง", "ข้อมูลประกอบ"]],
    body: outlierRows,
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  // 6. Footer on all pages
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont(fontName, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);

    doc.text(
      "สร้างโดย Local-First Parser & Export Studio • ประมวลผลบนเครื่องของคุณ 100% 🔒",
      marginX,
      pageHeight - 6
    );
    doc.text(`หน้า ${i} จาก ${totalPages}`, pageWidth - marginX, pageHeight - 6, {
      align: "right",
    });
  }

  const safeFilename = reportTitle.replace(/[/\\?%*:|"<>]/g, "_");
  doc.save(`${safeFilename}.pdf`);
}
