"use client";

import { useMemo, useState } from "react";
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
import type { ArcherDateOrder, ArcherWorkbook } from "@/lib/archer-workbook";

export function ArcherReportStudio() {
  const [source, setSource] = useState<{ workbook: ArcherWorkbook; fileName: string } | null>(null);
  const [dateOrder, setDateOrder] = useState<ArcherDateOrder | "">("");
  const [period, setPeriod] = useState("");
  const [selection, setSelection] = useState<{ metric: string; group: typeof archerTableGroups[number] } | null>(null);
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
  const evidence = selection && report?.metrics.find(({ label }) => label === selection.metric)?.[selection.group.key];

  return (
    <div className="space-y-7">
      <FileDropzone
        mode="archer"
        onImportStart={() => {
          setSource(null);
          setDateOrder("");
          setPeriod("");
          setSelection(null);
        }}
        onWorkerResult={(workbook, fileName) => setSource({ workbook, fileName })}
      />
      {source && (
        <section aria-label="Workbook review" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h2 className="break-all font-semibold">{source.fileName}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {source.workbook.sheet} · Header row {source.workbook.headerRow}
                {!needsDateOrder && ` · ${records.length} usable records`}
              </p>
            </div>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Report month
              <select
                value={period}
                disabled={months.length === 0}
                onChange={(event) => {
                  setPeriod(event.target.value);
                  setSelection(null);
                }}
                className="min-w-44 rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Select a month</option>
                {months.map((month) => <option key={month} value={month}>{formatArcherMonth(month)}</option>)}
              </select>
            </label>
          </div>
          {ambiguousDate && (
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
          {source.workbook.problems.length > 0 && (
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
          {!needsDateOrder && months.length === 0 && <p role="status" className="text-sm">No usable records with a creation date.</p>}
        </section>
      )}
      {report && <ArcherReportAnalysis key={report.period} report={report} />}
      {report && (
        <ArcherPeriodTable key={`period-${report.period}`} report={report}>
          <ReportDownloads report={report} />
        </ArcherPeriodTable>
      )}
      {report && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <h2 id="table-2-title" className="px-5 pt-5 text-xl font-semibold text-slate-950">
            Table 2 — {formatArcherMonth(report.period)}
          </h2>
          {!report.openingBacklogVerified && (
            <p role="status" className="mx-5 mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
              Opening Backlog is unverified because the workbook has no usable records for {formatArcherMonth(report.priorPeriod)}.
            </p>
          )}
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
                              aria-pressed={selection?.metric === metric.label && selection.group.key === group.key}
                              onClick={() => setSelection({ metric: metric.label, group })}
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
          {selection && evidence && (
            <Evidence title={`${selection.metric} — ${selection.group.label}`} count={evidence} />
          )}
        </section>
      )}
      {report && <ArcherSlaTable key={`sla-${report.period}`} sla={report.slaBySeverity} period={report.period} />}
      {report && <ArcherCompanyTable key={`company-${report.period}`} companies={report.issuesByCompany} period={report.period} />}
      {report && <ArcherGroupedStatusTable key={`severity-status-${report.period}`} status={report.issueStatusBySeverity} period={report.period} />}
      {report && <ArcherGroupedStatusTable key={`defect-type-status-${report.period}`} status={report.issueStatusByDefectType} period={report.period} />}
      {report && <ArcherCompanySeverityTable key={`company-severity-${report.period}`} report={report.issuesByCompanyAndSeverity} period={report.period} />}
    </div>
  );
}

const reportExporters = {
  PDF: async (report: ArcherReport) => {
    const { exportArcherPdf } = await import("@/lib/export-pdf");
    await exportArcherPdf(report);
  },
  XLSX: async (report: ArcherReport) => {
    const { exportArcherExcel } = await import("@/lib/export-excel");
    await exportArcherExcel(report);
  },
};

function ReportDownloads({ report }: { report: ArcherReport }) {
  const [pending, setPending] = useState<keyof typeof reportExporters | null>(null);
  const [error, setError] = useState("");

  async function download(format: keyof typeof reportExporters) {
    setPending(format);
    setError("");
    try {
      await reportExporters[format](report);
    } catch {
      setError(`Could not download the ${format} report. Please try again.`);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {(["PDF", "XLSX"] as const).map((format) => (
          <Button key={format} type="button" variant="outline" disabled={pending !== null} onClick={() => void download(format)}>
            {pending === format ? `Preparing ${format}…` : `Download ${format}`}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function Evidence({ title, count }: { title: string; count: ArcherCount }) {
  const records = [
    ...count.added.map((record) => ({ ...record, effect: "Added" })),
    ...count.deducted.map((record) => ({ ...record, effect: "Deducted" })),
  ];

  return (
    <section aria-labelledby="evidence-title" className="border-t border-slate-200 bg-slate-50 p-5">
      <h3 id="evidence-title" className="mb-3 font-semibold">{title}</h3>
      {records.length === 0 ? <p className="text-sm">No contributing records.</p> : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full border-collapse bg-white text-left text-sm">
            <thead className="sticky top-0 bg-slate-100">
              <tr>
                {["Tracking ID", "Creation Date/Time", "Status", "Sheet", "Row", "Effect"].map((label) => (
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
                  <td className="px-3 py-2">{record.effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
