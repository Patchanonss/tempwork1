import { useState } from "react";
import { ArcherSourceCount, ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerCompanyName,
  archerCompanySeverityHeaders,
  archerReportSectionNames,
  formatArcherMonth,
  formatArcherReportText,
  type ArcherCompanySeverityReport,
  type ArcherSourceEvidence,
} from "@/lib/archer-report";

export function ArcherCompanySeverityTable({ report, period }: { report: ArcherCompanySeverityReport; period: string }) {
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);
  const { rows, note } = report;
  const title = `${archerReportSectionNames[7]} — ${formatArcherMonth(period)}`;
  const largestCell = rows?.slice(0, -1).reduce(
    (largest, row) => Math.max(largest, ...row.bySeverity.map((records) => records.length)),
    1,
  ) ?? 1;

  return (
    <section aria-label={title} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="px-4 pt-4 sm:px-5 sm:pt-5">
        <h2 className="text-xl font-semibold text-slate-950">Company × Severity</h2>
        {rows && (
          <p className="mt-1 text-sm text-slate-600">Issues opened in the selected month. Darker severity cells have more Issues.</p>
        )}
      </div>
      {rows && (
        <div role="region" aria-label="Company and severity counts" tabIndex={0} className="mx-4 mt-4 max-h-[32rem] overflow-auto rounded-lg border border-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 sm:mx-5">
          <table aria-label={title} aria-describedby="table-7-note" className="w-full min-w-[37rem] table-fixed border-separate border-spacing-0 text-sm">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-800">
              <tr>
                {archerCompanySeverityHeaders.map((label, index) => (
                  <th key={label} scope="col" className={`px-2 py-2 ${index === 0 ? "sticky left-0 w-36 bg-slate-100 text-left sm:w-1/4" : "text-center"}`}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const isTotal = rowIndex === rows.length - 1;
                return (
                  <tr key={isTotal ? "total" : `company:${row.company}`} className={isTotal ? "bg-slate-100 font-semibold" : undefined}>
                    <th scope="row" className={`sticky left-0 z-1 border-t border-slate-200 px-2 py-2 text-left [overflow-wrap:anywhere] ${isTotal ? "bg-slate-100" : "bg-white"}`}>{row.company}</th>
                    {[...row.bySeverity, row.total].map((records, columnIndex) => {
                      const label = archerCompanySeverityHeaders[columnIndex + 1];
                      const shade = !isTotal && columnIndex < row.bySeverity.length && records.length > 0
                        ? `color-mix(in srgb, var(--primary) ${8 + records.length / largestCell * 34}%, var(--card))`
                        : undefined;
                      return (
                        <td key={label} className="border-t border-l border-slate-200 px-1 py-1 text-center tabular-nums" style={{ backgroundColor: shade }}>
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
      <div className={`m-4 space-y-2 text-sm sm:m-5 ${rows ? "text-slate-600" : "rounded-md bg-amber-50 p-3 text-amber-950"}`}>
        <p id="table-7-note">{formatArcherReportText(note.text)}</p>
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
