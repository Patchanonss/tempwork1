import { DashboardHeader } from "@/components/dashboard-header";
import { DualInputContainer } from "@/components/data-input/dual-input-container";

export default function Home() {
  return (
            <div className="min-h-screen flex flex-col bg-slate-50">
              <DashboardHeader />

              <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <DualInputContainer />
              </main>

              <footer className="w-full border-t border-slate-200 py-6 bg-white mt-auto">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                  <p>
                    © {new Date().getFullYear()} Consulting Insights & Automated Reporting. Phase 1 Skeleton.
                  </p>
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      Client Ingestion: Active
                    </span>
                    <span>App Router • TypeScript • Tailwind CSS</span>
                  </div>
                </div>
            </footer>
        </div>
        );
}
