import { useState, type ReactNode } from "react";
import { ArcherSourceCount, ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerPeriodHeaders,
  archerPeriodRows,
  archerPeriodTitle,
  archerTableGroups,
  type ArcherReport,
  type ArcherSourceEvidence,
} from "@/lib/archer-report";

export function ArcherPeriodTable({ report, children }: { report: ArcherReport; children: ReactNode }) {
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);

  return (
    <section aria-labelledby="table-1-title" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <h2 id="table-1-title" className="text-xl font-semibold text-slate-950">{archerPeriodTitle}</h2>
        {children}
      </div>
      <div className="overflow-x-auto p-5">
        <table aria-labelledby="table-1-title" className="w-full border-collapse text-sm">
          <thead className="bg-slate-100 text-slate-800">
            <tr>
              {archerPeriodHeaders.map((label, index) => (
                <th key={label} scope="col" className={`px-3 py-2 ${index === 0 ? "text-left" : "w-1/4 text-right"}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {archerPeriodRows(report).map((row, index, rows) => (
              <tr key={row.label} className={index === rows.length - 1 ? "bg-slate-100 font-semibold" : "border-b border-slate-200"}>
                <th scope="row" className="px-3 py-2 text-left">{row.label}</th>
                {archerTableGroups.map(({ key, label }) => (
                  <td key={key} className="px-3 py-1 text-right tabular-nums">
                    <ArcherSourceCount group={row.label} label={label} records={row[key].added} selection={evidence} onSelect={setEvidence} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: "Creation Date/Time", value: (record) => record.creationDateTime },
          { label: "Status", value: (record) => record.status },
        ]} />
      )}
    </section>
  );
}
