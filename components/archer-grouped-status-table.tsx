import { useId, useState } from "react";
import { ArcherIssueStatusCells } from "@/components/archer-issue-status-cells";
import { ArcherIssueStatusChart } from "@/components/archer-issue-status-chart";
import { ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerReportSectionNames,
  formatArcherMonth,
  formatArcherReportText,
  type ArcherGroupedStatusReport,
  type ArcherSourceEvidence,
} from "@/lib/archer-report";

export function ArcherGroupedStatusTable({ status, period, totalOpened }: {
  status: ArcherGroupedStatusReport;
  period: string;
  totalOpened: number;
}) {
  const notesId = useId();
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);
  const title = `${archerReportSectionNames[status.field === "severity" ? 5 : 6]} — ${formatArcherMonth(period)}`;
  const dimension = status.headers[0];
  const overviewNotes = status.rows ? status.notes.filter(({ evidence }) => evidence) : status.notes;
  const grouped = status.rows?.at(-1);

  return (
    <section aria-label={title} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">Status by {dimension}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {grouped ? `${grouped.closed.length + grouped.carryForward.length} of ${totalOpened} new Issues grouped` : "Issues opened in the selected month"}
          </p>
        </div>
        {status.rows && (
          <ArcherIssueStatusChart rows={status.rows.slice(0, -1)} emptyMessage={`No Issues were grouped by ${dimension}.`} evidence={evidence} onSelect={setEvidence} />
        )}
        {overviewNotes.map(({ text, evidence: source }) => (
          <div key={text} className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
            <p>{formatArcherReportText(text)}</p>
            {source && (
              <button
                type="button"
                aria-label={`Review source rows for ${source.title}`}
                aria-pressed={evidence === source}
                onClick={() => setEvidence(source)}
                className="mt-1 rounded font-medium text-sky-800 underline underline-offset-4 hover:text-sky-950"
              >
                Review source rows
              </button>
            )}
          </div>
        ))}
      </div>
      {status.rows && (
        <details className="border-t border-slate-200">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 sm:px-5">
            {status.field === "severity" ? "View severity details" : "View defect type details"}
          </summary>
          <div className="mx-4 overflow-x-auto sm:mx-5">
            <table aria-label={title} aria-describedby={notesId} className="w-full border-collapse text-sm">
              <thead className="bg-slate-100 text-slate-800">
                <tr>
                  {status.headers.map((label, index) => (
                    <th key={label} scope="col" className={`px-3 py-2 ${index === 0 ? "text-left" : "text-right"}`}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {status.rows.map((row, index, rows) => (
                  <tr key={row.label} className={index === rows.length - 1 ? "bg-slate-100 font-semibold" : "border-b border-slate-200"}>
                    <th scope="row" className="whitespace-nowrap px-3 py-2 text-left">{row.label}</th>
                    <ArcherIssueStatusCells group={row.label} row={row} evidence={evidence} onSelect={setEvidence} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div id={notesId} className="space-y-2 px-4 pt-2 pb-4 text-sm text-slate-600 sm:px-5">
            {status.notes.filter(({ evidence }) => !evidence).map(({ text }) => <p key={text}>{formatArcherReportText(text)}</p>)}
          </div>
        </details>
      )}
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: status.headers[0], value: (record) => record[status.field]?.trim() || "-" },
          { label: "Status", value: (record) => record.status },
        ]} />
      )}
    </section>
  );
}
