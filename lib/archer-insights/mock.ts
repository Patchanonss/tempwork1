import "server-only";
import type { ReportInsight, TableEvidence } from "./contract";

export function analyzeMock(evidence: ReadonlyMap<string, TableEvidence>) {
  const insights: ReportInsight[] = [];
  const opened = evidence.get("T1-R1");
  if (opened) {
    const [period, issues, crs] = opened.values;
    insights.push({
      observation: `In ${period}, ${issues} new ${issues === 1 ? "issue was" : "issues were"} opened and ${crs} new change ${crs === 1 ? "request was" : "requests were"} recorded.`,
      evidenceIds: [opened.id],
      limitation: "The counts cover the selected month. Use comparable reports from other months to assess a trend.",
    });
  }

  const closing = evidence.get("T2-R5");
  if (closing) {
    const [, issues, crs] = closing.values;
    insights.push({
      observation: typeof issues === "number" && typeof crs === "number"
        ? `The Closing Backlog was ${issues} Issues and ${crs} Change Requests.`
        : "The Closing Backlog is unverified.",
      evidenceIds: [closing.id],
      limitation: "Review the prior-month coverage and the source records before interpreting the backlog.",
    });
  }

  const sla = [...evidence.values()].find(({ table, values }) => table === 3 && values[0] === "Grand Total");
  if (sla) {
    const [, , total, within, beyond] = sla.values;
    insights.push({
      observation: `Of the ${total} new Issues with matched severity, ${within} were within SLA and ${beyond} were beyond SLA.`,
      evidenceIds: [sla.id],
      limitation: "Review the SLA notes for missing or unrecognized resolutions included in Beyond SLA.",
    });
  }
  return { insights };
}
