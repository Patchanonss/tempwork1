import React from "react";
import { Badge } from "@/components/ui/badge";
import { Sparkles, BarChart3, ShieldCheck } from "lucide-react";

export function DashboardHeader() {
  return (
    <header className="w-full bg-white border-b border-slate-200/80 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white shadow-sm">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Consulting Insights Platform
              </h1>
              <Badge variant="outline" className="hidden sm:inline-flex text-[10px] bg-sky-50 text-sky-700 border-sky-200">
                Phase 1 PoC
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Automated Reporting & Dual Input Engine (Excel / CSV / Direct Paste)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100/80 border border-slate-200 text-xs text-slate-600 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>100% Client-Side Processing</span>
          </div>

          <Badge variant="success" className="text-xs py-1 px-2.5 gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Dual Input Ready</span>
          </Badge>
        </div>
      </div>
    </header>
  );
}
