import { isObject, validateInsights, type AnalysisDiagnostic, type AnalysisResponse, type InsightMode } from "@/lib/archer-insights/contract";
import { analyzeWithProvider } from "@/lib/archer-insights/groq";
import { resolveModelConfig } from "@/lib/archer-insights/model-presets";
import { JsonBodyTooLarge, readBoundedJson } from "@/lib/archer-insights/json";
import { analyzeMock } from "@/lib/archer-insights/mock";
import { isAnalysisReport, maxAnalysisBytes, prepareAnalysis } from "@/lib/archer-insights/report-tables";

export const maxDuration = 30;

const errors = {
  invalid_request: { status: 400, message: "Analysis requires the aggregate values of Tables 1–7 for one report month." },
  report_too_large: { status: 413, message: "This month's Tables 1–7 exceed the size limit for AI analysis." },
  mode_changed: { status: 409, message: "Analysis mode has changed. Check the current mode before trying again." },
  missing_config: { status: 503, message: "Live mode requires a valid AI preset and provider settings on the server." },
  timeout: { status: 504, message: "The AI provider did not respond in time. Try again." },
  rate_limit: { status: 429, message: "The AI provider returned a rate limit. Try again later." },
  invalid_response: { status: 502, message: "The analysis returned an invalid result. Try again." },
  provider_error: { status: 502, message: "The AI provider could not analyze this report. Check the server settings or try again." },
};

function getMode(): InsightMode {
  return process.env.ARCHER_INSIGHTS_MODE === "live" ? "live" : "mock";
}

function reply(body: AnalysisResponse | { mode: InsightMode }, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function failure(mode: InsightMode, code: keyof typeof errors, diagnostic?: AnalysisDiagnostic) {
  const { status, message } = errors[code];
  if (status === 502 && diagnostic) console.warn("Archer analysis 502", JSON.stringify(diagnostic));
  return reply({ ok: false, mode, error: { code, message } }, status);
}

export function GET() {
  return reply({ mode: getMode() });
}

export async function POST(request: Request) {
  const mode = getMode();
  const site = request.headers.get("sec-fetch-site");
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if ((site && site !== "same-origin" && site !== "none") || contentType !== "application/json") {
    return failure(mode, "invalid_request");
  }
  if (Number(request.headers.get("content-length")) > maxAnalysisBytes) return failure(mode, "report_too_large");

  let body: unknown;
  try {
    body = await readBoundedJson(request.body, maxAnalysisBytes);
  } catch (error) {
    return failure(mode, error instanceof JsonBodyTooLarge ? "report_too_large" : "invalid_request");
  }
  if (!isObject(body) || Object.keys(body).length !== 2 || !isAnalysisReport(body.report) ||
      (body.mode !== "mock" && body.mode !== "live")) return failure(mode, "invalid_request");
  if (body.mode !== mode) return failure(mode, "mode_changed");

  const { input, evidence } = prepareAnalysis(body.report);
  if (Buffer.byteLength(input) > 2 * maxAnalysisBytes) return failure(mode, "report_too_large");
  let result: unknown;
  if (mode === "live") {
    const config = resolveModelConfig(process.env);
    if (!config) return failure(mode, "missing_config");

    const provider = await analyzeWithProvider(input, config, request.signal);
    if (!provider.ok) return failure(mode, provider.code, provider.diagnostic);
    result = provider.data;
  } else {
    result = analyzeMock(evidence);
  }

  const validation = validateInsights(result, new Set(evidence.keys()));
  if (!validation.ok) return failure(mode, "invalid_response", validation.diagnostic);
  const { insights, skippedOverEvidenceLimit } = validation;
  const cited = new Set(insights.flatMap((insight) => insight.evidenceIds));
  return reply({
    ok: true,
    mode,
    insights,
    evidence: [...evidence.values()].filter(({ id }) => cited.has(id)),
    skippedOverEvidenceLimit,
  });
}
