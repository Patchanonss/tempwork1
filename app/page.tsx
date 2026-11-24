import { ArcherReportStudio } from "@/components/archer-report-studio";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">Monthly Archer report</h1>
        <p className="mt-2 text-sm text-slate-600">Workbook processing and downloads happen in this browser.</p>
      </header>
      <ArcherReportStudio />
    </main>
  );
}
