export interface ParsedDataResult {
  headers: string[];
  rows: Record<string, any>[];
  totalRows: number;
  totalColumns: number;
  previewRows: Record<string, any>[];
  sourceType: "file" | "paste";
  sourceName: string;
  fileSize?: number;
  loadedAt: Date;
}
