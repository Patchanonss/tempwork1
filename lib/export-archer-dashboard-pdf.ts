import { jsPDF } from "jspdf";
import { dashboardSeverityLabels, type ArcherDashboardData } from "@/lib/archer-dashboard";
import { loadThaiFontBase64 } from "@/lib/export-pdf";

const ink = "#17243b";
const quiet = "#52627a";
const lineColor = "#dce5f0";
const blue = "#3b5fce";
const teal = "#087f79";
const orange = "#ad4d20";
const margin = 27;
const gap = 9;
const thai = /[\u0e00-\u0e7f]/;

type Bounds = { x: number; y: number; w: number; h: number };
type Series = { color: string; values: number[]; annotations?: string[] };

export async function exportArcherDashboardPdf(data: ArcherDashboardData): Promise<void> {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const fontBase64 = thai.test(JSON.stringify(data)) ? await loadThaiFontBase64({ localOnly: true }) : null;
  if (fontBase64) {
    doc.addFileToVFS("Sarabun-Regular.ttf", fontBase64);
    doc.addFont("Sarabun-Regular.ttf", "Sarabun", "normal");
  }
  const width = doc.internal.pageSize.getWidth() - 2 * margin;
  const height = doc.internal.pageSize.getHeight();
  const wide = (width - gap) * 2 / 3;
  const half = (width - gap) / 2;
  const right = margin + width;
  const hasInsights = data.insights.some(Boolean);
  const companyLimit = 7;
  const companies = data.companies.length > companyLimit
    ? [...data.companies].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, companyLimit)
    : data.companies;

  function text(value: string | number, x: number, y: number, {
    size = 10, color = ink, bold = false, align = "left", maxWidth,
  }: { size?: number; color?: string; bold?: boolean; align?: "left" | "center" | "right"; maxWidth?: number } = {}) {
    let label = String(value);
    setTextFont(label, size, bold);
    doc.setTextColor(color);
    if (maxWidth && doc.getTextWidth(label) > maxWidth) {
      const suffix = "…";
      const glyphs = Array.from(label);
      while (glyphs.length && doc.getTextWidth(glyphs.join("") + suffix) > maxWidth) glyphs.pop();
      label = glyphs.join("") + suffix;
    }
    doc.text(label, x, y, { align });
  }

  function setTextFont(value: string, size: number, bold = false) {
    const useThai = !!fontBase64 && thai.test(value);
    doc.setFont(useThai ? "Sarabun" : "helvetica", bold && !useThai ? "bold" : "normal").setFontSize(size);
  }

  function wrap(value: string, x: number, y: number, available: number, size = 10, color = quiet, maxLines = 2) {
    setTextFont(value, size);
    const lines: string[] = doc.splitTextToSize(value, available);
    lines.slice(0, maxLines).forEach((part, index) => {
      const content = index === maxLines - 1 && lines.length > maxLines ? part + "…" : part;
      text(content, x, y + index * (size + 3), { size, color, maxWidth: available });
    });
  }

  function rectangle({ x, y, w, h }: Bounds, fill = "#ffffff", stroke = lineColor) {
    doc.setFillColor(fill).setDrawColor(stroke).setLineWidth(0.8);
    doc.roundedRect(x, y, w, h, 7, 7, "FD");
  }

  function panel(bounds: Bounds, title: string, subtitle?: string) {
    rectangle(bounds);
    text(title, bounds.x + 11, bounds.y + 20, { bold: true, size: 14 });
    if (subtitle) text(subtitle, bounds.x + 11, bounds.y + 35, {
      color: quiet, size: 9, maxWidth: bounds.w - 22,
    });
  }

  function header(title: string) {
    text(title, margin, 49, { bold: true, size: 25 });
    text(data.period, right, 49, { color: quiet, align: "right" });
  }

  function footer(page: number) {
    text(`Source workbook: ${data.source}`, margin, height - 17, {
      color: quiet, size: 8, maxWidth: width - 45,
    });
    text(`${page} / 3`, right, height - 17, { color: quiet, size: 8, align: "right" });
  }

  function insight(page: number, y: number) {
    const content = data.insights?.[page - 1];
    if (!content) return;
    const h = page === 1 ? 72 : 70;
    const inset = page === 1 ? 12 : 16;
    const available = width - 2 * inset;
    rectangle({ x: margin, y, w: width, h }, "#ffeddf", "#ffeddf");
    doc.setFillColor("#bf5e33").rect(margin, y + 5, 2.5, h - 10, "F");
    text(content.title, margin + inset, y + (page === 1 ? 13 : 17), {
      color: "#823b23", bold: true, size: page === 1 ? 9 : 11,
    });
    if (content.workloadSummary) {
      text(content.workloadSummary, margin + inset, y + 22, { bold: true, size: 9, maxWidth: available });
    }
    if (content.observation) {
      // Helvetica's WinAnsi encoding does not support these Unicode hyphens.
      const observation = content.observation.replace(/[\u2010\u2011]/g, "-");
      const observationY = content.workloadSummary ? 33 : page === 1 ? 22 : 29;
      const maxLines = 4;
      let size = page === 1 ? 10 : 12;
      setTextFont(observation, size);
      while (size > 9 && doc.splitTextToSize(observation, available).length >= maxLines) {
        setTextFont(observation, --size);
      }
      wrap(observation, margin + inset, y + observationY, available, size, "#492719", maxLines);
    }
  }

  function legend(x: number, y: number, items: [string, string][]) {
    for (const [label, color] of items) {
      doc.setFillColor(color).roundedRect(x, y - 7, 7, 7, 1, 1, "F");
      text(label, x + 11, y, { color: quiet, size: 9 });
      x += doc.getTextWidth(label) + 25;
    }
  }

  function axis(bounds: Bounds, labels: string[], maximum: number, labelLines = 1) {
    const steps = 3;
    const step = Math.max(1, Math.ceil(maximum / steps));
    const max = step * steps;
    const { x, y, w, h } = bounds;
    const left = x + 28;
    const chartWidth = w - 40;
    const valueY = (value: number) => y + h - value * h / max;
    for (let i = 0; i <= steps; i++) {
      const value = step * i;
      const at = valueY(value);
      doc.setDrawColor(lineColor).setLineWidth(0.75).line(left, at, left + chartWidth, at);
      text(value, left - 5, at + 3, { align: "right", color: quiet, size: 8 });
    }
    const unit = chartWidth / labels.length;
    const center = (index: number) => left + unit * (index + 0.5);
    labels.forEach((label, index) => {
      const maxWidth = unit - 3;
      setTextFont(label, 8);
      const lines: string[] = labelLines > 1 ? doc.splitTextToSize(label, maxWidth) : [label];
      lines.slice(0, labelLines).forEach((part, row) => {
        const content = row === labelLines - 1 && lines.length > labelLines ? part + "…" : part;
        text(content, center(index), y + h + 13 + row * 10, { align: "center", color: quiet, size: 8, maxWidth });
      });
    });
    return { valueY, center, unit };
  }

  function columnChart(bounds: Bounds, labels: string[], series: Series[], labelLines = 1) {
    if (!labels.length) {
      text("No data to display.", bounds.x + 12, bounds.y + 12, { color: quiet });
      return;
    }
    const { center, valueY, unit } = axis(bounds, labels, Math.max(0, ...series.flatMap(({ values }) => values)), labelLines);
    const barWidth = Math.min(24, unit * 0.64 / series.length);
    series.forEach(({ color, values, annotations }, seriesIndex) => {
      values.forEach((value, index) => {
        const x = center(index) + (seriesIndex - (series.length - 1) / 2) * (barWidth + 2);
        const y = valueY(value);
        if (value > 0) doc.setFillColor(color).rect(x - barWidth / 2, y, barWidth, valueY(0) - y, "F");
        const label = annotations?.[index] ?? (value ? String(value) : "");
        if (label) text(label, x, y - 4, { align: "center", color, size: 8 });
      });
    });
  }

  function trend(bounds: Bounds) {
    const history = data.trend;
    if (!history.length) {
      text("No months to display.", bounds.x + 12, bounds.y + 12, { color: quiet });
      return;
    }
    const labels = history.map(({ label }) => label);
    const { center, valueY } = axis(bounds, labels, Math.max(0, ...history.flatMap(({ issues, crs }) => [issues, crs])));
    for (const [key, color] of [["issues", blue], ["crs", teal]] as const) {
      history.forEach((point, index) => {
        const x = center(index);
        const y = valueY(point[key]);
        if (index > 0) {
          doc.setDrawColor(color).setLineWidth(1.75).line(center(index - 1), valueY(history[index - 1][key]), x, y);
        }
        doc.setFillColor(color).circle(x, y, 2.5, "F");
        const closeToIssues = Math.abs(valueY(point.issues) - y) < 10;
        if (key === "issues" || (point.crs > 0 && point.crs !== point.issues)) {
          text(point[key], x, key === "crs" && closeToIssues ? y + 12 : y - 5, {
            align: "center", color, size: 8,
          });
        }
      });
    }
  }

  function rankings(bounds: Bounds, entries: ArcherDashboardData["entities"], empty: string, note?: string) {
    const visible = entries.slice(0, 5);
    const { x, y, w, h } = bounds;
    if (!visible.length) {
      text(empty, x + 11, y + 53, { color: quiet, size: 9 });
      return;
    }
    columnChart({ ...bounds, y: y + 49, h: 44 }, visible.map(({ label }) => label), [
      { color: blue, values: visible.map(({ count }) => count) },
    ], 2);
    const endNote = entries.length > visible.length ? `Showing ${visible.length} of ${entries.length} tied/leading entities. See the dashboard for all.` : note;
    if (endNote) text(endNote, x + 11, y + h - 9, { color: quiet, size: 8, maxWidth: w - 22 });
  }

  function slaDonut(bounds: Bounds) {
    const { x, y, w } = bounds;
    const sla = data.sla;
    if (!sla) {
      wrap(data.slaNote, x + 11, y + 62, w - 22);
      return;
    }
    const cx = x + 53;
    const cy = y + 102;
    const radius = 39;
    const beyondShare = sla.total ? sla.beyond / sla.total : 0;
    doc.setFillColor(sla.total && sla.within ? teal : lineColor).circle(cx, cy, radius, "F");
    if (beyondShare) {
      const steps = Math.ceil(beyondShare * 96);
      const points = Array.from({ length: steps + 1 }, (_, index) => {
        const radians = Math.PI * (2 * beyondShare * index / steps - 0.5);
        return [cx + radius * Math.cos(radians), cy + radius * Math.sin(radians)];
      });
      const segments = points.map(([endX, endY], index) => [
        endX - (points[index - 1]?.[0] ?? cx),
        endY - (points[index - 1]?.[1] ?? cy),
      ]);
      doc.setFillColor(orange).lines(segments, cx, cy, [1, 1], "F", true);
    }
    doc.setFillColor("#ffffff").circle(cx, cy, 29, "F");
    text(sla.total ? `${Math.round(beyondShare * 100)}%` : "N/A", cx, cy + 1, {
      bold: true, size: 15, align: "center",
    });
    text("Beyond SLA", cx, cy + 11, { size: 7, color: quiet, align: "center" });
    ([
      ["Beyond SLA", sla.beyond, orange],
      ["Within SLA", sla.within, quiet],
      ["Unclassified", sla.unclassified, quiet],
    ] as const).forEach(([label, count, color], index) => {
      const at = cy - 13 + index * 18;
      text(label, x + 103, at, { color, size: 9 });
      text(count, x + w - 11, at, { bold: true, align: "right" });
    });
    wrap(data.slaNote, x + 11, y + bounds.h - 21, w - 22, 8, quiet, 2);
  }

  function companyHeatmap(bounds: Bounds) {
    const { x, y, w } = bounds;
    const visibleCompanies = new Set(companies.map(({ label }) => label));
    const visible = data.heatmap.filter(({ label }) => visibleCompanies.has(label));
    if (!visible.length) {
      text("No company and severity data to display.", x + 11, y + 54, { color: quiet });
      return;
    }
    const labelWidth = w * 0.27;
    const cellWidth = (w - labelWidth - 21) / dashboardSeverityLabels.length;
    const max = Math.max(1, ...visible.flatMap(({ counts }) => counts));
    text("Company", x + 11, y + 49, { color: quiet, bold: true, size: 8 });
    dashboardSeverityLabels.forEach((label, index) => {
      text(label, x + 11 + labelWidth + (index + 0.5) * cellWidth, y + 49, {
        color: quiet, bold: true, size: 8, align: "center",
      });
    });
    visible.forEach(({ label, counts }, index) => {
      const top = y + 53 + index * 13.5;
      text(label, x + 11, top + 9, { size: 8, bold: true, maxWidth: labelWidth - 4 });
      counts.forEach((count, col) => {
        const left = x + 11 + labelWidth + col * cellWidth;
        const intensity = count / max;
        doc.setFillColor(240 - 100 * intensity, 244 - 61 * intensity, 250 - 19 * intensity);
        doc.roundedRect(left + 1, top, cellWidth - 2, 12, 2, 2, "F");
        text(count, left + cellWidth / 2, top + 9, { size: 8, align: "center", bold: true });
      });
    });
    if (visible.length < data.heatmap.length) text(
      `Top ${visible.length} companies by new Issues. See Company details in the dashboard for all.`,
      x + 11, y + bounds.h - 9, { size: 8, color: quiet },
    );
  }

  function defectsTable(bounds: Bounds) {
    const { x, y, w, h } = bounds;
    const columns = [0.56, 0.77, 0.98].map((fraction) => x + w * fraction - 4);
    const rows = data.defects;
    const rowHeight = Math.min(19, (h - 82) / (rows.length + 2));
    const rowStart = y + 54;
    text("Defect type", x + 13, rowStart, { color: quiet, bold: true, size: 9 });
    ["New", "Closed / Rejected", "Carry Forward"].forEach((label, index) => {
      text(label, columns[index], rowStart, { align: "right", color: quiet, bold: true, size: 9 });
    });
    let closedTotal = 0;
    let carryTotal = 0;
    function tableRow(label: string, closed: number, carry: number, index: number, bold = false) {
      const at = rowStart + (index + 1) * rowHeight;
      const lineY = at - rowHeight + 3;
      doc.setDrawColor(lineColor).setLineWidth(0.7).line(x + 11, lineY, x + w - 11, lineY);
      text(label, x + 13, at, { bold, size: 9, maxWidth: w * 0.42 });
      [closed + carry, closed, carry].forEach((count, col) => {
        text(count, columns[col], at, { align: "right", bold, size: 9 });
      });
    }
    rows.forEach(({ label, closed, carry }, index) => {
      tableRow(label, closed, carry, index);
      closedTotal += closed;
      carryTotal += carry;
    });
    if (rows.length) tableRow("Total classified", closedTotal, carryTotal, rows.length, true);
    wrap(data.defectNote, x + 11, y + h - 12, w - 22, 8, quiet, 1);
  }

  header("Monthly operations dashboard");
  const kpiWidth = (width - 3 * gap) / 4;
  data.kpis.forEach(({ label, total, detail }, index) => {
    const x = margin + index * (kpiWidth + gap);
    const emphasized = index === 3;
    rectangle({ x, y: 62, w: kpiWidth, h: 69 }, emphasized ? "#dce7ff" : "#ffffff", emphasized ? "#bdcff7" : lineColor);
    text(label, x + 11, 81, { size: 13, bold: true, color: "#344866" });
    text(total, x + 11, 106, { size: 23, bold: true, color: emphasized ? "#244ab0" : ink });
    text(detail, x + 11, 121, { size: 8, color: quiet, maxWidth: kpiWidth - 22 });
  });
  const trendPanel = { x: margin, y: 140, w: wide, h: data.insights[0] ? 204 : 252 };
  const slaPanel = { ...trendPanel, x: margin + wide + gap, w: width - wide - gap };
  panel(trendPanel, "New work over time", "New Opened per month");
  legend(margin + 11, 190, [["Issues", blue], ["CRs", teal]]);
  trend({ ...trendPanel, y: 207, h: trendPanel.h - 91 });
  panel(slaPanel, "SLA outcomes", "New Issues with matched severity");
  slaDonut(slaPanel);
  const rankY = trendPanel.y + trendPanel.h + gap;
  const entityRank = { x: margin, y: rankY, w: half, h: 138 };
  const defectRank = { ...entityRank, x: margin + half + gap };
  panel(entityRank, "Top 3 Entities", "New Issues opened in the selected month");
  rankings(entityRank, data.entities, "No new Issues by entity.", data.entityTie ? "Includes entities tied at the cutoff." : undefined);
  panel(defectRank, "Top 5 Defect Types", "Among new Issues carried forward");
  rankings(defectRank, data.topDefects, "No classified defects carried forward.");
  insight(1, rankY + entityRank.h + gap);
  footer(1);

  doc.addPage();
  header("SLA, company & severity");
  const first = { x: margin, y: 62, w: half, h: 184 };
  const second = { ...first, x: margin + half + gap };
  const third = { ...first, y: first.y + first.h + gap };
  const fourth = { ...third, x: second.x };
  panel(first, "SLA by severity", "New Issues beyond SLA, by severity");
  columnChart({ ...first, y: first.y + 59, h: 93 }, data.slaRows.map(({ label }) => label), [{
    color: orange,
    values: data.slaRows.map(({ count }) => count),
    annotations: data.slaRows.map(({ count, total }) => total ? String(count) : "N/A"),
  }]);
  panel(second, "Issues by company", "Count of new Issues opened in the selected month");
  columnChart({ ...second, y: second.y + 59, h: 93 }, companies.map(({ label }) => label), [{
    color: blue,
    values: companies.map(({ count }) => count),
  }]);
  if (companies.length < data.companies.length) text(
    `Showing top ${companies.length} of ${data.companies.length} companies. See Company details in the dashboard for all.`,
    second.x + 11, second.y + second.h - 7, { color: quiet, size: 8 },
  );
  panel(third, "Status by severity", "New Issues, by severity and status");
  legend(third.x + 11, third.y + 51, [["Closed / Rejected", teal], ["Carry Forward", blue]]);
  columnChart({ ...third, y: third.y + 69, h: 91 }, data.severity.map(({ label }) => label), [
    { color: teal, values: data.severity.map(({ closed }) => closed) },
    { color: blue, values: data.severity.map(({ carry }) => carry) },
  ]);
  panel(fourth, "Company × Severity", "New Issues with matched severity");
  companyHeatmap(fourth);
  insight(2, third.y + third.h + gap);
  footer(2);

  doc.addPage();
  header("Defect types & root cause");
  const defectBounds = { x: margin, y: 62, w: wide, h: data.insights[2] ? 406 : 473 };
  const rcaBounds = { ...defectBounds, x: slaPanel.x, w: slaPanel.w };
  panel(defectBounds, "Issue status by defect type", "New Issues opened in the selected month, by recorded type and outcome");
  defectsTable(defectBounds);
  panel(rcaBounds, "Root Cause Analysis");
  text("Source RCA pending validation.", rcaBounds.x + 11, rcaBounds.y + 40, { bold: true, color: quiet });
  wrap("Recorded defect types describe how Issues were categorized. Confirm root causes against reviewed case evidence.",
    rcaBounds.x + 11, rcaBounds.y + 58, rcaBounds.w - 22, 9, quiet, 4);
  insight(3, defectBounds.y + defectBounds.h + gap);
  footer(3);

  const month = data.period.toLowerCase().replace(/\W+/g, "-").replace(/^-|-$/g, "");
  doc.save(`archer-dashboard-${month}${hasInsights ? "-with-ai" : "-without-ai"}.pdf`);
}
