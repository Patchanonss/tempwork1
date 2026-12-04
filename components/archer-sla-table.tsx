import { useState } from "react";
import { ArcherSourceCount, ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerSlaHeaders,
  archerReportSectionNames,
  formatArcherMonth,
  formatArcherPercent,
  formatArcherReportText,
  type ArcherSourceEvidence,
  type ArcherSlaReport,
} from "@/lib/archer-report";

export function ArcherSlaTable({ sla, period }: { sla: ArcherSlaReport; period: string }) {
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);
  const title = `${archerReportSectionNames[3]} — ${formatArcherMonth(period)}`;
  const total = sla.rows?.at(-1);
  const chartRows = sla.rows?.slice(0, -1).filter(({ totalIssues }) => totalIssues > 0) ?? [];
  const chartMax = Math.max(1, ...chartRows.map(({ totalIssues }) => totalIssues));
  const overviewNotes = sla.rows ? sla.notes.filter(({ evidence }) => evidence) : sla.notes;

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label={title}>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">SLA by Severity</h2>
            <p className="mt-1 text-sm text-slate-600">Issues opened in the selected month</p>
          </div>
          {total && total.totalIssues > 0 && (
            <p className="flex flex-wrap items-baseline gap-x-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950">
              <strong className="font-semibold tabular-nums">{total.beyond.length} of {total.totalIssues}</strong>
              <span>Issues with matched severity are Beyond SLA</span>
            </p>
          )}
        </div>
        {total && (chartRows.length === 0 ? (
          <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">No Issues with a matched severity. SLA percentages are unavailable.</p>
        ) : (
          <div className="space-y-3 rounded-lg border border-slate-200 px-3 py-2.5 sm:px-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 sm:text-sm">
              <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-teal-600" />Within SLA</span>
              <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-amber-500" />Beyond SLA</span>
              <span className="text-xs">Bar length shows the number of Issues</span>
            </div>
            {chartRows.map((row) => (
              <div key={row.severity} role="group" aria-label={`${row.severity} SLA`} className="space-y-1.5 border-t border-slate-200 pt-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="text-sm font-semibold text-slate-950">{row.severity}</h3>
                  <p className="flex flex-wrap items-baseline gap-x-3 text-sm text-slate-700">
                    <span>
                      <ArcherSourceCount group={row.severity} label="Within SLA" records={row.within} selection={evidence} onSelect={setEvidence} />
                      {" "}Within SLA
                    </span>
                    <span>
                      <ArcherSourceCount group={row.severity} label="Beyond SLA" records={row.beyond} selection={evidence} onSelect={setEvidence} />
                      {" "}of {row.totalIssues} Beyond SLA
                    </span>
                  </p>
                </div>
                <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <span className="bg-teal-600" style={{ width: `${row.within.length / chartMax * 100}%` }} />
                  <span className="bg-amber-500" style={{ width: `${row.beyond.length / chartMax * 100}%` }} />
                </div>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-slate-600">
                  <span>{formatArcherPercent(row.beyond.length / row.totalIssues)} of {row.severity}</span>
                  {row.beyond.length > 0 && <span>{row.beyond.length} of {total.beyond.length} Beyond SLA overall</span>}
                </p>
              </div>
            ))}
          </div>
        ))}
        {overviewNotes.map(({ text, evidence: source }) => (
          <div key={text} className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
            <p>{formatArcherReportText(text)}</p>
            {source && (
              <button
                type="button"
                aria-label={`Review source rows for ${source.title}`}
                aria-pressed={evidence?.title === source.title}
                onClick={() => setEvidence(source)}
                className="mt-1 rounded font-medium text-sky-800 underline underline-offset-4 hover:text-sky-950"
              >
                Review source rows
              </button>
            )}
          </div>
        ))}
      </div>
      {sla.rows && (
        <details className="border-t border-slate-200">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 sm:px-5">View SLA details</summary>
          <div className="overflow-x-auto px-4 pb-2 sm:px-5">
            <table aria-label={title} className="w-full border-collapse text-sm">
              <thead className="bg-slate-100 text-slate-800">
                <tr>
                  {archerSlaHeaders.map((label, index) => (
                    <th key={label} scope="col" className={`px-3 py-2 ${index < 2 ? "text-left" : "text-right"}`}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sla.rows.map((row, index, rows) => (
                  <tr key={row.severity} className={index === rows.length - 1 ? "bg-slate-100 font-semibold" : "border-b border-slate-200"}>
                    <th scope="row" className="px-3 py-2 text-left whitespace-nowrap">{row.severity}</th>
                    <td className="px-3 py-2 whitespace-nowrap">{row.target || "-"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{row.totalIssues}</td>
                    {([
                      ["Within SLA", row.within],
                      ["Beyond SLA", row.beyond],
                    ] as const).map(([label, records]) => (
                      <td key={label} className="px-3 py-1 text-right tabular-nums">
                        <ArcherSourceCount group={row.severity} label={label} records={records} selection={evidence} onSelect={setEvidence} />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right tabular-nums">{formatArcherPercent(row.withinShare)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatArcherPercent(row.beyondShare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 px-4 pb-4 text-sm text-slate-600 sm:px-5">
            {sla.notes.filter(({ evidence }) => !evidence).map(({ text }) => <p key={text}>{formatArcherReportText(text)}</p>)}
          </div>
        </details>
      )}
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: "Severity", value: (record) => record.severity?.trim() || "-" },
          { label: "SLA Resolutions", value: (record) => record.slaResolution?.trim() || "-" },
        ]} />
      )}
    </section>
  );
}
