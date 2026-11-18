"use client";

import React, { useState, ClipboardEvent } from "react";
import { ClipboardPaste, AlertCircle, Sparkles, Trash2, ArrowRight } from "lucide-react";
import { parsePastedText } from "@/lib/parser";
import { ParsedDataResult } from "@/types/dataset";
import { Button } from "@/components/ui/button";

interface PasteZoneProps {
  onDataLoaded: (data: ParsedDataResult) => void;
  isLoading?: boolean;
}

const SAMPLE_DATA = `Company\tRegion\tCategory\tMonthly_Revenue\tOperating_Cost\tMargin_Pct\tStatus
CompA\tBangkok\tSoftware\t1450000\t890000\t38.6%\tActive
CompB\tChiang Mai\tHardware\t920000\t650000\t29.3%\tActive
CompC\tPhuket\tConsulting\t2100000\t1150000\t45.2%\tPending
CompD\tRayong\tManufacturing\t3400000\t2800000\t17.6%\tActive
CompE\tKhon Kaen\tLogistics\t1150000\t920000\t20.0%\tReview
CompF\tBangkok\tFintech\t4800000\t2100000\t56.3%\tActive
CompG\tChonburi\tRetail\t780000\t640000\t17.9%\tInactive
CompH\tBangkok\tHealthcare\t2950000\t1800000\t39.0%\tActive
CompI\tSongkhla\tEnergy\t5200000\t4100000\t21.2%\tActive
CompJ\tBangkok\tE-commerce\t1880000\t1420000\t24.5%\tActive
CompK\tNonthaburi\tEducation\t620000\t410000\t33.9%\tActive
CompL\tPathum Thani\tAutomotive\t3100000\t2600000\t16.1%\tActive`;

export function PasteZone({ onDataLoaded, isLoading = false }: PasteZoneProps) {
  const [text, setText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleProcessText = (rawText: string) => {
    if (!rawText.trim()) {
      setErrorMessage("กรุณาวางข้อมูลก่อนกดประมวลผล");
      return;
    }

    try {
      setErrorMessage(null);
      const result = parsePastedText(rawText);
      onDataLoaded(result);
    } catch (err: any) {
      setErrorMessage(err.message || "ไม่สามารถอ่านรูปแบบข้อมูลที่วางได้");
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedData = e.clipboardData.getData("text");
    if (pastedData && pastedData.trim().length > 0) {
      // Auto parse on paste if looks like table
      setTimeout(() => {
        handleProcessText(pastedData);
      }, 50);
    }
  };

  const loadSample = () => {
    setText(SAMPLE_DATA);
    handleProcessText(SAMPLE_DATA);
  };

  const handleClear = () => {
    setText("");
    setErrorMessage(null);
  };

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
              onClick={loadSample}
              className="h-7 text-xs text-sky-700 hover:text-sky-800 hover:bg-sky-100/60 gap-1 px-2"
              title="ลองใส่ข้อมูลตัวอย่าง Mock Data"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-600" />
              ลองข้อมูลตัวอย่าง
            </Button>
            {text && (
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

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          placeholder="คลิกที่นี่แล้วกด Ctrl+V (หรือ ⌘+V บน Mac) เพื่อวางตารางข้อมูลได้ทันที..."
          rows={7}
          disabled={isLoading}
          className="w-full bg-transparent text-xs font-mono text-slate-800 placeholder:text-slate-400 placeholder:font-sans focus:outline-none resize-none leading-relaxed"
        />

        <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-200/60">
          <span className="text-[11px] text-slate-500">
            รองรับการคัดลอกจาก Google Sheets, Excel หรือตาราง HTML บนเว็บ
          </span>

          <Button
            type="button"
            size="sm"
            onClick={() => handleProcessText(text)}
            disabled={isLoading || !text.trim()}
            className="h-8 text-xs bg-sky-600 hover:bg-sky-700 text-white gap-1.5"
          >
            <span>นำเข้าข้อมูล</span>
            <ArrowRight className="w-3.5 h-3.5" />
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
