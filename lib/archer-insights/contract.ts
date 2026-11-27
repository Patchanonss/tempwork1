export type InsightMode = "mock" | "live";

export type TableValue = string | number;

export interface AnalysisTable {
  number: number;
  rows: TableValue[][] | null;
  notes: string[];
}

export interface AnalysisReport {
  period: string;
  tables: AnalysisTable[];
}

export interface TableEvidence {
  id: string;
  table: number;
  headers: string[];
  values: TableValue[];
}

export interface ReportInsight {
  observation: string;
  evidenceIds: string[];
  limitation: string;
}

export type AnalysisResponse =
  | { ok: true; mode: InsightMode; insights: ReportInsight[]; evidence: TableEvidence[]; skippedOverEvidenceLimit?: number }
  | { ok: false; mode: InsightMode; error: { code: string; message: string } };

export const insightLimits = {
  count: 4,
  evidenceRows: 4,
  acceptedEvidenceRows: 6,
  observation: 320,
  limitation: 260,
};

export interface AnalysisDiagnostic {
  reason: "finish_reason=length" | "unexpected_finish_reason" | "invalid_provider_shape" |
    "invalid_json" | "provider_http_error" | "provider_request_error" | "response_too_large" |
    "invalid_insights_shape" | "too_many_insights" | "invalid_insight_shape" | "invalid_text" |
    "text_too_long" | "invalid_evidence_count" | "invalid_evidence_id" | "unknown_evidence_id" |
    "duplicate_evidence_id";
  actual?: number;
  limit?: number;
  upstreamStatus?: number;
  knownEvidenceCount?: number;
  errorCode?: string;
  errorType?: string;
  requestId?: string;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateInsights(result: unknown, sentIds: ReadonlySet<string>):
  { ok: true; insights: ReportInsight[]; skippedOverEvidenceLimit?: number } | { ok: false; diagnostic: AnalysisDiagnostic } {
  if (!isObject(result) || Object.keys(result).length !== 1 || !Array.isArray(result.insights)) {
    return { ok: false, diagnostic: { reason: "invalid_insights_shape" } };
  }
  if (result.insights.length > insightLimits.count) {
    return { ok: false, diagnostic: { reason: "too_many_insights", actual: result.insights.length, limit: insightLimits.count } };
  }

  const insights: ReportInsight[] = [];
  let skippedOverEvidenceLimit = 0;
  for (const insight of result.insights) {
    if (!isObject(insight) || Object.keys(insight).length !== 3 || !Array.isArray(insight.evidenceIds)) {
      return { ok: false, diagnostic: { reason: "invalid_insight_shape" } };
    }
    const { observation, limitation } = insight;
    if (typeof observation !== "string" || !observation.trim() ||
        typeof limitation !== "string" || !limitation.trim()) {
      return { ok: false, diagnostic: { reason: "invalid_text" } };
    }
    for (const [text, limit] of [[observation, insightLimits.observation], [limitation, insightLimits.limitation]] as const) {
      if (text.length > limit) {
        return { ok: false, diagnostic: { reason: "text_too_long", actual: text.length, limit } };
      }
    }
    if (insight.evidenceIds.length === 0) {
      return { ok: false, diagnostic: { reason: "invalid_evidence_count", actual: 0 } };
    }
    if (insight.evidenceIds.length > insightLimits.acceptedEvidenceRows) {
      skippedOverEvidenceLimit++;
      continue;
    }

    const evidenceIds = new Set<string>();
    for (const id of insight.evidenceIds) {
      if (typeof id !== "string") return { ok: false, diagnostic: { reason: "invalid_evidence_id" } };
      if (!sentIds.has(id)) {
        return { ok: false, diagnostic: { reason: "unknown_evidence_id", knownEvidenceCount: sentIds.size } };
      }
      if (evidenceIds.has(id)) return { ok: false, diagnostic: { reason: "duplicate_evidence_id" } };
      evidenceIds.add(id);
    }
    insights.push({
      observation: observation.trim(),
      evidenceIds: [...evidenceIds],
      limitation: limitation.trim(),
    });
  }
  return skippedOverEvidenceLimit ? { ok: true, insights, skippedOverEvidenceLimit } : { ok: true, insights };
}
