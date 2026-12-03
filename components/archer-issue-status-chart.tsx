import { ArcherSourceCount } from "@/components/archer-source-rows";
import type { ArcherIssueStatusCounts, ArcherSourceEvidence } from "@/lib/archer-report";

type StatusRow = Pick<ArcherIssueStatusCounts, "closed" | "carryForward"> & { label: string };

export function ArcherIssueStatusChart({ rows, emptyMessage, evidence, onSelect }: {
  rows: StatusRow[];
  emptyMessage: string;
  evidence: ArcherSourceEvidence | null;
  onSelect: (evidence: ArcherSourceEvidence) => void;
}) {
  const populated = rows.filter(({ closed, carryForward }) => closed.length + carryForward.length > 0);
  const maxCount = populated.reduce((max, row) => Math.max(max, row.closed.length + row.carryForward.length), 1);

  if (populated.length === 0) {
    return <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 px-3 py-2.5 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 sm:text-sm">
        <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-teal-600" />Closed</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-amber-500" />Carry Forward</span>
        <span className="text-xs">Bar length shows the number of Issues</span>
      </div>
      <div className="max-h-[28rem] space-y-3 overflow-y-auto pb-1">
        {populated.map(({ label, closed, carryForward }) => (
          <div key={label} role="group" aria-label={`${label} status`} className="space-y-1.5 border-t border-slate-200 pt-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="min-w-0 max-w-full text-sm font-semibold text-slate-950 [overflow-wrap:anywhere]">{label}</h3>
              <p className="text-sm tabular-nums text-slate-600">{closed.length + carryForward.length} opened</p>
            </div>
            <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              <span className="bg-teal-600" style={{ width: `${closed.length / maxCount * 100}%` }} />
              <span className="bg-amber-500" style={{ width: `${carryForward.length / maxCount * 100}%` }} />
            </div>
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-slate-700">
              <span>
                <ArcherSourceCount group={label} label="Closed" records={closed} selection={evidence} onSelect={onSelect} />
                {" "}Closed
              </span>
              <span>
                <ArcherSourceCount group={label} label="Carry Forward" records={carryForward} selection={evidence} onSelect={onSelect} />
                {" "}Carry Forward
              </span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
