"use client";

import React from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ParsedDataResult } from "@/types/dataset";
import {
  FileSpreadsheet,
  Layers,
  Hash,
  RotateCcw,
  Eye,
  Calendar,
  CheckCircle2,
  TableProperties,
} from "lucide-react";

interface DataPreviewProps {
  data: ParsedDataResult;
  onReset: () => void;
}

export function DataPreview({ data, onReset }: DataPreviewProps) {
  const { headers, rows, totalRows, totalColumns, previewRows, sourceName, sourceType, loadedAt } = data;

  const formattedDate = new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "numeric",
    month: "short",
  }).format(loadedAt);

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in duration-300">
      {/* KPI & Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Rows */}
        <Card className="border-slate-200 shadow-sm bg-white hover:border-sky-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                จำนวนแถวทั้งหมด
              </p>
              <h4 className="text-2xl font-bold text-slate-900 mt-1">
                {totalRows.toLocaleString()}
              </h4>
              <p className="text-[11px] text-emerald-600 mt-0.5 flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                โหลดข้อมูลสำเร็จ
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Layers className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Total Columns */}
        <Card className="border-slate-200 shadow-sm bg-white hover:border-sky-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                จำนวนคอลัมน์
              </p>
              <h4 className="text-2xl font-bold text-slate-900 mt-1">
                {totalColumns.toLocaleString()}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Headers ตรวจพบอัตโนมัติ
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Hash className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Source Details */}
        <Card className="border-slate-200 shadow-sm bg-white hover:border-sky-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="overflow-hidden">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                แหล่งที่มา
              </p>
              <h4 className="text-base font-bold text-slate-900 mt-1 truncate" title={sourceName}>
                {sourceName}
              </h4>
              <Badge variant="secondary" className="mt-1 text-[10px] font-normal">
                {sourceType === "file" ? "ไฟล์อัปโหลด" : "วางจาก Clipboard"}
              </Badge>
            </div>
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Time & Action */}
        <Card className="border-slate-200 shadow-sm bg-white hover:border-sky-300 transition-colors">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                เวลาที่นำเข้า
              </p>
              <h4 className="text-sm font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formattedDate}
              </h4>
              <Button
                variant="outline"
                size="sm"
                onClick={onReset}
                className="mt-2 h-7 text-xs text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 gap-1 px-2.5"
              >
                <RotateCcw className="w-3 h-3" />
                เปลี่ยนชุดข้อมูลใหม่
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Raw Data Preview Table (First 10 Rows) */}
      <Card className="border-slate-200 shadow-sm bg-white overflow-hidden">
        <CardHeader className="bg-slate-50/70 border-b border-slate-200 py-4 px-6 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
              <TableProperties className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold text-slate-900">
                ตัวอย่างข้อมูลดิบ 10 แถวแรก (Raw Data Preview)
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                แสดงตัวอย่าง {Math.min(previewRows.length, 10)} แถวแรกจากทั้งหมด {totalRows.toLocaleString()} แถว
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs bg-white text-slate-700 border-slate-300 gap-1.5 py-1">
              <Eye className="w-3.5 h-3.5 text-sky-600" />
              <span>แสดงแถวที่ 1 - {previewRows.length}</span>
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[500px] border-b border-slate-200">
            <Table>
              <TableHeader className="bg-slate-100/90 sticky top-0 z-10 backdrop-blur-sm">
                <TableRow className="border-slate-200 hover:bg-slate-100/90">
                  <TableHead className="w-14 text-center font-bold text-slate-700 text-xs border-r border-slate-200/60">
                    #
                  </TableHead>
                  {headers.map((header, idx) => (
                    <TableHead
                      key={`${header}-${idx}`}
                      className="font-semibold text-slate-800 text-xs border-r border-slate-200/60 last:border-r-0 whitespace-nowrap"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{header}</span>
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>

              <TableBody>
                {previewRows.map((row, rowIndex) => (
                  <TableRow
                    key={rowIndex}
                    className="hover:bg-sky-50/40 transition-colors border-slate-100"
                  >
                    <TableCell className="text-center font-mono text-xs text-slate-400 bg-slate-50/50 border-r border-slate-100">
                      {rowIndex + 1}
                    </TableCell>
                    {headers.map((header, colIndex) => {
                      const val = row[header];
                      const displayVal = val !== undefined && val !== null ? String(val) : "";
                      return (
                        <TableCell
                          key={`${rowIndex}-${colIndex}`}
                          className="text-xs text-slate-700 border-r border-slate-100 last:border-r-0 font-mono"
                        >
                          {displayVal === "" ? (
                            <span className="text-slate-300 italic text-[11px]">- ว่าง -</span>
                          ) : (
                            displayVal
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="px-6 py-3 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
            <span>
              ตรวจพบ Headers ทั้งหมด {totalColumns} คอลัมน์:{" "}
              <span className="font-mono text-slate-700 font-medium">
                {headers.slice(0, 5).join(", ")}
                {headers.length > 5 && ` (+${headers.length - 5} คอลัมน์)`}
              </span>
            </span>
            <span className="text-slate-400">
              * ข้อมูล 10 แถวแรกใช้สำหรับตรวจทานโครงสร้างตารางก่อนเข้าสู่การวิเคราะห์
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
