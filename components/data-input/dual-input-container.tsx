"use client";

import React, { useState } from "react";
import { FileDropzone } from "./file-dropzone";
import { PasteZone } from "./paste-zone";
import { DataPreview } from "./data-preview";
import { ParsedDataResult } from "@/types/dataset";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { UploadCloud, ClipboardPaste, SplitSquareVertical } from "lucide-react";

export function DualInputContainer() {
  const [dataset, setDataset] = useState<ParsedDataResult | null>(null);
  const [activeTab, setActiveTab] = useState<string>("split");

  const handleDataLoaded = (data: ParsedDataResult) => {
    setDataset(data);
  };

  const handleReset = () => {
    setDataset(null);
  };

  return (
    <div className="w-full flex flex-col gap-8">
      {!dataset ? (
        <div className="flex flex-col gap-6">
          {/* Header instructions */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                นำเข้าข้อมูล (Data Ingestion)
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                เลือกวิธีนำเข้าข้อมูลที่สะดวก: ลากไฟล์ Excel / CSV หรือกด Ctrl+V วางตารางจากเว็บ
              </p>
            </div>

            {/* View Mode Switcher */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-auto">
              <TabsList className="bg-slate-200/70 p-1">
                <TabsTrigger value="split" className="text-xs gap-1.5 px-3">
                  <SplitSquareVertical className="w-3.5 h-3.5" />
                  แสดง 2 ช่องพร้อมกัน
                </TabsTrigger>
                <TabsTrigger value="file" className="text-xs gap-1.5 px-3">
                  <UploadCloud className="w-3.5 h-3.5" />
                  ลากไฟล์วาง
                </TabsTrigger>
                <TabsTrigger value="paste" className="text-xs gap-1.5 px-3">
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  ก๊อปปี้วาง (Ctrl+V)
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Input Zones */}
          {activeTab === "split" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Zone 1: Drag & Drop */}
              <Card className="border-slate-200 shadow-sm bg-white flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-xs">
                    1
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">
                      โซน 1: ลากและวางไฟล์ (Drag & Drop)
                    </h3>
                    <p className="text-xs text-slate-500">
                      เหมาะสำหรับไฟล์ Excel (.xlsx, .xls) หรือ CSV ที่ดาวน์โหลดเก็บไว้ในเครื่อง
                    </p>
                  </div>
                </div>
                <CardContent className="p-6 flex-1 flex flex-col justify-center">
                  <FileDropzone onDataLoaded={handleDataLoaded} />
                </CardContent>
              </Card>

              {/* Zone 2: Direct Paste (Ctrl+V) */}
              <Card className="border-slate-200 shadow-sm bg-white flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                    2
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">
                      โซน 2: วางตารางโดยตรง (Direct Paste Zone)
                    </h3>
                    <p className="text-xs text-slate-500">
                      เหมาะสำหรับก๊อปปี้ (Ctrl+C) ตารางจากหน้าเว็บระบบงาน หรือ Excel แล้วกด Ctrl+V วางได้ทันที
                    </p>
                  </div>
                </div>
                <CardContent className="p-6 flex-1 flex flex-col justify-center">
                  <PasteZone onDataLoaded={handleDataLoaded} />
                </CardContent>
              </Card>
            </div>
          ) : activeTab === "file" ? (
            <Card className="border-slate-200 shadow-sm bg-white max-w-2xl mx-auto w-full">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-xs">
                  <UploadCloud className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-800">
                  อัปโหลดไฟล์ Excel หรือ CSV
                </h3>
              </div>
              <CardContent className="p-6">
                <FileDropzone onDataLoaded={handleDataLoaded} />
              </CardContent>
            </Card>
          ) : (
            <Card className="border-slate-200 shadow-sm bg-white max-w-2xl mx-auto w-full">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                  <ClipboardPaste className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-800">
                  วางตารางข้อมูล (Ctrl+V)
                </h3>
              </div>
              <CardContent className="p-6">
                <PasteZone onDataLoaded={handleDataLoaded} />
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <DataPreview data={dataset} onReset={handleReset} />
      )}
    </div>
  );
}
