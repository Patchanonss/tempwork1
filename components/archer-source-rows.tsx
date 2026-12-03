import { useId } from "react";
import type { ArcherRecord, ArcherSourceEvidence } from "@/lib/archer-report";

type SourceColumn = { label: string; value: (record: ArcherRecord) => string | number };

export function ArcherSourceRows({ evidence, columns }: { evidence: ArcherSourceEvidence; columns: SourceColumn[] }) {
  const titleId = useId();
  const sourceColumns: SourceColumn[] = [
    ...columns,
    { label: "Sheet", value: (record) => record.sheet },
    { label: "Row", value: (record) => record.row },
  ];

  return (
    <section aria-labelledby={titleId} className="border-t border-slate-200 bg-slate-50 p-5">
      <h3 id={titleId} className="mb-3 font-semibold">{evidence.title}</h3>
      {evidence.records.length === 0 ? <p className="text-sm">No contributing records.</p> : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full border-collapse bg-white text-left text-sm">
            <thead className="sticky top-0 bg-slate-100">
              <tr>
                <th scope="col" className="whitespace-nowrap px-3 py-2">Tracking ID</th>
                {sourceColumns.map(({ label }) => (
                  <th key={label} scope="col" className="whitespace-nowrap px-3 py-2">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {evidence.records.map((record) => (
                <tr key={record.row} className="border-b border-slate-200">
                  <th scope="row" className="px-3 py-2 font-medium">{record.trackingId}</th>
                  {sourceColumns.map(({ label, value }) => <td key={label} className="px-3 py-2">{value(record)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ArcherSourceCount({
  group, label, records, selection, onSelect,
}: {
  group: string;
  label: string;
  records: ArcherRecord[];
  selection: ArcherSourceEvidence | null;
  onSelect: (evidence: ArcherSourceEvidence) => void;
}) {
  const title = `${group} — ${label}`;

  return (
    <button
      type="button"
      aria-label={`${group}, ${label}: ${records.length}`}
      aria-pressed={selection?.records === records && selection.title === title}
      onClick={() => onSelect({ title, records })}
      className="min-w-10 rounded px-2 py-1 font-semibold tabular-nums text-sky-800 underline decoration-sky-300 underline-offset-4 hover:bg-sky-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 aria-pressed:bg-sky-100"
    >
      {records.length}
    </button>
  );
}
