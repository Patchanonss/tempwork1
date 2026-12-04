"use client";

import { useEffect, useRef, useState } from "react";
import { insightLimits, type AnalysisResponse, type InsightMode, type TableEvidence } from "@/lib/archer-insights/contract";
import type { ReportAnalysisResult } from "@/lib/archer-dashboard";
import { buildAnalysisReport } from "@/lib/archer-insights/report-tables";
import { archerReportSectionNames, formatArcherMonth, formatArcherReportText, type ArcherReport } from "@/lib/archer-report";

type Analysis =
  | { status: "idle" | "pending" }
  | { status: "error"; message: string }
  | { status: "success"; result: ReportAnalysisResult };

const path = "/api/analyze";

export function ArcherReportAnalysis({ report, onInclude }: {
  report: ArcherReport;
  onInclude: (result: ReportAnalysisResult | null) => void;
}) {
  const [mode, setMode] = useState<InsightMode | "loading" | "unavailable">("loading");
  const [analysis, setAnalysis] = useState<Analysis>({ status: "idle" });
  const [included, setIncluded] = useState(false);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadMode() {
      try {
        const response = await fetch(path, { signal: controller.signal, cache: "no-store" });
        const { mode } = await response.json();
        if (!response.ok || (mode !== "mock" && mode !== "live")) throw new Error("Unexpected analysis mode");
        if (!controller.signal.aborted) setMode(mode);
      } catch {
        if (!controller.signal.aborted) setMode("unavailable");
      }
    }
    void loadMode();
    return () => {
      controller.abort();
      inFlight.current?.abort();
    };
  }, []);

  async function analyze() {
    if (inFlight.current || (mode !== "mock" && mode !== "live")) return;
    const controller = new AbortController();
    inFlight.current = controller;
    setAnalysis({ status: "pending" });
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, report: buildAnalysisReport(report) }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]),
      });
      const result: AnalysisResponse = await response.json();
      if (controller.signal.aborted) return;
      if (result.mode !== "mock" && result.mode !== "live") throw new Error("Unexpected analysis mode");
      setMode(result.mode);
      if (result.ok === false && typeof result.error?.message === "string") {
        setAnalysis({ status: "error", message: result.error.message });
      } else if (response.ok && result.ok === true && Array.isArray(result.insights) && Array.isArray(result.evidence)) {
        setAnalysis({ status: "success", result });
        onInclude(result);
      } else {
        throw new Error("Unexpected analysis response");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof DOMException && error.name === "TimeoutError"
        ? "The analysis timed out. Try again."
        : "Could not complete the report analysis. Try again.";
      setAnalysis({ status: "error", message });
    } finally {
      if (inFlight.current === controller) inFlight.current = null;
    }
  }

  function changeIncluded(checked: boolean) {
    setIncluded(checked);
    if (!checked) {
      inFlight.current?.abort();
      inFlight.current = null;
      onInclude(null);
      if (analysis.status === "pending") setAnalysis({ status: "idle" });
      return;
    }
    if (analysis.status === "success" && analysis.result.insights.length) {
      onInclude(analysis.result);
      return;
    }
    void analyze();
  }

  const pending = analysis.status === "pending";
  const skipped = analysis.status === "success" ? analysis.result.skippedOverEvidenceLimit ?? 0 : 0;
  const modeLabel = { loading: "Checking mode…", unavailable: "Mode unavailable", mock: "Mock mode", live: "Live mode" };

  return (
    <section aria-label="AI report analysis">
      <label className="flex w-fit items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={included} disabled={mode === "loading" || mode === "unavailable"}
          aria-describedby="report-analysis-mode" onChange={(event) => changeIncluded(event.target.checked)} />
        Include AI insights in preview and PDF
      </label>
      <p id="report-analysis-mode" className="mt-1 text-xs text-slate-600">
        {modeLabel[mode]} · {formatArcherMonth(report.period)}
        {mode === "live" && " · Analysis sends monthly report totals and group breakdowns to the configured AI provider."}
      </p>
      <p aria-live="polite" aria-atomic="true" className="text-sm text-slate-600 [&:not(:empty)]:mt-3">
        {pending && "Analyzing the selected month's report. Wait for observations before downloading with AI insights."}
        {included && analysis.status === "success" && (analysis.result.insights.length
          ? "Observations ready for review."
          : "No observations available to show.")}
        {included && skipped > 0 && (
          <span className="mt-1 block text-amber-800">
            Skipped {skipped} {skipped === 1 ? "observation" : "observations"} that cited more than {insightLimits.acceptedEvidenceRows} evidence rows.
          </span>
        )}
      </p>
      {included && analysis.status === "error" && <p role="alert" className="mt-3 text-sm text-red-700">{analysis.message} Uncheck and check the box to retry.</p>}
      {included && analysis.status === "success" && analysis.result.insights.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="w-fit cursor-pointer font-medium text-sky-800">Review AI observations and evidence</summary>
          {analysis.result.mode === "mock" && <h3 className="mt-3 font-semibold text-slate-900">Example AI insights</h3>}
          <ul className="mt-3 space-y-3">
            {analysis.result.insights.map(({ observation, limitation, evidenceIds }, index) => (
              <li key={index} className="space-y-2 rounded-md bg-slate-50 p-3 text-sm">
                <p className="font-medium">{formatArcherReportText(observation)}</p>
                <p className="text-slate-700"><strong>Limits and follow-up.</strong> {formatArcherReportText(limitation)}</p>
                {evidenceIds.map((id) => {
                  const row = analysis.result.evidence.find((row) => row.id === id);
                  return row && <Evidence key={id} row={row} />;
                })}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Evidence({ row }: { row: TableEvidence }) {
  const section = archerReportSectionNames[row.table as keyof typeof archerReportSectionNames] ?? "Report evidence";
  return (
    <details className="rounded border border-slate-200 bg-white px-3 py-2">
      <summary className="cursor-pointer font-medium text-sky-800">{section} · {row.values[0]}</summary>
      <dl className="mt-2 grid gap-1.5 sm:grid-cols-[max-content_1fr]">
        {row.headers.map((label, index) => (
          <div key={label} className="sm:contents">
            <dt className="font-medium text-slate-700">{label}</dt>
            <dd className="min-w-0 break-words">{row.values[index]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
