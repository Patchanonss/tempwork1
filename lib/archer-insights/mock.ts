import "server-only";
import type { ReportInsight, TableEvidence } from "./contract";

export function analyzeMock(evidence: ReadonlyMap<string, TableEvidence>) {
  const insights: ReportInsight[] = [];
  const opened = evidence.get("T1-R1");
  if (opened) {
    const [period, issues, crs] = opened.values;
    insights.push({
      observation: `In ${period}, Table 1 shows ${issues} new ${issues === 1 ? "issue" : "issues"} and ${crs} new change ${crs === 1 ? "request" : "requests"}.`,
      evidenceIds: [opened.id],
      limitation: "The counts cover the selected month. Use comparable reports from other months to assess a trend.",
    });
  }

  const closing = evidence.get("T2-R5");
  if (closing) {
    const [, issues, crs] = closing.values;
    insights.push({
      observation: typeof issues === "number" && typeof crs === "number"
        ? `Table 2 shows a Closing Backlog of ${issues} for Issues and ${crs} for Change Requests.`
        : "Table 2 marks Closing Backlog as unverified.",
      evidenceIds: [closing.id],
      limitation: "Review the prior-month coverage and the source records before interpreting the backlog.",
    });
  }

  const sla = [...evidence.values()].find(({ table, values }) => table === 3 && values[0] === "Grand Total");
  if (sla) {
    const [, , total, within, beyond] = sla.values;
    insights.push({
      observation: `Table 3 shows ${within} Issues within SLA and ${beyond} beyond SLA across ${total} Issues with matched severity.`,
      evidenceIds: [sla.id],
      limitation: "Review the SLA notes for missing or unrecognized resolutions included in Beyond SLA.",
    });
  }
  return { insights };
}
