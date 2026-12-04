import { useState } from "react";
import { ArcherIssueStatusCells } from "@/components/archer-issue-status-cells";
import { ArcherIssueStatusChart } from "@/components/archer-issue-status-chart";
import { ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerCompanyHeaders,
  archerCompanyName,
  archerReportSectionNames,
  formatArcherMonth,
  formatArcherReportText,
  type ArcherCompanyReport,
  type ArcherSourceEvidence,
} from "@/lib/archer-report";

export function ArcherCompanyTable({ companies, period }: { companies: ArcherCompanyReport; period: string }) {
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);
  const title = `${archerReportSectionNames[4]} — ${formatArcherMonth(period)}`;
  const chartRows = companies.rows?.slice(0, -1)
    .sort((a, b) => b.carryForward.length - a.carryForward.length || b.totalIssues - a.totalIssues)
    .map(({ company, closed, carryForward }) => ({ label: company, closed, carryForward }));

  return (
    <section aria-label={title} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">Issues by Company</h2>
          <p className="mt-1 text-sm text-slate-600">Issues opened in the selected month, ordered by Carry Forward</p>
        </div>
        {chartRows ? (
          <ArcherIssueStatusChart rows={chartRows} emptyMessage="No Issues opened in the selected month." evidence={evidence} onSelect={setEvidence} />
        ) : (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">{formatArcherReportText(companies.note)}</p>
        )}
      </div>
      {companies.rows && (
        <details className="border-t border-slate-200">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 sm:px-5">View company details</summary>
          <div className="mx-4 max-h-[32rem] overflow-auto sm:mx-5">
            <table aria-label={title} aria-describedby="table-4-note" className="w-full border-collapse text-sm">
              <thead className="sticky top-0 bg-slate-100 text-slate-800">
                <tr>
                  {archerCompanyHeaders.map((label, index) => (
                    <th key={label} scope="col" className={`px-3 py-2 ${index === 0 ? "text-left" : "text-right"}`}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {companies.rows.map((row, index, rows) => {
                  const isTotal = index === rows.length - 1;
                  return (
                    <tr key={isTotal ? "total" : `company:${row.company}`} className={isTotal ? "bg-slate-100 font-semibold" : "border-b border-slate-200"}>
                      <th scope="row" className="min-w-32 max-w-72 px-3 py-2 text-left break-words">{row.company}</th>
                      <td className="px-3 py-2 text-right tabular-nums">{row.totalIssues}</td>
                      <ArcherIssueStatusCells group={row.company} row={row} evidence={evidence} onSelect={setEvidence} />
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p id="table-4-note" className="px-4 pt-2 pb-4 text-sm text-slate-600 sm:px-5">{formatArcherReportText(companies.note)}</p>
        </details>
      )}
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: "Company", value: archerCompanyName },
          { label: "Status", value: (record) => record.status },
        ]} />
      )}
    </section>
  );
}
