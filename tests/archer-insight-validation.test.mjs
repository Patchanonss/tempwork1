import assert from "node:assert/strict";
import { test } from "node:test";
import { validateInsights } from "../lib/archer-insights/contract.ts";

const ids = ["T2-R1", "T2-R2", "T2-R3", "T2-R4", "T2-R5", "T2-R6"];
const extraId = "T1-R1";
const sentIds = new Set([...ids, extraId]);
const insight = (observation, evidenceIds) => ({ observation, evidenceIds, limitation: "Review the cited rows." });

test("accepts observations with five and six distinct known evidence rows", () => {
  const insights = [insight("Workload overview", ids.slice(0, 5)), insight("Backlog overview", ids)];
  assert.deepEqual(validateInsights({ insights }, sentIds), { ok: true, insights });
});

test("skips an observation with seven evidence rows and preserves its valid sibling", () => {
  const valid = insight("Workload and backlog overview", ids);
  const insights = [insight("Workload and period overview", [...ids, extraId]), valid];
  assert.deepEqual(validateInsights({ insights }, sentIds), {
    ok: true, insights: [valid], skippedOverEvidenceLimit: 1,
  });
});

test("counts skipped observations even when none can be shown", () => {
  const insights = [insight("Backlog overview", [...ids, extraId]), insight("Workload overview", [...ids, extraId])];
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

test("validates citations above the four rows requested in the prompt", () => {
  assert.deepEqual(validateInsights({
    insights: [insight("Unknown citation", [...ids.slice(0, 5), "T7-R9"])],
  }, sentIds), { ok: false, diagnostic: { reason: "unknown_evidence_id", knownEvidenceCount: 7 } });
  assert.deepEqual(validateInsights({
    insights: [insight("Duplicate citation", [...ids.slice(0, 5), ids[0]])],
  }, sentIds), { ok: false, diagnostic: { reason: "duplicate_evidence_id" } });
});
