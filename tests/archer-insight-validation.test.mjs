import assert from "node:assert/strict";
import { test } from "node:test";
import { validateInsights } from "../lib/archer-insights/contract.ts";

const ids = ["T2-R1", "T2-R2", "T2-R3", "T2-R4", "T2-R5", "T2-R6"];
const sentIds = new Set(ids);
const insight = (observation, evidenceIds) => ({ observation, evidenceIds, limitation: "Review the cited rows." });

test("skips an observation with five evidence rows and preserves its valid sibling", () => {
  const valid = insight("Backlog grew from 9 to 19 issues.", [ids[0], ids[4]]);
  const insights = [insight("Workload and backlog overview", ids.slice(0, 5)), valid];
  assert.deepEqual(validateInsights({ insights }, sentIds), {
    ok: true, insights: [valid], skippedOverEvidenceLimit: 1,
  });
});

test("counts skipped observations even when none can be shown", () => {
  const insights = [insight("Backlog overview", ids), insight("Workload overview", ids.slice(0, 5))];
  assert.deepEqual(validateInsights({ insights }, sentIds), {
    ok: true, insights: [], skippedOverEvidenceLimit: 2,
  });
});

test("accepts an empty report and requires at least one citation per observation", () => {
  assert.deepEqual(validateInsights({ insights: [] }, sentIds), { ok: true, insights: [] });
  assert.deepEqual(validateInsights({
    insights: [insight("No citations", [])],
  }, sentIds), { ok: false, diagnostic: { reason: "invalid_evidence_count", actual: 0 } });
});

test("accepts four distinct known citations and validates citations at that limit", () => {
  const insights = [insight("Workload and backlog", ids.slice(0, 4))];
  assert.deepEqual(validateInsights({ insights }, sentIds), { ok: true, insights });
  assert.deepEqual(validateInsights({
    insights: [insight("Unknown citation", [...ids.slice(0, 3), "T7-R9"])],
  }, sentIds), { ok: false, diagnostic: { reason: "unknown_evidence_id", knownEvidenceCount: 6 } });
  assert.deepEqual(validateInsights({
    insights: [insight("Duplicate citation", [...ids.slice(0, 3), ids[0]])],
  }, sentIds), { ok: false, diagnostic: { reason: "duplicate_evidence_id" } });
});
