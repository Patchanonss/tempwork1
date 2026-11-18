import * as XLSX from "xlsx";
import Papa from "papaparse";
import { ParsedDataResult } from "@/types/dataset";

/**
 * Parses raw text copied from clipboard or textarea (supports TSV, CSV, PSV).
 */
export function parsePastedText(text: string): ParsedDataResult {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("No data provided. Please paste tabular data or text.");
  }

  const result = Papa.parse<Record<string, any>>(trimmed, {
    header: true,
    skipEmptyLines: "greedy",
    dynamicTyping: false,
  });

  if (result.errors && result.errors.length > 0 && result.data.length === 0) {
    throw new Error(result.errors[0]?.message || "Failed to parse pasted data.");
  }

  const rawHeaders = result.meta.fields || [];
  const headers = rawHeaders.map((h, i) => (h && h.trim().length > 0 ? h.trim() : `Col_${i + 1}`));

  const rows = (result.data as Record<string, any>[]).filter((row) =>
    Object.values(row).some(
      (val) => val !== null && val !== undefined && String(val).trim() !== ""
    )
  );

  if (headers.length === 0 || rows.length === 0) {
    throw new Error("Could not detect tabular columns or rows. Please check the pasted format.");
  }

  return {
    headers,
    rows,
    totalRows: rows.length,
    totalColumns: headers.length,
    previewRows: rows.slice(0, 10),
    sourceType: "paste",
    sourceName: "Clipboard / Direct Paste",
    loadedAt: new Date(),
  };
}

/**
 * Parses an uploaded .xlsx, .xls, or .csv File object.
 */
export async function parseFile(file: File): Promise<ParsedDataResult> {
  const fileName = file.name;
  const extension = fileName.split(".").pop()?.toLowerCase();

  if (extension === "csv") {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: "greedy",
        dynamicTyping: false,
        complete: (results) => {
          const rawHeaders = results.meta.fields || [];
          const headers = rawHeaders.map((h, i) =>
            h && h.trim().length > 0 ? h.trim() : `Col_${i + 1}`
          );

          const rows = (results.data as Record<string, any>[]).filter((row) =>
            Object.values(row).some(
              (val) => val !== null && val !== undefined && String(val).trim() !== ""
            )
          );

          if (headers.length === 0 || rows.length === 0) {
            reject(new Error("The CSV file appears to be empty or missing valid rows."));
            return;
          }

          resolve({
            headers,
            rows,
            totalRows: rows.length,
            totalColumns: headers.length,
            previewRows: rows.slice(0, 10),
            sourceType: "file",
            sourceName: fileName,
            fileSize: file.size,
            loadedAt: new Date(),
          });
        },
        error: (error) => {
          reject(new Error(`CSV Parsing error: ${error.message}`));
        },
      });
    });
  } else if (extension === "xlsx" || extension === "xls") {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];

    if (!firstSheetName) {
      throw new Error("The Excel workbook contains no sheets.");
    }

    const worksheet = workbook.Sheets[firstSheetName];
    const rawData = XLSX.utils.sheet_to_json<any[]>(worksheet, {
      header: 1,
      defval: "",
      blankrows: false,
    });

    if (!rawData || rawData.length === 0) {
      throw new Error("The Excel worksheet contains no data.");
    }

    const rawHeaderRow = (rawData[0] as any[]) || [];
    const headers = rawHeaderRow.map((h, i) =>
      h !== undefined && h !== null && String(h).trim().length > 0
        ? String(h).trim()
        : `Col_${i + 1}`
    );

    const rows: Record<string, any>[] = [];
    for (let i = 1; i < rawData.length; i++) {
      const rowArr = rawData[i] as any[];
      if (!rowArr || rowArr.length === 0) continue;

      const hasContent = rowArr.some(
        (val) => val !== null && val !== undefined && String(val).trim() !== ""
      );
      if (!hasContent) continue;

      const rowObj: Record<string, any> = {};
      headers.forEach((header, colIndex) => {
        const val = rowArr[colIndex];
        rowObj[header] = val !== undefined && val !== null ? String(val) : "";
      });
      rows.push(rowObj);
    }

    if (rows.length === 0) {
      throw new Error("No data rows found below the header in this Excel sheet.");
    }

    return {
      headers,
      rows,
      totalRows: rows.length,
      totalColumns: headers.length,
      previewRows: rows.slice(0, 10),
      sourceType: "file",
      sourceName: fileName,
      fileSize: file.size,
      loadedAt: new Date(),
    };
  } else {
    throw new Error(`Unsupported file type: .${extension}. Please provide .xlsx or .csv.`);
  }
}
