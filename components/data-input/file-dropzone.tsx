"use client";

import { useState, useRef, type DragEvent, type ChangeEvent } from "react";
import { UploadCloud, AlertCircle, Loader2 } from "lucide-react";
import { processArcherWithWorker } from "@/lib/worker-client";
import type { ArcherWorkbook } from "@/lib/archer-workbook";
import { Button } from "@/components/ui/button";

interface FileDropzoneProps {
  onWorkerResult: (result: ArcherWorkbook, fileName: string) => void;
  compact?: boolean;
}

export function FileDropzone({ onWorkerResult, compact = false }: FileDropzoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [progress, setProgress] = useState<{ stage: string; pct: number } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importing = useRef(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const processFile = async (file: File) => {
    if (importing.current) return;
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (extension !== "xlsx") {
      setErrorMessage("Choose an .xlsx workbook.");
      return;
    }

    try {
      importing.current = true;
      setIsBusy(true);
      setErrorMessage(null);
      setProgress({ stage: "Reading workbook…", pct: 0 });

      const updateProgress = (stage: string, pct: number) => setProgress({ stage, pct });
      const workbook = await processArcherWithWorker(file, updateProgress);
      onWorkerResult(workbook, file.name);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not read the workbook.");
    } finally {
      importing.current = false;
      setIsBusy(false);
      setProgress(null);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFile(e.target.files[0]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className={compact ? "min-w-0 space-y-2" : "w-full space-y-2"}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        aria-label="Archer workbook"
        onChange={handleFileInputChange}
        hidden
        disabled={isBusy}
      />
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-busy={isBusy}
        className={`${compact ? "flex flex-wrap items-center gap-2 rounded-lg" : "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 sm:px-5"} ${
          isDragOver ? "border-sky-500 bg-sky-50" : "border-slate-300"
        }`}
      >
        {isBusy && progress ? (
          <p role="status" className="flex items-center gap-2 text-sm text-slate-700">
            <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin text-sky-700" />
            {progress.stage} {progress.pct}%
          </p>
        ) : (
          <>
            {!compact && <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <UploadCloud aria-hidden="true" className="size-5 shrink-0 text-sky-700" />
              Drop an Archer workbook (.xlsx) here
            </p>}
            <Button type="button" onClick={() => fileInputRef.current?.click()} variant="outline">
              {compact ? "Change workbook" : "Choose workbook"}
            </Button>
          </>
        )}
      </div>

      {errorMessage && (
        <div role="alert" className="flex items-center gap-2 p-3 text-sm rounded-lg bg-red-50 text-red-700 border border-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
