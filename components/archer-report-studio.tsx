"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { ArcherDashboard } from "@/components/archer-dashboard";
import { ArcherCompanySeverityTable } from "@/components/archer-company-severity-table";
import { ArcherCompanyTable } from "@/components/archer-company-table";
import { ArcherGroupedStatusTable } from "@/components/archer-grouped-status-table";
import { ArcherPeriodTable } from "@/components/archer-period-table";
import { ArcherReportAnalysis } from "@/components/archer-report-analysis";
import { ArcherSlaTable } from "@/components/archer-sla-table";
import { FileDropzone } from "@/components/data-input/file-dropzone";
import { Button } from "@/components/ui/button";
import {
  archerTableGroups,
  archerUnverified,
  calculateArcherReport,
  formatArcherMonth,
  type ArcherCount,
  type ArcherReport,
} from "@/lib/archer-report";
import { buildArcherDashboard, placeDashboardInsights, type ArcherDashboardData } from "@/lib/archer-dashboard";
import type { ArcherDateOrder, ArcherWorkbook } from "@/lib/archer-workbook";

type WorkGroup = (typeof archerTableGroups)[number];
type WorkloadSelection = { metric: string; group: WorkGroup; source: "dashboard" | "table" };
const reportViews = ["Overview", "SLA", "Company", "Severity", "Defect Type"] as const;
type ReportView = (typeof reportViews)[number];

export function ArcherReportStudio() {
  const [source, setSource] = useState<{ workbook: ArcherWorkbook; fileName: string } | null>(null);
  const [dateOrder, setDateOrder] = useState<ArcherDateOrder | "">("");
  const [period, setPeriod] = useState("");
  const [selection, setSelection] = useState<WorkloadSelection | null>(null);
  const [included, setIncluded] = useState<{ report: ArcherReport; insights: ArcherDashboardData["insights"] } | null>(null);
  const [view, setView] = useState<ReportView>("Overview");
  const viewId = useId();
  const viewsRef = useRef<HTMLDivElement>(null);
  const workbook = source?.workbook;
  const ambiguousDate = workbook?.ambiguousDates[0];
  const needsDateOrder = !!ambiguousDate && !dateOrder;
  const records = useMemo(() => {
    if (!workbook || needsDateOrder) return [];
    if (!dateOrder) return workbook.records;
    const resolved = workbook.ambiguousDates.map(({ dates, record }) => ({
      ...record,
      creationDateTime: dates[dateOrder],
    }));
    return [...workbook.records, ...resolved].sort((a, b) => a.row - b.row);
  }, [workbook, needsDateOrder, dateOrder]);
  const months = [...new Set(records.map(({ creationDateTime }) => creationDateTime.slice(0, 7)))].sort().reverse();
  const report = useMemo(() => workbook && !needsDateOrder && period
    ? calculateArcherReport(
      records, period, workbook.missingSlaColumns, workbook.hasCompanyColumn, workbook.hasDefectTypeColumn,
    )
    : null, [workbook, needsDateOrder, period, records]);
  const fileName = source?.fileName ?? "";
  const dashboardData = useMemo(() => report
    ? buildArcherDashboard(report, records, fileName)
    : null, [report, records, fileName]);
  const dashboard = dashboardData && included?.report === report
    ? { ...dashboardData, insights: included.insights }
    : dashboardData;
  const evidence = selection && report?.metrics.find(({ label }) => label === selection.metric)?.[selection.group.key];

  function selectView(next: ReportView) {
    if (next === view) return;
    setView(next);
    const views = viewsRef.current;
    if (views && views.getBoundingClientRect().top < 0) views.scrollIntoView();
  }

  return (
    <div className="space-y-4">
      <section aria-label={source ? "Workbook review" : "Workbook import"} className={source ? "space-y-4 rounded-xl border border-slate-200 bg-white p-3 sm:px-4" : undefined}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 ${source ? "" : "w-full"}`}>
            {source && <div className="flex min-w-0 items-start gap-2">
              <FileSpreadsheet aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-sky-700" />
              <div className="min-w-0">
                <h2 className="font-semibold text-slate-950 [overflow-wrap:anywhere]">{source.fileName}</h2>
                <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">
                  {source.workbook.sheet} · Header row {source.workbook.headerRow}
                  {!needsDateOrder && ` · ${records.length} usable records`}
                </p>
              </div>
            </div>}
            <FileDropzone
              compact={source !== null}
              onWorkerResult={(workbook, fileName) => {
                setSource({ workbook, fileName });
                setDateOrder("");
                setPeriod("");
                setSelection(null);
                setView("Overview");
                setIncluded(null);
              }}
            />
          </div>
          {source && <div className="flex flex-col gap-3 border-t border-slate-200 pt-3 sm:flex-row sm:items-end lg:shrink-0 lg:border-0 lg:pt-0">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
              Report month
              <select
                value={period}
                disabled={months.length === 0}
                onChange={(event) => {
                  setPeriod(event.target.value);
                  setSelection(null);
                  setIncluded(null);
                }}
                className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-slate-950 focus-visible:outline-2 focus-visible:outline-sky-600 sm:min-w-44"
              >
                <option value="">Select a month</option>
                {months.map((month) => <option key={month} value={month}>{formatArcherMonth(month)}</option>)}
              </select>
            </label>
            {report && dashboard && <ReportDownloads key={report.period} report={report} dashboard={dashboard} />}
          </div>}
        </div>
        {report && <ArcherReportAnalysis key={report.period} report={report}
          onInclude={(result) => setIncluded(result ? { report, insights: placeDashboardInsights(report, result) } : null)} />}
        {source && ambiguousDate && (
          <div className="space-y-3 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
            <p id="date-order-help" role="status">
              {source.workbook.ambiguousDates.length} ambiguous Creation Date/Time {source.workbook.ambiguousDates.length === 1 ? "cell" : "cells"}.
              Choose a date order to continue, or change those dates to YYYY-MM-DD in the workbook and import it again.
            </p>
            <p>
              Example <strong>{ambiguousDate.value}</strong> in {ambiguousDate.record.sheet}, row {ambiguousDate.record.row} ({ambiguousDate.record.trackingId}).
            </p>
            <label className="flex w-fit flex-col gap-1 font-medium">
              Date order
              <select
                aria-describedby="date-order-help"
                value={dateOrder}
                onChange={(event) => {
                  setDateOrder(event.target.value as ArcherDateOrder | "");
                  setPeriod("");
                  setSelection(null);
                  setIncluded(null);
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-950"
              >
                <option value="">Select a date order</option>
                <option value="dayFirst">Day first (DD/MM/YYYY)</option>
                <option value="monthFirst">Month first (MM/DD/YYYY)</option>
              </select>
            </label>
          </div>
        )}
        {source && source.workbook.problems.length > 0 && (
          <details className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
            <summary className="cursor-pointer font-medium">
              {source.workbook.problems.length} workbook {source.workbook.problems.length === 1 ? "row was" : "rows were"} excluded
            </summary>
            <ul className="mt-2 max-h-52 list-disc space-y-1 overflow-auto pl-5">
              {source.workbook.problems.map((problem) => (
                <li key={problem.row}>
                  {problem.message} · {problem.sheet}, row {problem.row}
                  {problem.trackingId && ` · ${problem.trackingId}`}
                </li>
              ))}
            </ul>
          </details>
        )}
        {source && !needsDateOrder && months.length === 0 && <p role="status" className="text-sm">No usable records with a creation date.</p>}
      </section>
      {report && dashboard && <>
        <ArcherDashboard
          data={dashboard}
          metricDetails={(label) => <span className="flex flex-wrap items-center gap-x-2 text-xs text-[#455a79] sm:text-sm">
            {archerTableGroups.map((group) => {
              const value = report.metrics.find((metric) => metric.label === label)?.[group.key].value;
              if (value == null) return <span key={group.key}>{group.label}: {archerUnverified}</span>;
              const selected = selection?.source === "dashboard" && selection.metric === label && selection.group.key === group.key;
              return <button
                key={group.key}
                type="button"
                aria-label={`${label}, ${group.label}: ${value}`}
                aria-pressed={selected}
                className="cursor-pointer rounded-sm py-1 underline decoration-slate-400 underline-offset-4 hover:text-blue-800 aria-pressed:bg-blue-100"
                onClick={() => setSelection(selected ? null : { metric: label, group, source: "dashboard" })}
              >{value} {group.label}</button>;
            })}
          </span>}
          evidence={<>
            {!report.openingBacklogVerified && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
              Opening Backlog and Carry Forward are unverified because the workbook has no usable records for {formatArcherMonth(report.priorPeriod)}.
            </p>}
            {selection?.source === "dashboard" && evidence &&
              <Evidence title={`${selection.metric} — ${selection.group.label}`} count={evidence} remainingOnly />}
          </>}
        />
        <details className="rounded-xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer font-semibold text-slate-900">Review source data and AI analysis</summary>
          <div ref={viewsRef} className="mt-4 space-y-4">
            <div role="tablist" aria-label="Report views" className="sticky top-0 z-20 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {reportViews.map((item, index) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  id={`${viewId}-tab-${index}`}
                  aria-controls={`${viewId}-panel-${index}`}
                  aria-selected={item === view}
                  tabIndex={item === view ? 0 : -1}
                  onClick={() => selectView(item)}
                  onKeyDown={(event) => {
                    const lastIndex = reportViews.length - 1;
                    let nextIndex: number;
                    switch (event.key) {
                      case "ArrowRight": nextIndex = index === lastIndex ? 0 : index + 1; break;
                      case "ArrowLeft": nextIndex = index === 0 ? lastIndex : index - 1; break;
                      case "Home": nextIndex = 0; break;
                      case "End": nextIndex = lastIndex; break;
                      default: return;
                    }
                    event.preventDefault();
                    selectView(reportViews[nextIndex]);
                    document.getElementById(`${viewId}-tab-${nextIndex}`)?.focus();
                  }}
                  className="min-h-10 rounded-lg px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 aria-selected:bg-sky-100 aria-selected:text-sky-950 sm:px-4 sm:text-sm"
                >
                  {item}
                </button>
              ))}
            </div>
            <ReportPanel viewId={viewId} name="Overview" active={view}>
              <details className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-slate-800">View workload details (Table 2)</summary>
                <h2 id="table-2-title" className="px-5 pt-5 text-xl font-semibold text-slate-950">
                  Table 2 — {formatArcherMonth(report.period)}
                </h2>
                <div className="overflow-x-auto p-5">
                  <table aria-labelledby="table-2-title" className="w-full border-collapse text-sm">
                    <thead className="bg-slate-100 text-slate-800">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left">Metric</th>
                        {archerTableGroups.map(({ label }) => <th key={label} scope="col" className="w-1/4 px-3 py-2 text-right">{label}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {report.metrics.map((metric) => (
                        <tr key={metric.label} className="border-b border-slate-200">
                          <th scope="row" className="px-3 py-2 text-left font-medium">{metric.label}</th>
                          {archerTableGroups.map((group) => {
                            const { value } = metric[group.key];
                            return (
                              <td key={group.key} className="px-3 py-1 text-right tabular-nums">
                                {value === null ? <span className="text-slate-600">{archerUnverified}</span> : (
                                  <button
                                    type="button"
                                    aria-label={`${metric.label}, ${group.label}: ${value}`}
                                    aria-pressed={selection?.source === "table" && selection.metric === metric.label && selection.group.key === group.key}
                                    onClick={() => setSelection({ metric: metric.label, group, source: "table" })}
                                    className="min-w-10 rounded px-2 py-1 font-semibold text-sky-800 underline decoration-sky-300 underline-offset-4 hover:bg-sky-50 aria-pressed:bg-sky-100"
                                  >
                                    {value}
                                  </button>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-sm text-slate-600">Select a count to review its contributing records.</p>
                </div>
                {selection?.source === "table" && evidence && (
                  <Evidence title={`${selection.metric} — ${selection.group.label}`} count={evidence} />
                )}
              </details>
              <details className="rounded-xl border border-slate-200 bg-white">
                <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-slate-800">View reporting period (Table 1)</summary>
                <ArcherPeriodTable key={`period-${report.period}`} report={report} />
              </details>
            </ReportPanel>
            <ReportPanel viewId={viewId} name="SLA" active={view}>
              <ArcherSlaTable key={report.period} sla={report.slaBySeverity} period={report.period} />
            </ReportPanel>
            <ReportPanel viewId={viewId} name="Company" active={view}>
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <ArcherCompanyTable key={`company-${report.period}`} companies={report.issuesByCompany} period={report.period} />
                <ArcherCompanySeverityTable key={`company-severity-${report.period}`} report={report.issuesByCompanyAndSeverity} period={report.period} />
              </div>
            </ReportPanel>
            <ReportPanel viewId={viewId} name="Severity" active={view}>
              <ArcherGroupedStatusTable key={report.period} status={report.issueStatusBySeverity} period={report.period} totalOpened={report.newOpened.issues.value} />
            </ReportPanel>
            <ReportPanel viewId={viewId} name="Defect Type" active={view}>
              <ArcherGroupedStatusTable key={report.period} status={report.issueStatusByDefectType} period={report.period} totalOpened={report.newOpened.issues.value} />
            </ReportPanel>
          </div>
        </details>
      </>}
    </div>
  );
}

function ReportPanel({ viewId, name, active, children }: { viewId: string; name: ReportView; active: ReportView; children: ReactNode }) {
  const index = reportViews.indexOf(name);
  return (
    <div role="tabpanel" id={`${viewId}-panel-${index}`} aria-labelledby={`${viewId}-tab-${index}`} hidden={name !== active} tabIndex={0} className="min-w-0 space-y-4">
      {children}
    </div>
  );
}

const reportExporters = {
  PDF: async (_report: ArcherReport, dashboard: ArcherDashboardData) => {
    const { exportArcherDashboardPdf } = await import("@/lib/export-archer-dashboard-pdf");
    await exportArcherDashboardPdf(dashboard);
  },
  XLSX: async (report: ArcherReport) => {
    const { exportArcherExcel } = await import("@/lib/export-excel");
    await exportArcherExcel(report);
  },
};

function ReportDownloads({ report, dashboard }: { report: ArcherReport; dashboard: ArcherDashboardData }) {
  const [pending, setPending] = useState<keyof typeof reportExporters | null>(null);
  const [error, setError] = useState("");

  async function download(format: keyof typeof reportExporters) {
    setPending(format);
    setError("");
    try {
      await reportExporters[format](report, dashboard);
    } catch {
      setError(`Could not download the ${format} report. Please try again.`);
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {(["PDF", "XLSX"] as const).map((format) => (
          <Button key={format} type="button" variant="outline" disabled={pending !== null} onClick={() => void download(format)} className="h-11 px-2 text-xs sm:px-3 sm:text-sm">
            <Download aria-hidden="true" />
            {pending === format ? `Preparing ${format}…` : `Download ${format}`}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

function Evidence({ title, count, remainingOnly = false }: { title: string; count: ArcherCount; remainingOnly?: boolean }) {
  const deducted = new Set(count.deducted);
  const records = [
    ...count.added.filter((record) => !remainingOnly || !deducted.has(record)).map((record) => ({ ...record, effect: "Added" })),
    ...(remainingOnly ? [] : count.deducted.map((record) => ({ ...record, effect: "Deducted" }))),
  ];

  return (
    <section aria-labelledby="evidence-title" className="border-t border-slate-200 bg-slate-50 p-5">
      <h3 id="evidence-title" className="mb-3 font-semibold">{title}</h3>
      {records.length === 0 ? <p className="text-sm">No contributing records.</p> : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full border-collapse bg-white text-left text-sm">
            <thead className="sticky top-0 bg-slate-100">
              <tr>
                {["Tracking ID", "Creation Date/Time", "Status", "Sheet", "Row", ...(remainingOnly ? [] : ["Effect"])].map((label) => (
                  <th key={label} scope="col" className="px-3 py-2 whitespace-nowrap">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={`${record.row}-${record.effect}`} className="border-b border-slate-200">
                  <th scope="row" className="px-3 py-2 font-medium">{record.trackingId}</th>
                  <td className="px-3 py-2 whitespace-nowrap">{record.creationDateTime}</td>
                  <td className="px-3 py-2">{record.status}</td>
                  <td className="px-3 py-2">{record.sheet}</td>
                  <td className="px-3 py-2">{record.row}</td>
                  {!remainingOnly && <td className="px-3 py-2">{record.effect}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
