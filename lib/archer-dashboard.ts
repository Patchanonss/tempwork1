import {
  archerCompanySeverityHeaders,
  archerUnverified,
  formatArcherMonth,
  formatArcherPercent,
  formatArcherReportText,
  isArcherCr,
  type ArcherRecord,
  type ArcherReport,
} from "@/lib/archer-report";
import type { AnalysisResponse } from "@/lib/archer-insights/contract";

export const dashboardSeverityLabels = ["Sev 1", "Sev 2", "3 High", "3 Med.", "Sev 4"];
export const dashboardMetrics = ["Opening Backlog", "New Opened", "Closed / Rejected", "Carry Forward"];

type RankedCount = { label: string; count: number };
type StatusCounts = { label: string; closed: number; carry: number };
export type ReportAnalysisResult = Extract<AnalysisResponse, { ok: true }>;
export type DashboardInsight = { title: string; observation?: string; workloadSummary?: string };

export interface ArcherDashboardData {
  period: string;
  source: string;
  kpis: { label: string; total: string; detail: string }[];
  trend: { label: string; issues: number; crs: number }[];
  sla: { total: number; within: number; beyond: number; unclassified: number } | null;
  slaNote: string;
  slaRows: { label: string; count: number; total: number }[];
  companies: RankedCount[];
  severity: StatusCounts[];
  heatmap: { label: string; counts: number[] }[];
  entities: RankedCount[];
  entityTie: boolean;
  topDefects: RankedCount[];
  defects: StatusCounts[];
  defectNote: string;
  insights: [DashboardInsight?, DashboardInsight?, DashboardInsight?];
}

const rank = (a: RankedCount, b: RankedCount) => b.count - a.count || a.label.localeCompare(b.label);
const trendMonth = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

export function buildArcherDashboard(report: ArcherReport, records: ArcherRecord[], source: string): ArcherDashboardData {
  const trend = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(report.period + "-01T00:00:00Z");
    date.setUTCMonth(date.getUTCMonth() - (5 - index));
    return { period: date.toISOString().slice(0, 7), label: trendMonth.format(date), issues: 0, crs: 0 };
  });
  const trendByPeriod = new Map(trend.map((month) => [month.period, month]));
  for (const record of records) {
    const month = trendByPeriod.get(record.creationDateTime.slice(0, 7));
    if (month) month[isArcherCr(record) ? "crs" : "issues"]++;
  }

  const metricByLabel = new Map(report.metrics.map((metric) => [metric.label, metric]));
  const kpis = dashboardMetrics.map((label) => {
    const issues = metricByLabel.get(label)?.issues.value ?? null;
    const crs = metricByLabel.get(label)?.crs.value ?? null;
    return {
      label,
      total: issues === null || crs === null ? archerUnverified : String(issues + crs),
      detail: `${issues ?? archerUnverified} Issues · ${crs ?? archerUnverified} CRs`,
    };
  });

  const newIssues = report.newOpened.issues.value;
  const slaTotal = report.slaBySeverity.rows?.at(-1);
  const sla = slaTotal ? {
    total: slaTotal.totalIssues, within: slaTotal.within.length, beyond: slaTotal.beyond.length,
    unclassified: newIssues - slaTotal.totalIssues,
  } : null;
  const slaNote = !sla ? "SLA data unavailable for this workbook."
    : sla.total ? `${sla.beyond} of ${sla.total} matched Issues were beyond SLA.`
    : "No new Issues with matched severity.";

  const companies = report.issuesByCompany.rows?.slice(0, -1).map(({ company, totalIssues }) => ({
    label: company, count: totalIssues,
  })) ?? [];
  const rankedCompanies = companies.filter(({ count }) => count > 0).sort(rank);
  const entities = rankedCompanies.filter(({ count }, index) => index < 3 || count === rankedCompanies[2]?.count);
  const severityRows = new Map(report.issueStatusBySeverity.rows?.map((row) => [row.label, row]));
  const severity = report.issueStatusBySeverity.rows ? archerCompanySeverityHeaders.slice(1, -1).map((key, index) => {
    const row = severityRows.get(key);
    return { label: dashboardSeverityLabels[index], closed: row?.closed.length ?? 0, carry: row?.carryForward.length ?? 0 };
  }) : [];
  const defects = report.issueStatusByDefectType.rows?.slice(0, -1)
    .map(({ label, closed, carryForward }) => ({ label: label.replace(/^\d+_/, ""), closed: closed.length, carry: carryForward.length }))
    .filter(({ closed, carry }) => closed + carry > 0)
    .sort((a, b) => b.closed + b.carry - a.closed - a.carry || b.carry - a.carry || a.label.localeCompare(b.label)) ?? [];
  const topDefects = defects.map(({ label, carry }) => ({ label, count: carry }))
    .filter(({ count }) => count > 0).sort(rank).slice(0, 5);
  const classified = defects.reduce((sum, { closed, carry }) => sum + closed + carry, 0);

  return {
    period: formatArcherMonth(report.period), source, kpis, trend, sla, slaNote,
    slaRows: report.slaBySeverity.rows?.slice(0, -1).map((row, index) => ({
      label: dashboardSeverityLabels[index], count: row.beyond.length, total: row.totalIssues,
    })) ?? [],
    companies, severity, entities, entityTie: entities.length > 3, topDefects, defects,
    heatmap: report.issuesByCompanyAndSeverity.rows?.slice(0, -1).map(({ company, bySeverity }) => ({
      label: company, counts: bySeverity.map((group) => group.length),
    })) ?? [],
    defectNote: report.issueStatusByDefectType.rows
      ? `${classified} of ${newIssues} new Issues had a classified defect type.`
      : "Defect type data unavailable for this workbook.",
    insights: [],
  };
}

export function placeDashboardInsights(report: ArcherReport, result: ReportAnalysisResult): ArcherDashboardData["insights"] {
  const sections = new Map([[1, 0], [2, 0], [3, 1], [4, 1], [5, 1], [6, 2], [7, 1]]);
  const evidenceTables = new Map(result.evidence.map(({ id, table }) => [id, table]));
  const insights: ArcherDashboardData["insights"] = [];
  const title = result.mode === "live" ? "AI insight" : "Example AI insight";
  let secondaryDefectInsight: DashboardInsight | undefined;

  for (const { observation, evidenceIds } of result.insights) {
    const tables = evidenceIds.map((id) => evidenceTables.get(id));
    const firstTable = tables.find((table) => table !== undefined);
    const section = firstTable === undefined ? undefined : sections.get(firstTable);
    const insight = { title, observation: formatArcherReportText(observation.replace(/\s+/g, " ").trim()) };
    if (section !== undefined) insights[section] ??= insight;
    if (section !== 2 && tables.includes(6)) secondaryDefectInsight ??= insight;
  }

  if (secondaryDefectInsight) insights[2] ??= secondaryDefectInsight;
  if (!insights[2]) {
    const defectTotal = report.issueStatusByDefectType.rows?.at(-1);
    const carry = defectTotal?.carryForward.length ?? 0;
    const classified = (defectTotal?.closed.length ?? 0) + carry;
    if (classified > 0) {
      insights[2] = {
        title: "Defect type summary",
        observation: `${carry} of ${classified} new Issues with a classified defect type were carried forward (${formatArcherPercent(carry / classified)}).`,
      };
    }
  }

  const workloadRows = report.metrics.filter(({ label }) => label === "Total Workload" || label === "Carry Forward");
  const workloadSummary = workloadRows.map(({ label, issues, crs }) => {
    const counts = issues.value === null && crs.value === null
      ? archerUnverified
      : `${issues.value ?? archerUnverified} Issues / ${crs.value ?? archerUnverified} CRs`;
    return `${label}: ${counts}`;
  });
  insights[0] = {
    title: "Report summary",
    ...insights[0],
    workloadSummary: workloadSummary.join(" | "),
  };
  return insights;
}
