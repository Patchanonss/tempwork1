"use client";

import React, { useState } from "react";
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { WorkerResult } from "@/types/dataset";
import {
  FileSpreadsheet, Layers, Hash, RotateCcw, Eye, Calendar,
  CheckCircle2, TableProperties, Shield, Zap, Code, TrendingUp,
  AlertTriangle, ChevronDown, ChevronUp,
} from "lucide-react";

interface DataPreviewProps {
  result: WorkerResult;
  onReset: () => void;
}

export function DataPreview({ result, onReset }: DataPreviewProps) {
  const { headers, previewRows, summary, maskedColumns, evidenceJson, processingMs, maskingMap } = result;
  const [evidenceExpanded, setEvidenceExpanded] = useState(false);
  const evidenceStr = JSON.stringify(evidenceJson, null, 2);
  const evidenceSizeKb = (new TextEncoder().encode(evidenceStr).byteLength / 1024).toFixed(1);

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon={<Layers className="w-6 h-6" />}
          label="จำนวนแถวทั้งหมด"
          value={summary.totalRows.toLocaleString()}
          sub={<span className="text-emerald-600 flex items-center gap-1 font-medium"><CheckCircle2 className="w-3.5 h-3.5" />โหลดสำเร็จ</span>}
          color="sky"
        />
        <KpiCard
          icon={<Hash className="w-6 h-6" />}
          label="จำนวนคอลัมน์"
          value={summary.totalColumns.toLocaleString()}
          sub={`Numeric: ${summary.numericColumns.length} / Text: ${summary.textColumns.length}`}
          color="indigo"
        />
        <KpiCard
          icon={<Shield className="w-6 h-6" />}
          label="คอลัมน์ที่ถูก Mask"
          value={maskedColumns.length.toString()}
          sub={maskedColumns.length > 0 ? maskedColumns.slice(0, 2).join(", ") + (maskedColumns.length > 2 ? " …" : "") : "ไม่พบข้อมูล Sensitive"}
          color="violet"
        />
        <KpiCard
          icon={<Zap className="w-6 h-6" />}
          label="เวลาประมวลผล"
          value={processingMs > 1000 ? `${(processingMs / 1000).toFixed(1)}s` : `${processingMs}ms`}
          sub="Off Main Thread (Web Worker) 🔒"
          color="emerald"
        />
      </div>

      {/* ── Tabs: Preview / Evidence / Masking Map ── */}
      <Tabs defaultValue="preview">
        <div className="flex items-center justify-between">
          <TabsList className="bg-slate-200/70">
            <TabsTrigger value="preview" className="text-xs gap-1.5">
              <TableProperties className="w-3.5 h-3.5" />ตัวอย่างข้อมูล
            </TabsTrigger>
            <TabsTrigger value="evidence" className="text-xs gap-1.5">
              <Code className="w-3.5 h-3.5" />Evidence JSON
              <Badge variant="secondary" className="text-[10px] ml-1 py-0 px-1.5">{evidenceSizeKb} KB</Badge>
            </TabsTrigger>
            <TabsTrigger value="masking" className="text-xs gap-1.5">
              <Shield className="w-3.5 h-3.5" />Masking Map
            </TabsTrigger>
            <TabsTrigger value="rules" className="text-xs gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />Pruning Rules
            </TabsTrigger>
          </TabsList>

          <Button
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-8 text-xs text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 gap-1.5"
          >
            <RotateCcw className="w-3 h-3" />
            เปลี่ยนชุดข้อมูล
          </Button>
        </div>

        {/* ─ Tab: Raw Preview ─ */}
        <TabsContent value="preview">
          <Card className="border-slate-200 shadow-sm bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/70 border-b border-slate-200 py-3 px-5 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Eye className="w-4 h-4 text-sky-600" />
                ตัวอย่างข้อมูล 10 แถวแรก (ผ่าน Masking แล้ว)
              </CardTitle>
              <Badge variant="outline" className="text-xs bg-white">
                แถวที่ 1 – {previewRows.length}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[420px]">
                <Table>
                  <TableHeader className="bg-slate-100/90 sticky top-0 z-10">
                    <TableRow className="border-slate-200">
                      <TableHead className="w-10 text-center text-xs border-r border-slate-200/60">#</TableHead>
                      {headers.map((h, i) => (
                        <TableHead key={i} className="text-xs border-r border-slate-200/60 last:border-r-0 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            {maskedColumns.includes(h) && (
                              <Shield className="w-3 h-3 text-violet-500 shrink-0" />
                            )}
                            {h}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.map((row, ri) => (
                      <TableRow key={ri} className="hover:bg-sky-50/40 border-slate-100">
                        <TableCell className="text-center text-xs text-slate-400 bg-slate-50/50 border-r border-slate-100">{ri + 1}</TableCell>
                        {headers.map((h, ci) => (
                          <TableCell key={ci} className="text-xs text-slate-700 border-r border-slate-100 last:border-r-0 font-mono whitespace-nowrap">
                            {row[h] ?? ""}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="px-5 py-2 bg-slate-50/50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center gap-1">
                <Shield className="w-3 h-3 text-violet-500" />
                คอลัมน์ที่มีสัญลักษณ์ 🛡 ถูก Mask แล้ว — ชื่อบริษัทจริงไม่โชว์บนหน้าจอ
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─ Tab: Evidence JSON ─ */}
        <TabsContent value="evidence">
          <Card className="border-slate-200 shadow-sm bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/70 border-b border-slate-200 py-3 px-5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Code className="w-4 h-4 text-sky-600" />
                  Evidence JSON — ก้อนข้อมูลสำหรับส่งให้ AI
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  ย่อจาก {summary.totalRows.toLocaleString()} แถว → <strong>{evidenceSizeKb} KB</strong> (4 Pruning Rules)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success" className="text-xs py-1">🔒 Masked & Pruned</Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(evidenceStr);
                  }}
                  className="h-7 text-xs"
                >
                  Copy JSON
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="relative">
                <pre
                  className={`text-[11px] font-mono text-slate-800 bg-slate-950 text-emerald-300 p-5 overflow-x-auto leading-relaxed ${
                    evidenceExpanded ? "max-h-none" : "max-h-[400px]"
                  } overflow-y-auto`}
                >
                  {evidenceStr}
                </pre>
                <button
                  onClick={() => setEvidenceExpanded((v) => !v)}
                  className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-slate-950 to-transparent py-4 flex items-center justify-center gap-1 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  {evidenceExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  {evidenceExpanded ? "ยุบ" : "ขยายดูทั้งหมด"}
                </button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─ Tab: Masking Map ─ */}
        <TabsContent value="masking">
          <Card className="border-slate-200 shadow-sm bg-white overflow-hidden">
            <CardHeader className="bg-slate-50/70 border-b border-slate-200 py-3 px-5">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Shield className="w-4 h-4 text-violet-600" />
                Masking Map (เก็บในเครื่องเท่านั้น — ไม่ส่งออก)
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                พบ {Object.keys(maskingMap).length} ค่าที่ถูก Mask ใน {maskedColumns.length} คอลัมน์
              </p>
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-[400px] overflow-y-auto overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-100/90 sticky top-0 z-10">
                    <TableRow>
                      <TableHead className="text-xs">คอลัมน์</TableHead>
                      <TableHead className="text-xs">ค่าต้นฉบับ (Sensitive)</TableHead>
                      <TableHead className="text-xs">ค่าที่ถูก Mask</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(maskingMap).slice(0, 200).map(([key, masked], i) => {
                      const [col, ...rest] = key.split("::");
                      const original = rest.join("::");
                      return (
                        <TableRow key={i} className="border-slate-100 hover:bg-violet-50/30">
                          <TableCell className="text-xs font-medium text-slate-700">{col}</TableCell>
                          <TableCell className="text-xs text-red-700 font-mono">{original}</TableCell>
                          <TableCell className="text-xs text-violet-700 font-mono font-semibold">{masked}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─ Tab: Pruning Rules Summary ─ */}
        <TabsContent value="rules">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Rule 1 */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="py-3 px-5 border-b border-slate-100">
                <CardTitle className="text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center">1</span>
                  Constant Columns ({evidenceJson.constantColumns.length} คอลัมน์)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 text-xs space-y-2">
                {evidenceJson.constantColumns.length === 0
                  ? <p className="text-slate-500 italic">ไม่พบคอลัมน์ที่ซ้ำเกิน 95%</p>
                  : evidenceJson.constantColumns.map((c, i) => (
                    <div key={i} className="bg-amber-50 rounded-lg p-2.5 border border-amber-100">
                      <p className="font-semibold text-amber-900">{c.column}</p>
                      <p className="text-amber-700">ค่า "{c.dominantValue}" ครอง {(c.dominanceRatio * 100).toFixed(1)}% ({c.dominantCount.toLocaleString()} แถว)</p>
                      {c.anomalyCount > 0 && <p className="text-red-600 mt-0.5">⚠️ ผิดปกติ {c.anomalyCount} แถว</p>}
                    </div>
                  ))}
              </CardContent>
            </Card>

            {/* Rule 2 */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="py-3 px-5 border-b border-slate-100">
                <CardTitle className="text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-sky-100 text-sky-700 text-xs font-bold flex items-center justify-center">2</span>
                  Pareto Top/Bottom 10 ({evidenceJson.pareto.length} คอลัมน์)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 text-xs space-y-2">
                {evidenceJson.pareto.length === 0
                  ? <p className="text-slate-500 italic">ไม่พบคอลัมน์ตัวเลขที่เหมาะสม</p>
                  : evidenceJson.pareto.map((p, i) => (
                    <div key={i} className="bg-sky-50 rounded-lg p-2.5 border border-sky-100">
                      <p className="font-semibold text-sky-900">{p.column}</p>
                      <p className="text-sky-700">Total: {Number(p.total).toLocaleString()}</p>
                      <p className="text-sky-600">Top 10 ครอง {(p.top10Share * 100).toFixed(1)}% ของทั้งหมด</p>
                    </div>
                  ))}
              </CardContent>
            </Card>

            {/* Rule 3 */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="py-3 px-5 border-b border-slate-100">
                <CardTitle className="text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">3</span>
                  Time Shifts ({evidenceJson.timeShifts.reduce((s, t) => s + t.shifts.length, 0)} จุดเปลี่ยน)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 text-xs space-y-2">
                {evidenceJson.timeShifts.length === 0
                  ? <p className="text-slate-500 italic">ไม่พบการเปลี่ยนแปลงผิดปกติ</p>
                  : evidenceJson.timeShifts.slice(0, 5).map((ts, i) => (
                    <div key={i} className="bg-indigo-50 rounded-lg p-2.5 border border-indigo-100">
                      <p className="font-semibold text-indigo-900">{ts.valueColumn} (by {ts.periodColumn})</p>
                      {ts.shifts.map((s, si) => (
                        <p key={si} className={s.direction === "spike" ? "text-red-600" : "text-blue-600"}>
                          {s.direction === "spike" ? "📈" : "📉"} {s.from} → {s.to}: {s.changePct > 0 ? "+" : ""}{(s.changePct * 100).toFixed(1)}%
                        </p>
                      ))}
                    </div>
                  ))}
              </CardContent>
            </Card>

            {/* Rule 4 */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="py-3 px-5 border-b border-slate-100">
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-600" />
                  Outliers &gt;2 SD ({evidenceJson.outliers.length} แถว)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 text-xs space-y-2">
                {evidenceJson.outliers.length === 0
                  ? <p className="text-slate-500 italic">ไม่พบ Outliers</p>
                  : evidenceJson.outliers.slice(0, 5).map((o, i) => (
                    <div key={i} className="bg-orange-50 rounded-lg p-2.5 border border-orange-100">
                      <p className="font-semibold text-orange-900">แถว #{o.rowIndex + 1} — {o.triggerColumn}</p>
                      <p className="text-orange-700">Z-Score: {o.zScore} ({o.direction})</p>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── KPI Card Component ───────────────────────────────────────────────────────

function KpiCard({
  icon, label, value, sub, color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: React.ReactNode;
  color: string;
}) {
  const colorMap: Record<string, string> = {
    sky: "bg-sky-50 text-sky-600",
    indigo: "bg-indigo-50 text-indigo-600",
    violet: "bg-violet-50 text-violet-600",
    emerald: "bg-emerald-50 text-emerald-600",
  };

  return (
    <Card className="border-slate-200 shadow-sm bg-white hover:border-sky-300 transition-colors">
      <CardContent className="p-5 flex items-center justify-between gap-3">
        <div className="overflow-hidden">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider truncate">{label}</p>
          <h4 className="text-2xl font-bold text-slate-900 mt-1 truncate">{value}</h4>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">{sub}</div>
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${colorMap[color] || colorMap.sky}`}>
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}
