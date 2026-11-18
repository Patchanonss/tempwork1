"use client";

import React, { useState, useRef, DragEvent, ChangeEvent } from "react";
import { UploadCloud, FileSpreadsheet, AlertCircle, Loader2 } from "lucide-react";
import { parseFile } from "@/lib/parser";
import { ParsedDataResult } from "@/types/dataset";
import { Button } from "@/components/ui/button";

interface FileDropzoneProps {
  onDataLoaded: (data: ParsedDataResult) => void;
  isLoading?: boolean;
}

export function FileDropzone({ onDataLoaded, isLoading = false }: FileDropzoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["xlsx", "xls", "csv"].includes(extension || "")) {
      setErrorMessage("กรุณาอัปโหลดไฟล์นามสกุล .xlsx, .xls หรือ .csv เท่านั้น");
      return;
    }

    try {
      setParsing(true);
      setErrorMessage(null);
      const result = await parseFile(file);
      onDataLoaded(result);
    } catch (err: any) {
      setErrorMessage(err.message || "เกิดข้อผิดพลาดในการอ่านไฟล์");
    } finally {
      setParsing(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await processFile(file);
    }
  };

  const handleFileInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      await processFile(file);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const isBusy = isLoading || parsing;

  return (
    <div className="w-full flex flex-col gap-3">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={isBusy ? undefined : triggerFileInput}
        className={`relative flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-xl transition-all duration-200 text-center cursor-pointer min-h-[240px] ${
          isDragOver
            ? "border-sky-500 bg-sky-50/70 scale-[0.99]"
            : "border-slate-300 hover:border-sky-400 bg-slate-50/50 hover:bg-sky-50/30"
        } ${isBusy ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFileInputChange}
          className="hidden"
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
              {isBusy ? "กำลังอ่านข้อมูล..." : "ลากไฟล์มาวางที่นี่"}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              รองรับไฟล์ <span className="font-medium text-slate-700">.xlsx, .xls, .csv</span> (สูงสุด 5,000–10,000 แถว)
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            className="mt-1 bg-white hover:bg-slate-100 border-slate-300 text-slate-700 text-xs"
          >
            เลือกไฟล์จากเครื่อง
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-50 text-red-700 border border-red-200 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
