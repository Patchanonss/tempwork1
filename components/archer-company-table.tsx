import { useState } from "react";
import { ArcherIssueStatusCells } from "@/components/archer-issue-status-cells";
import { ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerCompanyHeaders,
  archerCompanyName,
  archerCompanyTitle,
  formatArcherMonth,
  type ArcherCompanyReport,
  type ArcherSourceEvidence,
} from "@/lib/archer-report";

export function ArcherCompanyTable({ companies, period }: { companies: ArcherCompanyReport; period: string }) {
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);

  return (
    <section aria-labelledby="table-4-title" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <h2 id="table-4-title" className="px-5 pt-5 text-xl font-semibold text-slate-950">
        {archerCompanyTitle} — {formatArcherMonth(period)}
      </h2>
      {companies.rows && (
        <div className="mx-5 mt-5 max-h-[32rem] overflow-auto">
          <table aria-labelledby="table-4-title" aria-describedby="table-4-note" className="w-full border-collapse text-sm">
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
                    <th scope="row" className="min-w-32 px-3 py-2 text-left break-words">{row.company}</th>
                    <td className="px-3 py-2 text-right tabular-nums">{row.totalIssues}</td>
                    <ArcherIssueStatusCells group={row.company} row={row} evidence={evidence} onSelect={setEvidence} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p id="table-4-note" className="p-5 text-sm text-slate-600">{companies.note}</p>
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: "Company", value: archerCompanyName },
          { label: "Status", value: (record) => record.status },
        ]} />
      )}
    </section>
  );
}
