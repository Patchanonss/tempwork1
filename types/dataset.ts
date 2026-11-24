import type { ArcherWorkbook } from "@/lib/archer-workbook";

// ===== Web Worker Types =====

export type WorkerInboundMessage =
  | { type: "PROCESS_FILE"; payload: { fileBuffer: ArrayBuffer; fileName: string } }
  | { type: "PROCESS_ARCHER"; payload: { fileBuffer: ArrayBuffer } }
  | { type: "PROCESS_TEXT"; payload: { text: string } };

export type WorkerOutboundMessage =
  | { type: "PROGRESS"; payload: { stage: string; pct: number } }
  | { type: "DONE"; payload: WorkerResult }
  | { type: "ARCHER_DONE"; payload: ArcherWorkbook }
  | { type: "ERROR"; payload: { message: string } };

export interface WorkerResult {
  /** Header list (original names, before masking) */
  headers: string[];
  /** Preview rows — 10 rows, already masked */
  previewRows: Record<string, string>[];
  /** Full parsed dataset */
  rows: Record<string, string>[];
  /** File name or source name */
  sourceName: string;
  /** Summary stats */
  summary: DataSummary;
  /** Masking map: original => masked label */
  maskingMap: Record<string, string>;
  /** Reverse map: masked => original (kept in-memory only, never sent to AI) */
  reverseMaskingMap: Record<string, string>;
  /** Columns detected as sensitive / masked */
  maskedColumns: string[];
  /** Compact Evidence JSON ready to send to AI */
  evidenceJson: EvidenceJson;
  /** Processing time in ms */
  processingMs: number;
}

export interface DataSummary {
  totalRows: number;
  totalColumns: number;
  numericColumns: string[];
  textColumns: string[];
  dateColumns: string[];
  sensitiveColumns: string[];
  columnStats: Record<string, ColumnStat>;
}

export interface ColumnStat {
  type: "numeric" | "text" | "date" | "mixed";
  uniqueCount: number;
  nullCount: number;
  dominanceRatio?: number; // for Rule 1 — fraction of most-common value
  mean?: number;
  stdDev?: number;
  min?: number;
  max?: number;
  topValues?: Array<{ value: string; count: number; fraction: number }>;
}

// ===== Evidence JSON (the compact AI payload) =====

export interface EvidenceJson {
  meta: {
    totalRows: number;
    totalColumns: number;
    maskedColumns: string[];
    generatedAt: string;
    processingMs: number;
  };
  /** Rule 1 output: constant / near-constant columns collapsed to 1 line each */
  constantColumns: ConstantColumnSummary[];
  /** Rule 2 output: Top-10 and Bottom-10 rows for each key numeric column */
  pareto: ParetoSummary[];
  /** Rule 3 output: time-delta anomalies (or row-order deltas if no date col) */
  timeShifts: TimeShiftSummary[];
  /** Rule 4 output: outlier rows (>2 SD) with full context */
  outliers: OutlierRow[];
}

export interface ConstantColumnSummary {
  column: string;
  dominanceRatio: number;
  dominantValue: string;
  dominantCount: number;
  anomalyCount: number;
  anomalies: Array<{ value: string; count: number }>;
}

export interface ParetoSummary {
  column: string;
  total: number;
  top10: Array<Record<string, string>>;
  bottom10: Array<Record<string, string>>;
  top10Share: number; // fraction of total
}

export interface TimeShiftSummary {
  periodColumn: string;
  valueColumn: string;
  shifts: Array<{
    from: string;
    to: string;
    changePct: number;
    direction: "spike" | "drop";
  }>;
}

export interface OutlierRow {
  rowIndex: number;
  triggerColumn: string;
  zScore: number;
  direction: "high" | "low";
  row: Record<string, string>;
}
