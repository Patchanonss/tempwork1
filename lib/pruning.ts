/**
 * lib/pruning.ts
 *
 * 4 Pruning Rules — Pure TypeScript Math, Zero external dependencies.
 * Input: masked rows + column metadata
 * Output: compact EvidenceJson sub-sections
 */

import { sanitizeNumeric } from "./masking";
import type {
  ColumnStat,
  ConstantColumnSummary,
  ParetoSummary,
  TimeShiftSummary,
  OutlierRow,
} from "@/types/dataset";

// ─── Column Classification ────────────────────────────────────────────────────

const DATE_HEADER_PATTERNS = [
  /\bdate\b/i, /\bmonth\b/i, /\bperiod\b/i, /\bweek\b/i, /\bquarter\b/i,
  /\byear\b/i, /\btime\b/i, /\bวันที่\b/i, /\bเดือน\b/i, /\bงวด\b/i,
];

const TEXT_COLUMN_PATTERNS = [
  /\bremark\b/i, /\bnote\b/i, /\bdescription\b/i, /\bstatus\b/i,
  /\bcategory\b/i, /\btype\b/i, /\bregion\b/i, /\bzone\b/i,
  /\bชื่อ\b/i, /\bหมายเหตุ\b/i,
];

function isDateHeader(h: string): boolean {
  return DATE_HEADER_PATTERNS.some((re) => re.test(h));
}

/**
 * Classify each column as numeric / date / text / mixed.
 * Returns full ColumnStat for each column.
 */
export function classifyColumns(
  headers: string[],
  rows: Record<string, string>[]
): Record<string, ColumnStat> {
  const stats: Record<string, ColumnStat> = {};

  for (const col of headers) {
    const values = rows.map((r) => (r[col] ?? "").trim()).filter(Boolean);
    const totalNonNull = values.length;
    const nullCount = rows.length - totalNonNull;

    if (isDateHeader(col)) {
      const uniqueValues = Array.from(new Set(values));
      stats[col] = {
        type: "date",
        uniqueCount: uniqueValues.length,
        nullCount,
        topValues: computeTopValues(values, 5),
      };
      continue;
    }

    // Try numeric
    const numeric = values.map((v) => sanitizeNumeric(v));
    const validNums = numeric.filter((n) => !isNaN(n));
    const numericFraction = validNums.length / Math.max(totalNonNull, 1);

    if (numericFraction >= 0.75) {
      const { mean, stdDev, min, max } = computeStats(validNums);
      const uniqueCount = new Set(values).size;
      stats[col] = {
        type: "numeric",
        uniqueCount,
        nullCount,
        mean,
        stdDev,
        min,
        max,
        dominanceRatio: uniqueCount === 1 ? 1 : undefined,
      };
    } else {
      // Text / categorical
      const uniqueValues = Array.from(new Set(values));
      const topValues = computeTopValues(values, 10);
      const dominanceRatio = topValues[0]
        ? topValues[0].fraction
        : 0;
      stats[col] = {
        type: "text",
        uniqueCount: uniqueValues.length,
        nullCount,
        dominanceRatio,
        topValues,
      };
    }
  }

  return stats;
}

// ─── Rule 1: Constant / Near-Constant Columns (>95% same value) ─────────────

/**
 * Finds columns where the most common value appears in ≥95% of rows.
 * Returns a compact summary for each such column instead of raw data.
 */
export function applyRule1ConstantColumns(
  headers: string[],
  rows: Record<string, string>[],
  stats: Record<string, ColumnStat>,
  threshold = 0.95
): ConstantColumnSummary[] {
  const results: ConstantColumnSummary[] = [];

  for (const col of headers) {
    const stat = stats[col];
    if (!stat || stat.type === "numeric") continue; // only categorical/text
    if (!stat.topValues || stat.topValues.length === 0) continue;

    const top = stat.topValues[0];
    if (top.fraction < threshold) continue;

    const anomalies = stat.topValues
      .slice(1)
      .filter((v) => v.count > 0)
      .map((v) => ({ value: v.value, count: v.count }));

    const anomalyCount = rows.length - top.count;

    results.push({
      column: col,
      dominanceRatio: top.fraction,
      dominantValue: top.value,
      dominantCount: top.count,
      anomalyCount,
      anomalies,
    });
  }

  return results;
}

// ─── Rule 2: Pareto — Top/Bottom 10 for key numeric columns ─────────────────

/**
 * For every numeric column, sorts all rows and returns the top 10 and
 * bottom 10 rows (all columns included), plus the cumulative share of
 * total that the top 10 represent.
 */
export function applyRule2Pareto(
  headers: string[],
  rows: Record<string, string>[],
  stats: Record<string, ColumnStat>,
  topN = 10
): ParetoSummary[] {
  const results: ParetoSummary[] = [];

  const numericCols = headers.filter(
    (h) => stats[h]?.type === "numeric" && (stats[h].uniqueCount ?? 0) > 1
  );

  for (const col of numericCols) {
    const withNums = rows
      .map((row) => ({ row, num: sanitizeNumeric(row[col] ?? "") }))
      .filter((x) => !isNaN(x.num));

    if (withNums.length < topN * 2) continue;

    withNums.sort((a, b) => b.num - a.num);

    const total = withNums.reduce((s, x) => s + x.num, 0);
    const top10Nums = withNums.slice(0, topN);
    const bottom10Nums = withNums.slice(-topN).reverse();
    const top10Sum = top10Nums.reduce((s, x) => s + x.num, 0);

    results.push({
      column: col,
      total,
      top10: top10Nums.map((x) => x.row),
      bottom10: bottom10Nums.map((x) => x.row),
      top10Share: total !== 0 ? top10Sum / total : 0,
    });
  }

  return results;
}

// ─── Rule 3: Time Deltas & Sudden Shifts ─────────────────────────────────────

const SPIKE_THRESHOLD = 0.3;  // +30% → spike
const DROP_THRESHOLD = -0.25; // -25% → drop

/**
 * Looks for a date/period column and computes period-over-period % change
 * for each numeric column. Returns shifts that exceed the spike/drop thresholds.
 */
export function applyRule3TimeShifts(
  headers: string[],
  rows: Record<string, string>[],
  stats: Record<string, ColumnStat>
): TimeShiftSummary[] {
  const dateCols = headers.filter((h) => stats[h]?.type === "date");
  const numericCols = headers.filter(
    (h) => stats[h]?.type === "numeric" && (stats[h].uniqueCount ?? 0) > 1
  );

  if (numericCols.length === 0) return [];

  // ── Case A: We have an explicit date/period column ────────────────────────
  if (dateCols.length > 0) {
    const periodCol = dateCols[0];
    const results: TimeShiftSummary[] = [];

    for (const valCol of numericCols) {
      const periodTotals = new Map<string, number>();

      for (const row of rows) {
        const period = (row[periodCol] ?? "").trim();
        const val = sanitizeNumeric(row[valCol] ?? "");
        if (!period || isNaN(val)) continue;
        periodTotals.set(period, (periodTotals.get(period) ?? 0) + val);
      }

      const sortedPeriods = Array.from(periodTotals.keys()).sort();
      if (sortedPeriods.length < 2) continue;

      const shifts: TimeShiftSummary["shifts"] = [];
      for (let i = 1; i < sortedPeriods.length; i++) {
        const prev = sortedPeriods[i - 1];
        const curr = sortedPeriods[i];
        const prevVal = periodTotals.get(prev)!;
        const currVal = periodTotals.get(curr)!;
        if (prevVal === 0) continue;

        const changePct = (currVal - prevVal) / Math.abs(prevVal);
        if (changePct >= SPIKE_THRESHOLD) {
          shifts.push({ from: prev, to: curr, changePct, direction: "spike" });
        } else if (changePct <= DROP_THRESHOLD) {
          shifts.push({ from: prev, to: curr, changePct, direction: "drop" });
        }
      }

      if (shifts.length > 0) {
        results.push({ periodColumn: periodCol, valueColumn: valCol, shifts });
      }
    }
    return results;
  }

  // ── Case B: No date column — use row order as implicit time axis ──────────
  const results: TimeShiftSummary[] = [];
  const WINDOW = Math.max(1, Math.floor(rows.length / 10)); // ~10 buckets

  for (const valCol of numericCols) {
    const buckets: number[] = [];
    for (let i = 0; i < 10; i++) {
      const slice = rows.slice(i * WINDOW, (i + 1) * WINDOW);
      const vals = slice.map((r) => sanitizeNumeric(r[valCol] ?? "")).filter((n) => !isNaN(n));
      if (vals.length === 0) continue;
      buckets.push(vals.reduce((s, n) => s + n, 0) / vals.length);
    }

    const shifts: TimeShiftSummary["shifts"] = [];
    for (let i = 1; i < buckets.length; i++) {
      const prev = buckets[i - 1];
      const curr = buckets[i];
      if (prev === 0) continue;
      const changePct = (curr - prev) / Math.abs(prev);
      if (changePct >= SPIKE_THRESHOLD) {
        shifts.push({
          from: `Bucket_${i}`,
          to: `Bucket_${i + 1}`,
          changePct,
          direction: "spike",
        });
      } else if (changePct <= DROP_THRESHOLD) {
        shifts.push({
          from: `Bucket_${i}`,
          to: `Bucket_${i + 1}`,
          changePct,
          direction: "drop",
        });
      }
    }

    if (shifts.length > 0) {
      results.push({ periodColumn: "row_order", valueColumn: valCol, shifts });
    }
  }

  return results;
}

// ─── Rule 4: Outlier Rows (>2 SD from mean) ──────────────────────────────────

/**
 * For each numeric column, finds rows whose value is > 2 standard deviations
 * from the mean. Returns the full row (all columns, already masked) so the AI
 * can reason about context (remarks, categories, etc.).
 *
 * Caps at `maxOutliers` total to stay within the Evidence JSON size budget.
 */
export function applyRule4Outliers(
  headers: string[],
  rows: Record<string, string>[],
  stats: Record<string, ColumnStat>,
  sdThreshold = 2,
  maxOutliers = 30
): OutlierRow[] {
  const results: OutlierRow[] = [];
  const seenRows = new Set<number>();

  const numericCols = headers.filter(
    (h) => stats[h]?.type === "numeric" && stats[h].mean !== undefined
  );

  for (const col of numericCols) {
    if (results.length >= maxOutliers) break;

    const { mean = 0, stdDev = 0 } = stats[col];
    if (stdDev === 0) continue;

    rows.forEach((row, idx) => {
      if (results.length >= maxOutliers) return;
      if (seenRows.has(idx)) return;

      const val = sanitizeNumeric(row[col] ?? "");
      if (isNaN(val)) return;

      const z = (val - mean) / stdDev;
      if (Math.abs(z) >= sdThreshold) {
        seenRows.add(idx);
        results.push({
          rowIndex: idx,
          triggerColumn: col,
          zScore: parseFloat(z.toFixed(2)),
          direction: z > 0 ? "high" : "low",
          row,
        });
      }
    });
  }

  // Sort by absolute z-score descending
  results.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));
  return results.slice(0, maxOutliers);
}

// ─── Shared Math Helpers ──────────────────────────────────────────────────────

function computeStats(nums: number[]): {
  mean: number;
  stdDev: number;
  min: number;
  max: number;
} {
  const n = nums.length;
  if (n === 0) return { mean: 0, stdDev: 0, min: 0, max: 0 };
  const mean = nums.reduce((s, x) => s + x, 0) / n;
  const variance = nums.reduce((s, x) => s + (x - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return { mean, stdDev, min, max };
}

function computeTopValues(
  values: string[],
  topN: number
): Array<{ value: string; count: number; fraction: number }> {
  const freq = new Map<string, number>();
  for (const v of values) {
    freq.set(v, (freq.get(v) ?? 0) + 1);
  }
  const total = values.length;
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([value, count]) => ({ value, count, fraction: count / total }));
}
