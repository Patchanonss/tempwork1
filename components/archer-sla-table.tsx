import { useState } from "react";
import { ArcherSourceCount, ArcherSourceRows } from "@/components/archer-source-rows";
import {
  archerSlaHeaders,
  archerSlaTitle,
  formatArcherMonth,
  formatArcherPercent,
  type ArcherSourceEvidence,
  type ArcherSlaReport,
} from "@/lib/archer-report";

export function ArcherSlaTable({ sla, period }: { sla: ArcherSlaReport; period: string }) {
  const [evidence, setEvidence] = useState<ArcherSourceEvidence | null>(null);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="table-3-title">
      <h2 id="table-3-title" className="px-5 pt-5 text-xl font-semibold text-slate-950">
        {archerSlaTitle} — {formatArcherMonth(period)}
      </h2>
      {sla.rows && (
        <div className="overflow-x-auto px-5 pt-5">
          <table aria-labelledby="table-3-title" className="w-full border-collapse text-sm">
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
      )}
      <div className="space-y-2 p-5 text-sm text-slate-600">
        {sla.notes.map(({ text, evidence: source }) => (
          <div key={text}>
            <p>{text}</p>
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
      {evidence && (
        <ArcherSourceRows evidence={evidence} columns={[
          { label: "Severity", value: (record) => record.severity?.trim() || "-" },
          { label: "SLA Resolutions", value: (record) => record.slaResolution?.trim() || "-" },
        ]} />
      )}
    </section>
  );
}
