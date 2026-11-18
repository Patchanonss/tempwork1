"use client";

import React, { useState, ClipboardEvent } from "react";
import { ClipboardPaste, AlertCircle, Sparkles, Trash2, ArrowRight, Loader2 } from "lucide-react";
import { processTextWithWorker } from "@/lib/worker-client";
import { generateMockDataTSV } from "@/lib/mock-data";
import type { WorkerResult } from "@/types/dataset";
import { Button } from "@/components/ui/button";

interface PasteZoneProps {
  onWorkerResult: (result: WorkerResult) => void;
  isLoading?: boolean;
}

export function PasteZone({ onWorkerResult, isLoading = false }: PasteZoneProps) {
  const [text, setText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [progress, setProgress] = useState<{ stage: string; pct: number } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleProcessText = async (rawText: string) => {
    if (!rawText.trim()) {
      setErrorMessage("กรุณาวางข้อมูลก่อนกดประมวลผล");
      return;
    }
    try {
      setParsing(true);
      setErrorMessage(null);
      setProgress({ stage: "เริ่มต้น…", pct: 0 });

      const result = await processTextWithWorker(rawText, (stage, pct) => {
        setProgress({ stage, pct });
      });

      onWorkerResult(result);
    } catch (err: any) {
      setErrorMessage(err.message || "ไม่สามารถอ่านรูปแบบข้อมูลที่วางได้");
    } finally {
      setParsing(false);
      setProgress(null);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedData = e.clipboardData.getData("text");
    if (pastedData && pastedData.trim().length > 0) {
      setTimeout(() => handleProcessText(pastedData), 50);
    }
  };

  const loadMockData = async () => {
    const tsv = generateMockDataTSV(5000);
    setText(tsv.split("\n").slice(0, 3).join("\n") + "\n… (5,000 rows generated)");
    await handleProcessText(tsv);
  };

  const handleClear = () => {
    setText("");
    setErrorMessage(null);
  };

  const isBusy = isLoading || parsing;

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="relative border rounded-xl bg-slate-50/50 p-4 border-slate-300 focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/20 transition-all">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <ClipboardPaste className="w-4 h-4 text-sky-600" />
            <span>ช่องวางข้อมูลตาราง (Ctrl+V จาก Excel หรือเว็บต้นทาง)</span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={loadMockData}
              disabled={isBusy}
              className="h-7 text-xs text-sky-700 hover:text-sky-800 hover:bg-sky-100/60 gap-1 px-2"
              title="สร้างข้อมูล Mock 5,000 แถว แล้วรันผ่าน Worker ทันที"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-600" />
              ทดสอบ 5,000 แถว
            </Button>
            {text && !isBusy && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-7 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 gap-1 px-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                ล้าง
              </Button>
            )}
          </div>
        </div>

        {isBusy ? (
          <div className="flex flex-col items-center justify-center gap-3 py-8">
            <Loader2 className="w-8 h-8 animate-spin text-sky-600" />
            <p className="text-sm font-medium text-slate-700">{progress?.stage ?? "กำลังประมวลผล…"}</p>
            <div className="w-full max-w-xs">
              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-sky-500 h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${progress?.pct ?? 0}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1 text-center">{progress?.pct ?? 0}% (Web Worker — UI ไม่กระตุก)</p>
            </div>
          </div>
        ) : (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={handlePaste}
            placeholder="คลิกที่นี่แล้วกด Ctrl+V (หรือ ⌘+V บน Mac) เพื่อวางตารางข้อมูลได้ทันที..."
            rows={7}
            className="w-full bg-transparent text-xs font-mono text-slate-800 placeholder:text-slate-400 placeholder:font-sans focus:outline-none resize-none leading-relaxed"
          />
        )}

        <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-200/60">
          <span className="text-[11px] text-slate-500">
            ประมวลผลผ่าน Web Worker — ข้อมูลไม่ออกจากเครื่องคุณ 🔒
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => handleProcessText(text)}
            disabled={isBusy || !text.trim()}
            className="h-8 text-xs bg-sky-600 hover:bg-sky-700 text-white gap-1.5"
          >
            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
            <span>นำเข้าข้อมูล</span>
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 text-xs rounded-lg bg-red-50 text-red-700 border border-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
