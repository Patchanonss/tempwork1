/**
 * lib/masking.ts
 *
 * Auto-Masking Engine — 100% Pure TypeScript, Zero external dependencies.
 * No data leaves the browser. All transformations are in-memory only.
 */

// ─── Sensitive Header Heuristics ─────────────────────────────────────────────

/** Column name patterns that indicate PII / confidential entity identifiers */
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

// ─── Masking Core ─────────────────────────────────────────────────────────────

type MaskingMap = Record<string, string>; // "Column::Original" -> "CompA"
type ReverseMap = Record<string, string>; // "CompA" -> "Original"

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
 * Builds a globally unique, deterministic masking map for sensitive columns.
 * Only masks columns whose headers match sensitive patterns (so normal columns
 * like Status, Region, or Category stay readable for the AI).
 */
export function buildMaskingResult(
  headers: string[],
  rows: Record<string, any>[]
): MaskingResult {
  const maskedColumns: string[] = [];
  const maskingMap: MaskingMap = {};
  const reverseMaskingMap: ReverseMap = {};

  // Shared counters per prefix so two company columns (e.g. Client & Vendor)
  // never collide on "CompA"
  const prefixCounters: Record<string, number> = {};
  const valueToLabelByPrefix: Record<string, Map<string, string>> = {};

  for (const header of headers) {
    if (!isSensitiveHeader(header)) continue;

    maskedColumns.push(header);
    const prefix = resolvePrefix(header);

    if (!valueToLabelByPrefix[prefix]) {
      valueToLabelByPrefix[prefix] = new Map<string, string>();
      prefixCounters[prefix] = 0;
    }

    const prefixMap = valueToLabelByPrefix[prefix];

    const uniqueValues = Array.from(
      new Set(rows.map((r) => String(r[header] ?? "").trim()).filter(Boolean))
    );

    for (const original of uniqueValues) {
      let label = prefixMap.get(original);
      if (!label) {
        const idx = prefixCounters[prefix]++;
        label = `${prefix}${toAlphaLabel(idx)}`;
        prefixMap.set(original, label);
        reverseMaskingMap[label] = original;
      }
      maskingMap[`${header}::${original}`] = label;
    }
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
 * Checks company/client keywords BEFORE generic "name" so "Company Name" -> "Comp".
 */
function resolvePrefix(header: string): string {
  const h = header.toLowerCase();
  if (/email/.test(h)) return "masked_email_";
  if (/phone|mobile|tel/.test(h)) return "phone_";
  if (/tax|id.?no|registr/.test(h)) return "TaxID_";
  if (
    /compan|corp|organiz|organis|entit|firm|vendor|supplier|merchant|partner|client|customer|account|บริษัท|ลูกค้า|ร้านค้า|องค์กร/.test(
      h
    )
  ) {
    return "Comp";
  }
  if (/person|first.?name|last.?name|full.?name|\bname\b|นาม|ชื่อ/.test(h)) {
    return "Person_";
  }
  return "Comp";
}

/**
 * Converts a 0-based index to an Excel-style alpha label:
 * 0 -> A, 1 -> B, ..., 25 -> Z, 26 -> AA, ...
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
 * Preserves negative sign for accounting parentheses like "(1,250.00)" -> -1250.
 */
export function sanitizeNumeric(raw: string): number {
  const trimmed = raw.trim();
  const isAccountingNegative = /^\(.*\)$/.test(trimmed);
  const cleaned = trimmed.replace(/[฿$€£¥,\s%()]/g, "");
  const num = parseFloat(cleaned);
  if (isNaN(num)) return NaN;
  return isAccountingNegative ? -Math.abs(num) : num;
}