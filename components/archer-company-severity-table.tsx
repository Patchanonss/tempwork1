import { useState } from "react";
import { ArcherSourceCount, ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerCompanyName,
  archerCompanySeverityHeaders,
  archerCompanySeverityTitle,
  formatArcherMonth,
  type ArcherCompanySeverityReport,
  type ArcherSourceEvidence,
} from "@/lib/archer-report";

export function ArcherCompanySeverityTable({ report, period }: { report: ArcherCompanySeverityReport; period: string }) {
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);
  const { rows, note } = report;

  return (
    <section aria-labelledby="table-7-title" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <h2 id="table-7-title" className="px-5 pt-5 text-xl font-semibold text-slate-950">
        {archerCompanySeverityTitle} — {formatArcherMonth(period)}
      </h2>
      {rows && (
        <div className="mx-5 mt-5 max-h-[32rem] overflow-auto">
          <table aria-labelledby="table-7-title" aria-describedby="table-7-note" className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-slate-100 text-slate-800">
              <tr>
                {archerCompanySeverityHeaders.map((label, index) => (
                  <th key={label} scope="col" className={`px-3 py-2 ${index === 0 ? "text-left" : "text-right"}`}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const isTotal = rowIndex === rows.length - 1;
                return (
                  <tr key={isTotal ? "total" : `company:${row.company}`} className={isTotal ? "bg-slate-100 font-semibold" : "border-b border-slate-200"}>
                    <th scope="row" className="min-w-32 px-3 py-2 text-left break-words">{row.company}</th>
                    {[...row.bySeverity, row.total].map((records, columnIndex) => {
                      const label = archerCompanySeverityHeaders[columnIndex + 1];
                      return (
                        <td key={label} className="px-3 py-1 text-right tabular-nums">
                          <ArcherSourceCount group={row.company} label={label} records={records} selection={evidence} onSelect={setEvidence} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="space-y-2 p-5 text-sm text-slate-600">
        <p id="table-7-note">{note.text}</p>
        {note.evidence && (
          <button
            type="button"
            aria-label="Review source rows for Unmatched severity"
            aria-pressed={evidence === note.evidence}
            onClick={() => setEvidence(note.evidence ?? null)}
            className="rounded font-medium text-sky-800 underline underline-offset-4 hover:text-sky-950"
          >
            Review source rows
          </button>
        )}
      </div>
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: "Company", value: archerCompanyName },
          { label: "Severity", value: (record) => record.severity?.trim() || "-" },
          { label: "Status", value: (record) => record.status },
        ]} />
      )}
    </section>
  );
}
