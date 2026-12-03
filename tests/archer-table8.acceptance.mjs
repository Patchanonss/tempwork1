import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "playwright";
import { createArcherRcaFixture, rcaOracle } from "./archer-rca-fixture.mjs";

const url = process.env.ARCHER_TEST_URL ?? "http://127.0.0.1:3100";

test("Table 8 shows its review state and the monthly report can export before any findings are approved", async (t) => {
  const browser = await chromium.launch({ channel: process.env.ARCHER_BROWSER_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "Asia/Bangkok" });
  await page.goto(url);
  await page.getByLabel("Archer workbook").setInputFiles({
    name: "archer-rca-acceptance.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await createArcherRcaFixture(),
  });
  await page.getByLabel("Report month").selectOption(rcaOracle.period, { timeout: 5000 });

  const rca = page.getByRole("region", { name: /Table 8.*Root Cause Analysis/i });
  await rca.getByText(/no approved findings/i).waitFor({ timeout: 5000 });

  const opened = page.getByRole("group", { name: "New Opened", exact: true });
  assert.equal(await opened.getByRole("button", { name: "New Opened, Issues: 8" }).isVisible(), true);
  assert.equal(await opened.getByRole("button", { name: "New Opened, CRs: 1" }).isVisible(), true);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF", exact: true }).click(),
  ]);
  const buffer = await readFile(await download.path());
  assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
});
