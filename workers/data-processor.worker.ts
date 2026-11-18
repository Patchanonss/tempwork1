/**
 * workers/data-processor.worker.ts
 *
 * Web Worker — runs ENTIRELY off the Main Thread.
 * - Parses CSV / TSV / Excel via xlsx + papaparse
 * - Applies Auto-Masking (company / client / person names)
 * - Runs 4 Pruning Rules to produce compact Evidence JSON
 * - NEVER sends raw 5,000-row arrays back to Main Thread
 *
 * No external HTTP calls, no telemetry, no data leaving the browser.
 */

/// <reference lib="webworker" />

import * as XLSX from "xlsx";
import Papa from "papaparse";

import {
  buildMaskingResult,
  applyMasking,
} from "@/lib/masking";

import {
  classifyColumns,
  applyRule1ConstantColumns,
  applyRule2Pareto,
  applyRule3TimeShifts,
  applyRule4Outliers,
} from "@/lib/pruning";

import type { WorkerInboundMessage, WorkerResult } from "@/types/dataset";

// ─── Message Handler ──────────────────────────────────────────────────────────

self.onmessage = async (event: MessageEvent<WorkerInboundMessage>) => {
  const { type, payload } = event.data;

  try {
    if (type === "PROCESS_FILE") {
      const { fileBuffer, fileName } = payload;
      await processFile(fileBuffer, fileName);
    } else if (type === "PROCESS_TEXT") {
      const { text } = payload;
      await processText(text);
    }
  } catch (err: any) {
    postMessage({ type: "ERROR", payload: { message: err?.message ?? "Unknown worker error" } });
  }
};

// ─── File Processing ──────────────────────────────────────────────────────────

async function processFile(buffer: ArrayBuffer, fileName: string) {
  const t0 = performance.now();
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";

  postProgress("Reading file…", 5);

  let headers: string[] = [];
  let rawRows: Record<string, any>[] = [];

  if (extension === "xlsx" || extension === "xls") {
    const wb = XLSX.read(buffer, { type: "array" });
    const sheetName = wb.SheetNames[0];
    if (!sheetName) throw new Error("Excel workbook contains no sheets.");
    const ws = wb.Sheets[sheetName];

    const rawData = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "", blankrows: false });
    if (!rawData || rawData.length === 0) throw new Error("Excel sheet is empty.");

    const headerRow = (rawData[0] as any[]) || [];
    headers = headerRow.map((h: any, i: number) =>
      h !== null && h !== undefined && String(h).trim() !== "" ? String(h).trim() : `Col_${i + 1}`
    );

    for (let i = 1; i < rawData.length; i++) {
      const rowArr = rawData[i] as any[];
      const hasContent = rowArr.some((v) => v !== null && v !== undefined && String(v).trim() !== "");
      if (!hasContent) continue;
      const rowObj: Record<string, any> = {};
      headers.forEach((h, ci) => { rowObj[h] = rowArr[ci] !== undefined ? String(rowArr[ci]) : ""; });
      rawRows.push(rowObj);
    }
  } else {
    // CSV / TSV — PapaParse handles both
    const uint8 = new Uint8Array(buffer);
    const text = new TextDecoder("utf-8").decode(uint8);
    ({ headers, rawRows } = parseDelimitedText(text));
  }

  if (headers.length === 0 || rawRows.length === 0) {
    throw new Error("No parseable data found in this file.");
  }

  await runPipeline(headers, rawRows, t0);
}

// ─── Text / Paste Processing ──────────────────────────────────────────────────

async function processText(text: string) {
  const t0 = performance.now();
  postProgress("Parsing pasted data…", 5);

  const { headers, rawRows } = parseDelimitedText(text.trim());

  if (headers.length === 0 || rawRows.length === 0) {
    throw new Error("Could not detect tabular structure in pasted text.");
  }

  await runPipeline(headers, rawRows, t0);
}

// ─── Shared Pipeline ──────────────────────────────────────────────────────────

async function runPipeline(
  headers: string[],
  rawRows: Record<string, any>[],
  t0: number
) {
  postProgress("Building masking map…", 20);

  // 1. Build masking map from RAW rows (before any string coercion)
  const maskingResult = buildMaskingResult(headers, rawRows, 50);

  postProgress("Applying masking to all rows…", 35);

  // 2. Apply masking — now all sensitive values become CompA / CompB, etc.
  const maskedRows = applyMasking(rawRows, maskingResult.maskedColumns, maskingResult.maskingMap);

  postProgress("Classifying columns…", 50);

  // 3. Classify columns (numeric / text / date) & compute basic stats
  const columnStats = classifyColumns(headers, maskedRows);

  postProgress("Pruning Rule 1 (constant columns)…", 60);
  const constantColumns = applyRule1ConstantColumns(headers, maskedRows, columnStats);

  postProgress("Pruning Rule 2 (Pareto top/bottom 10)…", 70);
  const pareto = applyRule2Pareto(headers, maskedRows, columnStats);

  postProgress("Pruning Rule 3 (time shifts)…", 80);
  const timeShifts = applyRule3TimeShifts(headers, maskedRows, columnStats);

  postProgress("Pruning Rule 4 (outlier rows)…", 90);
  const outliers = applyRule4Outliers(headers, maskedRows, columnStats);

  postProgress("Building Evidence JSON…", 95);

  const processingMs = Math.round(performance.now() - t0);

  // 4. Assemble Evidence JSON (compact, AI-ready)
  const evidenceJson = {
    meta: {
      totalRows: maskedRows.length,
      totalColumns: headers.length,
      maskedColumns: maskingResult.maskedColumns,
      generatedAt: new Date().toISOString(),
      processingMs,
    },
    constantColumns,
    pareto: pareto.map((p) => ({
      column: p.column,
      total: p.total,
      top10Share: parseFloat(p.top10Share.toFixed(3)),
      top10: p.top10,
      bottom10: p.bottom10,
    })),
    timeShifts,
    outliers,
  };

  // 5. Classify columns for summary
  const numericColumns = headers.filter((h) => columnStats[h]?.type === "numeric");
  const textColumns = headers.filter((h) => columnStats[h]?.type === "text");
  const dateColumns = headers.filter((h) => columnStats[h]?.type === "date");

  // 6. Build the result — only preview (10 rows) goes back, NOT all 5,000 rows
  const result: WorkerResult = {
    headers,
    previewRows: maskedRows.slice(0, 10),
    summary: {
      totalRows: maskedRows.length,
      totalColumns: headers.length,
      numericColumns,
      textColumns,
      dateColumns,
      sensitiveColumns: maskingResult.maskedColumns,
      columnStats,
    },
    maskingMap: maskingResult.maskingMap,
    reverseMaskingMap: maskingResult.reverseMaskingMap,
    maskedColumns: maskingResult.maskedColumns,
    evidenceJson,
    processingMs,
  };

  postMessage({ type: "DONE", payload: result });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseDelimitedText(text: string): { headers: string[]; rawRows: Record<string, any>[] } {
  const result = Papa.parse<Record<string, any>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    dynamicTyping: false,
    // Let PapaParse auto-detect delimiter (tab vs comma vs semicolon)
  });

  const rawHeaders = result.meta.fields ?? [];
  const headers = rawHeaders.map((h, i) =>
    h && h.trim().length > 0 ? h.trim() : `Col_${i + 1}`
  );

  const rawRows = (result.data as Record<string, any>[]).filter((row) =>
    Object.values(row).some((v) => v !== null && v !== undefined && String(v).trim() !== "")
  );

  return { headers, rawRows };
}

function postProgress(stage: string, pct: number) {
  postMessage({ type: "PROGRESS", payload: { stage, pct } });
}
