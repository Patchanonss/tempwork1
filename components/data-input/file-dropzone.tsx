"use client";

import React, { useState, useRef, DragEvent, ChangeEvent } from "react";
import { UploadCloud, FileSpreadsheet, AlertCircle, Loader2 } from "lucide-react";
import { processArcherWithWorker } from "@/lib/worker-client";
import type { ArcherWorkbook } from "@/lib/archer-workbook";
import { Button } from "@/components/ui/button";

interface FileDropzoneProps {
  onWorkerResult: (result: ArcherWorkbook, fileName: string) => void;
  onImportStart?: () => void;
}

export function FileDropzone(props: FileDropzoneProps) {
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
      props.onImportStart?.();
      setIsBusy(true);
      setErrorMessage(null);
      setProgress({ stage: "Reading workbook…", pct: 0 });

      const updateProgress = (stage: string, pct: number) => setProgress({ stage, pct });
      const workbook = await processArcherWithWorker(file, updateProgress);
      props.onWorkerResult(workbook, file.name);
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

  const triggerFileInput = () => fileInputRef.current?.click();

  return (
    <div className="w-full flex flex-col gap-3">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl transition-all duration-200 text-center min-h-[180px] ${
          isDragOver
            ? "border-sky-500 bg-sky-50/70 scale-[0.99]"
            : "border-slate-300 hover:border-sky-400 bg-slate-50/50 hover:bg-sky-50/30"
        } ${isBusy ? "opacity-70 cursor-not-allowed" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          aria-label="Archer workbook"
          onChange={handleFileInputChange}
          style={{ display: "none" }}
          disabled={isBusy}
        />

        <div className="flex flex-col items-center gap-3 max-w-sm">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm transition-transform duration-200 ${
              isDragOver ? "bg-sky-500 text-white scale-110" : "bg-white text-sky-600 border border-slate-200"
            }`}
          >
            {isBusy ? (
              <Loader2 className="w-7 h-7 animate-spin text-sky-600" />
            ) : isDragOver ? (
              <FileSpreadsheet className="w-7 h-7" />
            ) : (
              <UploadCloud className="w-7 h-7" />
            )}
          </div>

          <div>
            <h3 className="font-semibold text-slate-800 text-base">
              {isBusy ? progress?.stage : "Drop an Archer workbook here"}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Supported format <span className="font-medium text-slate-700">.xlsx</span>
            </p>
          </div>

          {/* Progress bar */}
          {isBusy && progress && (
            <div className="w-full mt-1">
              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-sky-500 h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1 text-center">{progress.pct}%</p>
            </div>
          )}

          {!isBusy && (
            <Button
              type="button"
              onClick={triggerFileInput}
              variant="outline"
              size="sm"
              className="mt-1 bg-white hover:bg-slate-100 border-slate-300 text-slate-700 text-xs"
            >
              Choose workbook
            </Button>
          )}
        </div>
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
