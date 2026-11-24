import { ArcherSourceCount } from "@/components/archer-source-rows";
import { formatArcherPercent, type ArcherIssueStatusCounts, type ArcherSourceEvidence } from "@/lib/archer-report";

export function ArcherIssueStatusCells({ group, row, evidence, onSelect }: {
  group: string;
  row: ArcherIssueStatusCounts;
  evidence: ArcherSourceEvidence | null;
  onSelect: (evidence: ArcherSourceEvidence) => void;
}) {
  return (
    <>
      <td className="px-3 py-1 text-right tabular-nums">
        <ArcherSourceCount group={group} label="Closed" records={row.closed} selection={evidence} onSelect={onSelect} />
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{formatArcherPercent(row.closedShare)}</td>
      <td className="px-3 py-1 text-right tabular-nums">
        <ArcherSourceCount group={group} label="Carry Forward" records={row.carryForward} selection={evidence} onSelect={onSelect} />
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{formatArcherPercent(row.carryForwardShare)}</td>
    </>
  );
}
