import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { calculateArcherReport } from "../lib/archer-report.ts";
import { readArcherWorkbook } from "../lib/archer-workbook.ts";
import { createArcherFixture } from "./archer-fixture.mjs";

// Load the route in Node with the aliases and server-side marker normally supplied by Next.
const root = new URL("../", import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return nextResolve(new URL("node_modules/next/dist/compiled/server-only/empty.js", root).href, context);
    }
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
const { POST } = await import("../app/api/analyze/route.ts");
const { buildAnalysisReport } = await import("../lib/archer-insights/report-tables.ts");
const { placeDashboardInsights } = await import("../lib/archer-dashboard.ts");
hooks.deregister();

const workbook = readArcherWorkbook(Uint8Array.from(await createArcherFixture({
  headers: ["TrackingID", "Creation Date/Time", "Status", "Company", "Severity", "Defect Type", "SLA Resolutions", "Notes"],
  rows: [
    ["WORKBOOK-TRACKING-01", "2026-04-10", "01_Issue_Open", "บริษัท A", "Sev 2", "02_Configuration", "Within SLA", "Workbook-only note"],
    ["WORKBOOK-TRACKING-02", "2026-04-12", "10_CR_Open", "บริษัท A", "Sev 2", "15_Change Request", "", "Workbook-only note"],
    ["WORKBOOK-TRACKING-03", "2026-05-05", "01_Issue_Open", "Outside selected period", "Sev 2", "02_Configuration", "Within SLA"],
  ],
})).buffer);
const report = buildAnalysisReport(calculateArcherReport(workbook.records, "2026-04", workbook.missingSlaColumns));
const body = JSON.stringify({ mode: "live", report });
const endpoint = "https://api.groq.com/openai/v1/chat/completions";

function post(body, headers = {}) {
  return POST(new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  }));
}

function completion(content) {
  return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });
}

test("analysis route sends only aggregate evidence and handles provider failures", async (t) => {
  const env = {
    ARCHER_INSIGHTS_MODE: "live",
    ARCHER_AI_PRESET: "groq-oss-120b",
    GROQ_API_KEY: "fake-key-for-tests",
  };
  const previous = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  t.mock.method(console, "info", () => {});
  t.mock.method(console, "warn", () => {});
  const insights = [{
    observation: "April opened one issue and one change request.",
    evidenceIds: ["T1-R1"],
    limitation: "Review April totals.",
  }];

  await t.test("December 2036 has a page 3 summary when live analysis skips Table 6", async (t) => {
    const records = Array.from({ length: 15 }, (_, index) => ({
      trackingId: `DEC-${index + 1}`,
      creationDateTime: "2036-12-01 00:00:00",
      status: index < 5 ? "07_Issue_Closed" : "01_Issue_Open",
      defectType: index < 7 ? "02_Configuration" : "03_UI Improvement",
      sheet: "Archer Data",
      row: index + 2,
    }));
    const december = calculateArcherReport(records, "2036-12");
    const report = buildAnalysisReport(december);
    const requestBody = JSON.stringify({ mode: "live", report });
    const defectEvidenceId = `T6-R${report.tables[5].rows.length}`;
    const otherInsights = [
      { observation: "December opened 15 Issues.", evidenceIds: ["T1-R1"], limitation: "Review the December totals." },
      { observation: "No new Issues had a matched severity.", evidenceIds: ["T3-R6"], limitation: "Review severity coverage." },
    ];
    let providerInsights = otherInsights;
    t.mock.method(globalThis, "fetch", async () => completion(JSON.stringify({ insights: providerInsights })));

    async function placeInsights() {
      const response = await post(requestBody);
      assert.equal(response.status, 200);
      return placeDashboardInsights(december, await response.json());
    }

    const placed = await placeInsights();
    assert.equal(placed[0].observation, otherInsights[0].observation);
    assert.match(placed[0].workloadSummary, /^Total Workload: /);
    assert.equal(placed[1].observation, otherInsights[1].observation);
    assert.deepEqual(placed[2], {
      title: "Defect type summary",
      observation: "10 of 15 new Issues with a classified defect type were carried forward (66.67%).",
    });

    const defectObservation = "December carried forward 10 of the 15 new Issues with a classified defect type.";
    providerInsights = [...otherInsights, {
      observation: defectObservation, evidenceIds: ["T1-R1", defectEvidenceId], limitation: "Review the classified cases.",
    }];
    assert.deepEqual((await placeInsights())[2], { title: "AI insight", observation: defectObservation });

    const dedicatedObservation = "Table 6 shows 5 closed or rejected classified Issues.";
    providerInsights.push({
      observation: dedicatedObservation, evidenceIds: [defectEvidenceId], limitation: "Review the classified cases.",
    });
    assert.equal((await placeInsights())[2].observation, "Issue status by defect type shows 5 closed or rejected classified Issues.");

    const unclassified = calculateArcherReport(records.map((record) => ({ ...record, defectType: "" })), "2036-12");
    assert.equal(placeDashboardInsights(unclassified, { ok: true, mode: "live", insights: [], evidence: [] })[2], undefined);
  });

  await t.test("accepts the 32 KiB boundary and rejects one byte over before contacting the provider", async (t) => {
    const provider = t.mock.method(globalThis, "fetch", async () => completion(JSON.stringify({ insights })));
    const limit = 32 * 1024;
    const boundary = body.padEnd(body.length + limit - Buffer.byteLength(body));
    assert.equal(Buffer.byteLength(boundary), limit);
    const result = await post(boundary);
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.deepEqual(data.insights, insights);
    assert.deepEqual(data.evidence.map(({ id, values }) => [id, values]), [["T1-R1", ["April 2026", 1, 1]]]);
    assert.equal(provider.mock.callCount(), 1);
    const [url, options] = provider.mock.calls[0].arguments;
    assert.equal(url, endpoint);
    const { messages } = JSON.parse(options.body);
    const payload = messages.find(({ role }) => role === "user").content;
    assert.doesNotMatch(payload, /WORKBOOK-TRACKING-|Workbook-only note|Outside selected period|trackingId/);
    const sent = JSON.parse(payload);
    assert.equal(sent.period, "2026-04");
    assert.deepEqual(sent.tables.map(({ number, rows, notes }) => ({
      number, rows: rows?.map(({ values }) => values) ?? null, notes,
    })), report.tables);
    assert.match(sent.tables[1].notes[0], /Opening Backlog is unverified/);
    for (const { number, rows } of sent.tables) {
      rows?.forEach(({ id }, index) => assert.equal(id, `T${number}-R${index + 1}`));
    }

    for (const headers of [{}, { "content-length": String(limit + 1) }]) {
      const rejected = await post(`${boundary} `, headers);
      assert.equal(rejected.status, 413);
      assert.equal((await rejected.json()).error.code, "report_too_large");
    }
    assert.equal(provider.mock.callCount(), 1);
  });

  await t.test("Case 11 sends distinct CR workload and carry-forward evidence when there are no Issues", async (t) => {
    const records = [
      ["2037-02-01", "10_CR_Open"],
      ...Array.from({ length: 8 }, (_, index) => ["2037-03-01", index < 3 ? "18_CR_Closed" : "10_CR_Open"]),
    ].map(([date, status], index) => ({
      trackingId: `CASE11-CR-${index + 1}`,
      creationDateTime: `${date} 00:00:00`,
      status,
      sheet: "Archer Data",
      row: index + 2,
    }));
    const report = buildAnalysisReport(calculateArcherReport(records, "2037-03"));
    const insight = {
      observation: "March had 9 CRs in Total Workload, with 6 carried forward. SLA percentages are unavailable because there were no Issues.",
      evidenceIds: ["T2-R3", "T2-R6", "T3-R6"],
      limitation: "Review the 6 carried-forward CRs for next month's follow-up.",
    };
    const provider = t.mock.method(globalThis, "fetch", async () => completion(JSON.stringify({ insights: [insight] })));

    const result = await post(JSON.stringify({ mode: "live", report }));
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.deepEqual(data.insights, [insight]);
    assert.equal(provider.mock.callCount(), 1);

    const [, options] = provider.mock.calls[0].arguments;
    const payload = JSON.parse(options.body).messages.find(({ role }) => role === "user").content;
    assert.doesNotMatch(payload, /CASE11-CR-/);
    const [period, workload, sla] = JSON.parse(payload).tables;
    assert.deepEqual(period.rows[0].values, ["March 2037", 0, 8]);
    assert.deepEqual(workload.headers, ["Metric", "Issues", "CRs"]);
    const expectedEvidence = [
      ["T2-R3", ["Total Workload", 0, 9]],
      ["T2-R6", ["Carry Forward", 0, 6]],
      ["T3-R6", ["Grand Total", "-", 0, 0, 0, "-", "-"]],
    ];
    assert.deepEqual([workload.rows[2], workload.rows[5], sla.rows.at(-1)].map(({ id, values }) => [id, values]), expectedEvidence);
    assert.deepEqual(data.evidence.map(({ id, values }) => [id, values]), expectedEvidence);
  });

  await t.test("aborts a stalled provider when the configured deadline fires", async (t) => {
    const deadline = new AbortController();
    const timeout = t.mock.method(AbortSignal, "timeout", () => deadline.signal);
    const provider = t.mock.method(globalThis, "fetch", (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      deadline.abort(new DOMException("Simulated provider deadline", "TimeoutError"));
    }));
    const result = await post(body);
    assert.equal(result.status, 504);
    assert.equal((await result.json()).error.code, "timeout");
    assert.deepEqual(timeout.mock.calls[0].arguments, [20_000]);
    assert.equal(provider.mock.callCount(), 1);
  });

  for (const [code, status, respond] of [
    ["rate_limit", 429, () => new Response(null, { status: 429 })],
    ["invalid_response", 502, () => completion("not valid JSON")],
    ["invalid_response", 502, () => completion(JSON.stringify({
      insights: [{ ...insights[0], evidenceIds: ["T1-R999"] }],
    }))],
  ]) {
    await t.test(`maps provider ${code} to HTTP ${status}`, async (t) => {
      const provider = t.mock.method(globalThis, "fetch", async () => respond());
      const result = await post(body);
      assert.equal(result.status, status);
      assert.equal((await result.json()).error.code, code);
      assert.equal(provider.mock.callCount(), 1);
    });
  }
});

test("mock observations use dashboard prose and retain evidence IDs", async (t) => {
  const previousMode = process.env.ARCHER_INSIGHTS_MODE;
  process.env.ARCHER_INSIGHTS_MODE = "mock";
  t.after(() => {
    if (previousMode === undefined) delete process.env.ARCHER_INSIGHTS_MODE;
    else process.env.ARCHER_INSIGHTS_MODE = previousMode;
  });
  const response = await post(JSON.stringify({ mode: "mock", report }));
  assert.equal(response.status, 200);
  const { mode, insights, evidence } = await response.json();
  assert.equal(mode, "mock");
  assert.match(insights[0].observation, /1 new issue was opened and 1 new change request was recorded/);
  for (const { observation, evidenceIds } of insights) {
    assert.doesNotMatch(observation, /\btable\b/i);
    assert.ok(evidenceIds.every((id) => evidence.some((row) => row.id === id)));
  }
});
