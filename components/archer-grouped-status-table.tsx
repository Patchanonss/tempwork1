import { useId, useState } from "react";
import { ArcherIssueStatusCells } from "@/components/archer-issue-status-cells";
import { ArcherSourceRows } from "@/components/archer-source-rows";
import {
  formatArcherMonth,
  type ArcherGroupedStatusReport,
  type ArcherSourceEvidence,
} from "@/lib/archer-report";

export function ArcherGroupedStatusTable({ status, period }: { status: ArcherGroupedStatusReport; period: string }) {
  const titleId = useId();
  const notesId = useId();
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);

  return (
    <section aria-labelledby={titleId} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <h2 id={titleId} className="px-5 pt-5 text-xl font-semibold text-slate-950">
        {status.title} — {formatArcherMonth(period)}
      </h2>
      {status.rows && (
        <div className="mx-5 mt-5 overflow-x-auto">
          <table aria-labelledby={titleId} aria-describedby={notesId} className="w-full border-collapse text-sm">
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
      )}
      <div id={notesId} className="space-y-2 p-5 text-sm text-slate-600">
        {status.notes.map(({ text, evidence: source }) => (
          <div key={text}>
            <p>{text}</p>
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
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: status.headers[0], value: (record) => record[status.field]?.trim() || "-" },
          { label: "Status", value: (record) => record.status },
        ]} />
      )}
    </section>
  );
}
