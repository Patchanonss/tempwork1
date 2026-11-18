/**
 * lib/masking.ts
 *
 * Auto-Masking Engine — 100% Pure TypeScript, Zero external dependencies.
 * No data leaves the browser. All transformations are in-memory only.
 */

// ─── Sensitive Header Heuristics ─────────────────────────────────────────────

/** Column name patterns that strongly suggest a PII / sensitive identifier */
const SENSITIVE_HEADER_PATTERNS: RegExp[] = [
  // Company / Organisation
  /\bcompan(y|ies)\b/i,
  /\bcorp(oration)?\b/i,
  /\borganiz(ation)?\b/i,
  /\borganis(ation)?\b/i,
  /\bentit(y|ies)\b/i,
  /\bfirm\b/i,
  /\bvendor\b/i,
  /\bsupplier\b/i,
  /\bmerchant\b/i,
  /\bpartner\b/i,
  /\baccount.?name\b/i,
  /\bclient\b/i,
  /\bcustomer\b/i,
  /\bชื่อ.?(บริษัท|ร้าน|องค์กร)\b/i,
  /\bบริษัท\b/i,
  /\bลูกค้า\b/i,
  /\bร้านค้า\b/i,
  // Person name
  /\bname\b/i,
  /\bfull.?name\b/i,
  /\bfirst.?name\b/i,
  /\blast.?name\b/i,
  /\bชื่อ(ลูกค้า|คน|ผู้)?\b/i,
  /\bนามสกุล\b/i,
  // Contact / ID
  /\bemail\b/i,
  /\bphone\b/i,
  /\bmobile\b/i,
  /\btel(ephone)?\b/i,
  /\btax.?id\b/i,
  /\bregistr(ation)?.?no\b/i,
  /\bid.?no\b/i,
  /\bssn\b/i,
  /\bpassport\b/i,
];

/**
 * Returns true if the header name matches any sensitive pattern.
 */
export function isSensitiveHeader(header: string): boolean {
  return SENSITIVE_HEADER_PATTERNS.some((re) => re.test(header));
}

/**
 * Heuristically detect sensitive columns from actual DATA when header is ambiguous.
 * We look at the first `sampleSize` rows and check if >80% are non-numeric strings
 * of a "name-like" length (2–60 chars), not pure numbers.
 */
export function detectSensitiveByData(
  column: string,
  values: string[],
  sampleSize = 20
): boolean {
  const sample = values.slice(0, sampleSize).filter((v) => v && v.trim().length > 0);
  if (sample.length < 3) return false;

  const namelike = sample.filter((v) => {
    const trimmed = v.trim();
    if (trimmed.length < 2 || trimmed.length > 80) return false;
    // reject pure numbers / dates / percentages
    if (/^\d[\d,.\-/% ]+$/.test(trimmed)) return false;
    // reject URLs, emails (we handle them separately)
    if (/[@://]/.test(trimmed)) return false;
    return true;
  });

  // If >75% of sampled values look like names → flag it
  return namelike.length / sample.length > 0.75;
}

// ─── Masking Core ─────────────────────────────────────────────────────────────

type MaskingMap = Record<string, string>;   // original → masked
type ReverseMap = Record<string, string>;   // masked → original

export interface MaskingResult {
  maskedColumns: string[];
  maskingMap: MaskingMap;
  reverseMaskingMap: ReverseMap;
}

export interface MaskedRows {
  rows: Record<string, string>[];
  masking: MaskingResult;
}

/**
 * Builds a deterministic masking map for `sensitiveColumns`.
 * Values within each column are replaced by stable labels:
 *   - Company / customer / client columns → "CompA", "CompB", ...
 *   - Person name columns → "Person_A", "Person_B", ...
 *   - Email columns → "email_1@masked.local", ...
 *   - Other sensitive → "Entity_A", "Entity_B", ...
 *
 * The mapping is deterministic per input: same value always gets same label
 * within a processing run, so aggregation and cross-column joins still work.
 */
export function buildMaskingResult(
  headers: string[],
  rows: Record<string, any>[],
  sampleSize = 30
): MaskingResult {
  const maskedColumns: string[] = [];
  const maskingMap: MaskingMap = {};
  const reverseMaskingMap: ReverseMap = {};

  for (const header of headers) {
    const isHeader = isSensitiveHeader(header);
    const colValues = rows.slice(0, sampleSize).map((r) => String(r[header] ?? ""));
    const isData = !isHeader && detectSensitiveByData(header, colValues, sampleSize);

    if (!isHeader && !isData) continue;

    maskedColumns.push(header);

    // Determine prefix style
    const prefix = resolvePrefix(header);

    // Gather all unique non-empty values in this column across ALL rows
    const uniqueValues = Array.from(
      new Set(rows.map((r) => String(r[header] ?? "").trim()).filter(Boolean))
    );

    uniqueValues.forEach((original, idx) => {
      const label = `${prefix}${toAlphaLabel(idx)}`;
      maskingMap[`${header}::${original}`] = label;
      reverseMaskingMap[label] = original;
    });
  }

  return { maskedColumns, maskingMap, reverseMaskingMap };
}

/**
 * Applies the masking map to all rows, returning a new row array where
 * sensitive column values are replaced. All other columns are stringified as-is.
 */
export function applyMasking(
  rows: Record<string, any>[],
  maskedColumns: string[],
  maskingMap: MaskingMap
): Record<string, string>[] {
  return rows.map((row) => {
    const masked: Record<string, string> = {};
    for (const [col, val] of Object.entries(row)) {
      const raw = String(val ?? "").trim();
      if (maskedColumns.includes(col)) {
        masked[col] = maskingMap[`${col}::${raw}`] ?? raw;
      } else {
        masked[col] = raw;
      }
    }
    return masked;
  });
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Choose a readable prefix based on the column semantics.
 */
function resolvePrefix(header: string): string {
  const h = header.toLowerCase();
  if (/email/.test(h)) return "masked_email_";
  if (/phone|mobile|tel/.test(h)) return "phone_";
  if (/tax|id.?no|registr/.test(h)) return "TaxID_";
  if (/person|name|นาม|ชื่อ/.test(h)) return "Person_";
  // default: Company
  return "Comp";
}

/**
 * Converts a 0-based index to an Excel-style alpha label:
 * 0 → A, 1 → B, ..., 25 → Z, 26 → AA, ...
 */
function toAlphaLabel(idx: number): string {
  let label = "";
  let n = idx;
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

// ─── Numeric Sanitizer ───────────────────────────────────────────────────────

/**
 * Strips currency symbols, commas, percent signs and returns a float or NaN.
 */
export function sanitizeNumeric(raw: string): number {
  const cleaned = raw.replace(/[฿$€£¥,\s%]/g, "").replace(/[()]/g, "");
  return parseFloat(cleaned);
}
