import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { calculateArcherReport } from "../lib/archer-report.ts";

// Resolve the aliases and extensionless imports normally handled by Next.
const root = new URL("../", import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`${specifier.slice(2)}.ts`, root).href, context);
    }
    if (context.parentURL?.startsWith(root.href) && context.parentURL.endsWith(".ts") &&
        /^\.\.?\/[^.]+$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
const { buildArcherDashboard } = await import("../lib/archer-dashboard.ts");
const { exportArcherDashboardPdf } = await import("../lib/export-archer-dashboard-pdf.ts");
hooks.deregister();

test("PDF insight lines with non-breaking hyphens render in Helvetica's encoding", async (t) => {
  const writeFile = t.mock.method(fs, "writeFileSync", () => {});
  const report = calculateArcherReport([], "2037-04");
  const dashboard = buildArcherDashboard(report, [], "mock-defect-data.xlsx");
  dashboard.insights = [
    { title: "AI insight", observation: "The month’s carry‑forward total was 20." },
    { title: "AI insight", observation: "All 15 issues were beyond SLA." },
    { title: "AI insight", observation: "The largest carry‑forward category was Data Migration Issue." },
  ];

  await exportArcherDashboardPdf(dashboard);

  assert.equal(writeFile.mock.callCount(), 1);
  const [, pdf] = writeFile.mock.calls[0].arguments;
  const stream = pdf.toString("latin1");
  assert.match(stream, /month\x92s carry-forward total was 20\./);
  assert.match(stream, /All 15 issues were beyond SLA\./);
  assert.match(stream, /largest carry-forward category was Data Migration Issue\./);
});
