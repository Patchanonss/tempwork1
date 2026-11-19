"use client";

import React, { useState, useEffect } from "react";
import {
  FileSpreadsheet, FileText, RotateCcw,
  Sparkles, Shield, AlertTriangle, Layers, TrendingUp,
  CheckCircle2, ChevronDown, ChevronUp, Copy, Check, Eye, Lock,
  Table as TableIcon
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell
} from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell
} from "@/components/ui/table";
import type { WorkerResult } from "@/types/dataset";
import {
  getPrimaryNumericColumn,
  calculateReportKpis,
  getParetoTop10,
  exportExcelWorkbook,
} from "@/lib/export-excel";
import { exportPdfReport } from "@/lib/export-pdf";

interface ExportPreviewStudioProps {
  result: WorkerResult;
  onReset: () => void;
}

export function ExportPreviewStudio({ result, onReset }: ExportPreviewStudioProps) {
  const { summary, maskedColumns, reverseMaskingMap, evidenceJson, processingMs } = result;

  // Initial title derived from sourceName or default
  const defaultTitle = result.sourceName
    ? result.sourceName.replace(/\.[^/.]+$/, "") + " Executive Report"
    : "Executive Data Analysis Report";

  const [reportTitle, setReportTitle] = useState(defaultTitle);
  const [selectedCol, setSelectedCol] = useState(() => getPrimaryNumericColumn(result));
  const [showOriginalNames, setShowOriginalNames] = useState(false);
  const [activeStudioTab, setActiveStudioTab] = useState<"pdf" | "excel">("pdf");
  const [excelActiveSheet, setExcelActiveSheet] = useState<"summary" | "data">("summary");

  const [aiInsights, setAiInsights] = useState(
    "การวิเคราะห์พบว่ารายการ Top 10 ครองสัดส่วนมูลค่าหลักของชุดข้อมูลอย่างมีนัยสำคัญ (Pareto Distribution) ควบคู่กับรายการผิดปกติทางสถิติ (Outliers > 2 SD) ที่ตรวจพบซึ่งควรติดตามตรวจสอบรายกรณีเพื่อควบคุมความเสี่ยง (พร้อมเชื่อมต่อ Phase 5 Groq AI)"
  );
  const [isEditingInsights, setIsEditingInsights] = useState(false);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [evidenceExpanded, setEvidenceExpanded] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Client-side mount check for SVG / Recharts
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Compute stats and Pareto data dynamically for selected column
  const kpis = calculateReportKpis(result, selectedCol);
  const paretoData = getParetoTop10(result, selectedCol, showOriginalNames);

  // Evidence JSON formatting
  const evidenceStr = JSON.stringify(evidenceJson, null, 2);
  const evidenceSizeKb = (new TextEncoder().encode(evidenceStr).byteLength / 1024).toFixed(1);

  // Handle PDF Export
  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportPdfReport({
        result,
        reportTitle,
        primaryNumericColumn: selectedCol,
        aiInsights,
        showOriginalNames,
      });
    } catch (err) {
      console.error("PDF export error:", err);
      alert("เกิดข้อผิดพลาดในการสร้างไฟล์ PDF");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Handle Excel Export
  const handleDownloadExcel = async () => {
    try {
      setIsExportingExcel(true);
      await exportExcelWorkbook({
        result,
        reportTitle,
        primaryNumericColumn: selectedCol,
        aiInsights,
        showOriginalNames,
      });
    } catch (err) {
      console.error("Excel export error:", err);
      alert("เกิดข้อผิดพลาดในการสร้างไฟล์ Excel");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(evidenceStr);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  // Pareto chart data
  const chartData = paretoData.map((p) => ({
    name: p.label.length > 12 ? p.label.substring(0, 11) + "…" : p.label,
    fullName: p.label,
    value: p.value,
    share: (p.share * 100).toFixed(1),
  }));

  const allRows = result.rows || result.previewRows || [];
  const sampleCleanedRows = allRows.slice(0, 15);

  return (
    <div className="w-full flex flex-col gap-6">
      {/* ── TOP ACTION BAR ── */}
      <Card className="border-slate-200/80 shadow-md bg-white overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex-1 min-w-[280px]">
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              หัวข้อรายงาน (Report Title)
            </label>
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="w-full text-base font-bold text-slate-800 bg-white border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 shadow-sm"
              placeholder="ระบุชื่อรายงาน..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Primary Numeric Column Selector */}
            <div className="min-w-[190px]">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                คอลัมน์ตัวเลขหลัก
              </label>
              <select
                value={selectedCol}
                onChange={(e) => setSelectedCol(e.target.value)}
                className="w-full text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 cursor-pointer shadow-sm"
              >
                {summary.numericColumns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
                {summary.numericColumns.length === 0 && (
                  <option value={selectedCol}>{selectedCol}</option>
                )}
              </select>
            </div>

            {/* Unmask toggle */}
            {maskedColumns.length > 0 && (
              <div className="flex flex-col justify-end">
                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1 invisible">
                  ตัวเลือก
                </label>
                <button
                  type="button"
                  onClick={() => setShowOriginalNames((prev) => !prev)}
                  className={`h-9 px-3 text-xs font-medium rounded-lg border flex items-center gap-1.5 transition-colors cursor-pointer ${
                    showOriginalNames
                      ? "bg-amber-50 border-amber-300 text-amber-900"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                  title="คืนค่าชื่อจริงในขั้นตอน Export (เก็บในเครื่องเท่านั้น ไม่ส่งขึ้น Cloud)"
                >
                  {showOriginalNames ? (
                    <Eye className="w-3.5 h-3.5 text-amber-600" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-violet-600" />
                  )}
                  <span>{showOriginalNames ? "แสดงชื่อจริง (Unmasked)" : "Masked (ปลอดภัย)"}</span>
                </button>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-4 lg:pt-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPdf}
                disabled={isExportingPdf}
                className="h-9 px-3.5 text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800 border-rose-200 gap-1.5 shadow-sm"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600" />
                {isExportingPdf ? "กำลังสร้าง PDF…" : "Download PDF (.pdf)"}
              </Button>

              <Button
                size="sm"
                onClick={handleDownloadExcel}
                disabled={isExportingExcel}
                className="h-9 px-3.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {isExportingExcel ? "กำลังสร้าง Excel…" : "Download Excel (.xlsx)"}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={onReset}
                className="h-9 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 gap-1 px-2.5"
                title="เปลี่ยนหรืออัปโหลดไฟล์ใหม่"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                เปลี่ยนไฟล์
              </Button>
            </div>
          </div>
        </div>

        {/* Studio Preview Mode Selector Tabs */}
        <div className="px-5 py-2.5 bg-slate-100/70 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide mr-2">
              Preview Studio:
            </span>
            <button
              onClick={() => setActiveStudioTab("pdf")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                activeStudioTab === "pdf"
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200 font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              PDF Report Preview (A4)
            </button>
            <button
              onClick={() => setActiveStudioTab("excel")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                activeStudioTab === "excel"
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200 font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              Excel Workbook Preview (.xlsx)
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              {summary.totalRows.toLocaleString()} แถว ({processingMs}ms)
            </span>
            {maskedColumns.length > 0 && (
              <span className="flex items-center gap-1 text-violet-600 font-medium">
                <Shield className="w-3.5 h-3.5" />
                {maskedColumns.length} คอลัมน์ Masked
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* ── TAB 1: PDF REPORT PREVIEW (A4) ── */}
      {activeStudioTab === "pdf" && (
        <div className="w-full flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-2 px-1 max-w-[794px]">
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              จำลองหน้าเอกสารขนาด A4 (210 × 297 มม.)
            </span>
            <span className="text-xs font-medium text-slate-500">
              หน้า 1 จาก 1 (Executive Summary)
            </span>
          </div>

          {/* Realistic A4 Paper Canvas */}
          <div className="w-full max-w-[794px] bg-white border border-slate-300 shadow-2xl rounded-sm p-8 sm:p-10 text-slate-800 transition-all min-h-[920px] flex flex-col justify-between">
            <div className="space-y-6">
              {/* PDF Header Banner */}
              <div className="bg-slate-900 text-white p-5 rounded-lg shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {reportTitle}
                    </h2>
                    <p className="text-xs text-slate-300 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>วันที่: {new Date().toLocaleDateString("th-TH")}</span>
                      <span>•</span>
                      <span>แหล่งข้อมูล: {result.sourceName}</span>
                      <span>•</span>
                      <span>คอลัมน์: {selectedCol}</span>
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[10px] bg-slate-800 text-emerald-400 border-slate-700 py-1 shrink-0">
                    EXECUTIVE SUMMARY
                  </Badge>
                </div>
              </div>

              {/* 4 KPI Summary Boxes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-center">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase truncate">
                    ยอดรวม ({selectedCol})
                  </p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5 truncate">
                    {kpis.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <span className="text-[10px] text-sky-600 font-medium">Grand Total</span>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-center">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase truncate">
                    ค่าเฉลี่ย ({selectedCol})
                  </p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5 truncate">
                    {kpis.average.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <span className="text-[10px] text-indigo-600 font-medium">Average / Row</span>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-center">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase truncate">
                    จำนวนแถวทั้งหมด
                  </p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5 truncate">
                    {kpis.rowCount.toLocaleString()}
                  </p>
                  <span className="text-[10px] text-emerald-600 font-medium">100% Parsed</span>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-center">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase truncate">
                    ค่าผิดปกติ (Outliers)
                  </p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5 truncate">
                    {kpis.outlierCount} แถว
                  </p>
                  <span className="text-[10px] text-orange-600 font-medium">&gt; 2 Std Dev</span>
                </div>
              </div>

              {/* AI Executive Insights Box */}
              <div className="bg-sky-50/70 border border-sky-200 rounded-lg p-4 relative">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                    <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                    <span>ข้อคิดเห็นและสรุปเชิงบริหาร (AI Executive Insights)</span>
                  </div>
                  <button
                    onClick={() => setIsEditingInsights((v) => !v)}
                    className="text-[11px] text-sky-700 hover:text-sky-900 font-medium underline cursor-pointer"
                  >
                    {isEditingInsights ? "บันทึก" : "แก้ไขข้อความ"}
                  </button>
                </div>

                {isEditingInsights ? (
                  <textarea
                    value={aiInsights}
                    onChange={(e) => setAiInsights(e.target.value)}
                    rows={3}
                    className="w-full text-xs text-slate-800 bg-white border border-sky-300 rounded p-2 focus:outline-none focus:ring-1 focus:ring-sky-500 font-sans leading-relaxed"
                  />
                ) : (
                  <p className="text-xs text-slate-700 leading-relaxed font-sans">
                    {aiInsights}
                  </p>
                )}
              </div>

              {/* Recharts BarChart: Top 10 Pareto */}
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-sky-600" />
                    กราฟแสดงสัดส่วน 10 อันดับแรก (Pareto Top 10 Distribution: {selectedCol})
                  </h3>
                  <span className="text-[11px] text-slate-500">เรียงตามมูลค่าสูงสุด</span>
                </div>

                {isMounted ? (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 10, fill: "#64748B" }}
                          angle={-20}
                          textAnchor="end"
                          interval={0}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: "#64748B" }}
                          tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                        />
                        <Tooltip
                          formatter={(value: any) => [
                            Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                            selectedCol,
                          ]}
                          labelFormatter={(label, payload) => {
                            const item = payload?.[0]?.payload;
                            return item ? `${item.fullName} (${item.share}%)` : label;
                          }}
                        />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                          {chartData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={index === 0 ? "#0284C7" : index < 3 ? "#0EA5E9" : "#38BDF8"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                    กำลังเตรียมกราฟิก...
                  </div>
                )}
              </div>

              {/* Top 10 Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100/90 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800">
                    ตารางรายละเอียด 10 อันดับแรก
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    สัดส่วนเทียบยอดรวม {kpis.total > 0 ? "100%" : ""}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-900 hover:bg-slate-900 border-none">
                        <TableHead className="text-white text-[11px] w-12 text-center">#</TableHead>
                        <TableHead className="text-white text-[11px]">รายการ / หน่วยงาน</TableHead>
                        <TableHead className="text-white text-[11px] text-right">มูลค่า ({selectedCol})</TableHead>
                        <TableHead className="text-white text-[11px] text-right">สัดส่วน (%)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paretoData.map((p, idx) => (
                        <TableRow key={idx} className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}>
                          <TableCell className="text-center text-xs font-medium text-slate-500 py-1.5">{p.rank}</TableCell>
                          <TableCell className="text-xs font-medium text-slate-800 py-1.5">{p.label}</TableCell>
                          <TableCell className="text-xs font-mono text-right text-slate-900 py-1.5">
                            {p.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-xs font-mono text-right text-sky-700 font-semibold py-1.5">
                            {(p.share * 100).toFixed(2)}%
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Outliers Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100/90 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                    รายการค่าผิดปกติทางสถิติ (Statistical Outliers &gt; 2 SD)
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    พบ {result.evidenceJson.outliers.length} รายการ
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-900 hover:bg-slate-900 border-none">
                        <TableHead className="text-white text-[11px] w-20 text-center">แถวที่</TableHead>
                        <TableHead className="text-white text-[11px]">คอลัมน์</TableHead>
                        <TableHead className="text-white text-[11px] text-center">Z-Score</TableHead>
                        <TableHead className="text-white text-[11px] text-center">ทิศทาง</TableHead>
                        <TableHead className="text-white text-[11px]">ข้อมูลประกอบ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.evidenceJson.outliers.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-xs text-slate-500 py-3 italic">
                            ไม่พบคอลัมน์หรือรายการที่เบี่ยงเบนเกิน 2 ส่วนเบี่ยงเบนมาตรฐาน
                          </TableCell>
                        </TableRow>
                      ) : (
                        result.evidenceJson.outliers.slice(0, 5).map((o, idx) => {
                          let context = "";
                          const firstCol = Object.entries(o.row).find(([k]) => k !== o.triggerColumn);
                          if (firstCol) {
                            context = `${firstCol[0]}: ${firstCol[1]}`;
                          }
                          if (showOriginalNames) {
                            for (const [masked, original] of Object.entries(reverseMaskingMap)) {
                              if (context.includes(masked)) {
                                context = context.replace(masked, original);
                              }
                            }
                          }
                          return (
                            <TableRow key={idx} className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}>
                              <TableCell className="text-center text-xs font-mono text-slate-500 py-1.5">#{o.rowIndex + 1}</TableCell>
                              <TableCell className="text-xs font-medium text-slate-800 py-1.5">{o.triggerColumn}</TableCell>
                              <TableCell className="text-center text-xs font-mono text-slate-700 py-1.5">{o.zScore.toFixed(2)}</TableCell>
                              <TableCell className="text-center text-xs py-1.5">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  o.direction === "high" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"
                                }`}>
                                  {o.direction.toUpperCase()}
                                </span>
                              </TableCell>
                              <TableCell className="text-xs text-slate-600 truncate max-w-[200px] py-1.5">{context || "-"}</TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>

            {/* PDF Footer */}
            <div className="pt-6 mt-6 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400">
              <span>สร้างโดย Local-First Parser & Export Studio • ประมวลผลบนเครื่องของคุณ 100% 🔒</span>
              <span>หน้า 1 จาก 1</span>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: EXCEL WORKBOOK PREVIEW (.xlsx) ── */}
      {activeStudioTab === "excel" && (
        <Card className="border-slate-300 shadow-xl bg-white overflow-hidden">
          {/* Excel Top Formula / Worksheet Bar */}
          <div className="bg-slate-100 border-b border-slate-300 px-4 py-2 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                แผ่นงาน (Worksheets):
              </span>
              <div className="flex items-center bg-slate-200/80 p-0.5 rounded-lg border border-slate-300">
                <button
                  type="button"
                  onClick={() => setExcelActiveSheet("summary")}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    excelActiveSheet === "summary"
                      ? "bg-white text-emerald-800 shadow-sm font-semibold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  📄 Executive_Summary
                </button>
                <button
                  type="button"
                  onClick={() => setExcelActiveSheet("data")}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    excelActiveSheet === "data"
                      ? "bg-white text-emerald-800 shadow-sm font-semibold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  📊 Cleaned_Data ({allRows.length.toLocaleString()} rows)
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded border border-emerald-200 font-mono">
                Auto-filter & Frozen Headers
              </span>
            </div>
          </div>

          {/* Worksheet Content */}
          <div className="p-4 sm:p-6 overflow-x-auto">
            {excelActiveSheet === "summary" ? (
              <div className="space-y-6 max-w-4xl">
                {/* Excel Title Block */}
                <div className="border-l-4 border-slate-800 pl-4 py-1">
                  <h3 className="text-xl font-bold text-slate-900">{reportTitle}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    วันที่สร้าง: {new Date().toLocaleDateString("th-TH")} | แหล่งที่มา: {result.sourceName} | วิเคราะห์คอลัมน์: {selectedCol}
                  </p>
                </div>

                {/* KPI Summary Block (Styled like Excel Sheet 1) */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                    ตัวชี้วัดสำคัญ (Key Performance Indicators)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-300 rounded-lg overflow-hidden">
                    <div className="border-r border-slate-300 last:border-r-0">
                      <div className="bg-slate-900 text-white text-[11px] font-bold py-1.5 px-3 text-center">
                        ยอดรวม ({selectedCol})
                      </div>
                      <div className="bg-slate-100 py-3 px-3 text-center text-base font-bold font-mono text-slate-900">
                        {kpis.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="border-r border-slate-300 last:border-r-0">
                      <div className="bg-slate-900 text-white text-[11px] font-bold py-1.5 px-3 text-center">
                        ค่าเฉลี่ย ({selectedCol})
                      </div>
                      <div className="bg-slate-100 py-3 px-3 text-center text-base font-bold font-mono text-slate-900">
                        {kpis.average.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="border-r border-slate-300 last:border-r-0">
                      <div className="bg-slate-900 text-white text-[11px] font-bold py-1.5 px-3 text-center">
                        จำนวนแถวทั้งหมด
                      </div>
                      <div className="bg-slate-100 py-3 px-3 text-center text-base font-bold font-mono text-slate-900">
                        {kpis.rowCount.toLocaleString()}
                      </div>
                    </div>

                    <div>
                      <div className="bg-slate-900 text-white text-[11px] font-bold py-1.5 px-3 text-center">
                        ค่าผิดปกติ (&gt; 2 SD)
                      </div>
                      <div className="bg-slate-100 py-3 px-3 text-center text-base font-bold font-mono text-orange-600">
                        {kpis.outlierCount}
                      </div>
                    </div>
                  </div>
                </div>

                {/* AI Executive Insights Block */}
                <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5">
                  <p className="text-[11px] font-bold text-sky-900 mb-1">
                    ข้อคิดเห็นและสรุปเชิงบริหาร (AI Executive Insights)
                  </p>
                  <p className="text-xs text-sky-800 leading-relaxed font-sans">
                    {aiInsights}
                  </p>
                </div>

                {/* Pareto Top 10 Table in Excel Style */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                    ตารางสัดส่วนยอดสูงสุด 10 อันดับแรก (Pareto Top 10: {selectedCol})
                  </h4>
                  <div className="border border-slate-300 rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-900 hover:bg-slate-900">
                          <TableHead className="text-white text-xs w-16 text-center border-r border-slate-700">อันดับ</TableHead>
                          <TableHead className="text-white text-xs border-r border-slate-700">รายการ / หน่วยงาน</TableHead>
                          <TableHead className="text-white text-xs text-right border-r border-slate-700">มูลค่า ({selectedCol})</TableHead>
                          <TableHead className="text-white text-xs text-right border-r border-slate-700">สัดส่วน (%)</TableHead>
                          <TableHead className="text-white text-xs text-right">สะสม (%)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paretoData.map((p, idx) => {
                          const cumShare = paretoData.slice(0, idx + 1).reduce((s, it) => s + it.share, 0);
                          return (
                            <TableRow key={idx} className={idx % 2 === 1 ? "bg-slate-50 border-slate-200" : "bg-white border-slate-200"}>
                              <TableCell className="text-center text-xs font-mono border-r border-slate-200 py-2">{p.rank}</TableCell>
                              <TableCell className="text-xs font-medium text-slate-800 border-r border-slate-200 py-2">{p.label}</TableCell>
                              <TableCell className="text-right text-xs font-mono text-slate-900 border-r border-slate-200 py-2">
                                {p.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell className="text-right text-xs font-mono text-sky-700 border-r border-slate-200 py-2">
                                {(p.share * 100).toFixed(2)}%
                              </TableCell>
                              <TableCell className="text-right text-xs font-mono text-slate-600 py-2">
                                {(cumShare * 100).toFixed(2)}%
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Outliers Table in Excel Style */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                    รายการค่าผิดปกติทางสถิติ (Statistical Outliers)
                  </h4>
                  <div className="border border-slate-300 rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-900 hover:bg-slate-900">
                          <TableHead className="text-white text-xs w-20 text-center border-r border-slate-700">ลำดับแถว</TableHead>
                          <TableHead className="text-white text-xs border-r border-slate-700">คอลัมน์ที่ผิดปกติ</TableHead>
                          <TableHead className="text-white text-xs text-center border-r border-slate-700">Z-Score</TableHead>
                          <TableHead className="text-white text-xs text-center border-r border-slate-700">ทิศทาง</TableHead>
                          <TableHead className="text-white text-xs">ข้อมูลประกอบ</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.evidenceJson.outliers.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center text-xs text-slate-500 py-3 italic">
                              ไม่พบรายการผิดปกติเกิน 2 ส่วนเบี่ยงเบนมาตรฐาน
                            </TableCell>
                          </TableRow>
                        ) : (
                          result.evidenceJson.outliers.slice(0, 10).map((o, idx) => {
                            let context = "";
                            const firstCol = Object.entries(o.row).find(([k]) => k !== o.triggerColumn);
                            if (firstCol) {
                              context = `${firstCol[0]}: ${firstCol[1]}`;
                            }
                            if (showOriginalNames) {
                              for (const [masked, original] of Object.entries(reverseMaskingMap)) {
                                if (context.includes(masked)) {
                                  context = context.replace(masked, original);
                                }
                              }
                            }
                            return (
                              <TableRow key={idx} className={idx % 2 === 1 ? "bg-slate-50 border-slate-200" : "bg-white border-slate-200"}>
                                <TableCell className="text-center text-xs font-mono border-r border-slate-200 py-2">#{o.rowIndex + 1}</TableCell>
                                <TableCell className="text-xs font-medium text-slate-800 border-r border-slate-200 py-2">{o.triggerColumn}</TableCell>
                                <TableCell className="text-center text-xs font-mono text-slate-700 border-r border-slate-200 py-2">{o.zScore.toFixed(2)}</TableCell>
                                <TableCell className="text-center text-xs border-r border-slate-200 py-2">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    o.direction === "high" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"
                                  }`}>
                                    {o.direction.toUpperCase()}
                                  </span>
                                </TableCell>
                                <TableCell className="text-xs text-slate-600 truncate max-w-[240px] py-2">{context || "-"}</TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            ) : (
              /* Cleaned_Data Preview */
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-emerald-50/70 border border-emerald-200 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <TableIcon className="w-4 h-4 text-emerald-700" />
                    <span className="text-xs font-semibold text-emerald-900">
                      แสดงตัวอย่าง 15 แถวแรก (ที่จะถูก Export ทั้งหมดลงใน Sheet 2)
                    </span>
                  </div>
                  <Badge variant="outline" className="text-xs bg-white text-emerald-800 border-emerald-300">
                    ทั้งหมด {allRows.length.toLocaleString()} แถว
                  </Badge>
                </div>

                <div className="border border-slate-300 rounded-lg overflow-x-auto max-h-[500px]">
                  <Table>
                    <TableHeader className="sticky top-0 z-10">
                      <TableRow className="bg-slate-900 hover:bg-slate-900">
                        <TableHead className="w-12 text-center text-white text-xs border-r border-slate-700">#</TableHead>
                        {result.headers.map((h, ci) => (
                          <TableHead key={ci} className="text-white text-xs border-r border-slate-700 last:border-r-0 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {maskedColumns.includes(h) && <Shield className="w-3 h-3 text-violet-400" />}
                              <span>{h}</span>
                              <span className="text-[10px] text-slate-400">▼</span>
                            </div>
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sampleCleanedRows.map((r, ri) => (
                        <TableRow key={ri} className={ri % 2 === 1 ? "bg-slate-50 hover:bg-slate-100/60" : "bg-white hover:bg-slate-100/60"}>
                          <TableCell className="text-center text-xs text-slate-400 font-mono border-r border-slate-200">{ri + 1}</TableCell>
                          {result.headers.map((h, ci) => {
                            let cellVal = r[h] ?? "";
                            if (showOriginalNames && maskedColumns.includes(h) && reverseMaskingMap[cellVal]) {
                              cellVal = reverseMaskingMap[cellVal];
                            }
                            return (
                              <TableCell key={ci} className="text-xs font-mono text-slate-700 border-r border-slate-200 last:border-r-0 whitespace-nowrap">
                                {cellVal}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>

          {/* Excel Lower Tab Bar Mimic */}
          <div className="bg-slate-200 border-t border-slate-300 px-4 py-1.5 flex items-center justify-between text-xs text-slate-600">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setExcelActiveSheet("summary")}
                className={`px-3 py-1 rounded-t border-t border-x cursor-pointer ${
                  excelActiveSheet === "summary"
                    ? "bg-white text-slate-900 border-slate-300 font-bold"
                    : "bg-slate-300/60 hover:bg-slate-100 text-slate-600 border-transparent"
                }`}
              >
                Executive_Summary
              </button>
              <button
                onClick={() => setExcelActiveSheet("data")}
                className={`px-3 py-1 rounded-t border-t border-x cursor-pointer ${
                  excelActiveSheet === "data"
                    ? "bg-white text-slate-900 border-slate-300 font-bold"
                    : "bg-slate-300/60 hover:bg-slate-100 text-slate-600 border-transparent"
                }`}
              >
                Cleaned_Data
              </button>
            </div>
            <div className="text-[11px] text-slate-500 hidden sm:block">
              รูปแบบตาราง: สไตล์ Slate เข้ม (#1E293B) + Zebra Striping + Frozen Headers
            </div>
          </div>
        </Card>
      )}

      {/* ── COLLAPSIBLE EVIDENCE JSON FOR INSPECTION & DEBUGGING ── */}
      <div className="border border-slate-200 rounded-xl bg-white shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setEvidenceExpanded((v) => !v)}
          className="w-full px-5 py-3.5 bg-slate-50/70 hover:bg-slate-100/70 flex items-center justify-between text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-600" />
            <span className="text-xs font-semibold text-slate-700">
              ตรวจสอบข้อมูลสรุปสำหรับ AI (Evidence JSON • {evidenceSizeKb} KB)
            </span>
            <Badge variant="outline" className="text-[10px] text-emerald-700 bg-emerald-50 border-emerald-200">
              4 Pruning Rules
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{evidenceExpanded ? "ซ่อนรายละเอียด" : "ขยายดู"}</span>
            {evidenceExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {evidenceExpanded && (
          <div className="p-4 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">
                ข้อมูลชุดนี้ถูกย่อด้วย Rule 1-4 เพื่อส่งให้ Groq AI ใน Phase 5 โดยไม่มีการส่งแถวเต็ม 5,000 แถว
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyJson}
                className="h-7 text-xs gap-1"
              >
                {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedJson ? "คัดลอกแล้ว" : "Copy JSON"}
              </Button>
            </div>

            <pre className="text-[11px] font-mono text-emerald-400 bg-slate-950 p-4 rounded-lg overflow-x-auto max-h-[350px] overflow-y-auto leading-relaxed">
              {evidenceStr}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

// Re-export as DataPreview for full backward compatibility
export { ExportPreviewStudio as DataPreview };
