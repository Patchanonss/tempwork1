export interface ArcherRecord {
  trackingId: string;
  // Local calendar date/time from the workbook, normalized to YYYY-MM-DD HH:mm:ss.
  creationDateTime: string;
  status: string;
  severity?: string;
  slaResolution?: string;
  company?: string;
  defectType?: string;
  sheet: string;
  row: number;
}

export interface ArcherCount {
  value: number | null;
  added: ArcherRecord[];
  deducted: ArcherRecord[];
}

interface ArcherVerifiedCount extends ArcherCount {
  value: number;
}

interface ArcherMetric {
  label: string;
  issues: ArcherCount;
  crs: ArcherCount;
}

export interface ArcherReport {
  period: string;
  priorPeriod: string;
  openingBacklogVerified: boolean;
  newOpened: { issues: ArcherVerifiedCount; crs: ArcherVerifiedCount };
  metrics: ArcherMetric[];
  slaBySeverity: ArcherSlaReport;
  issuesByCompany: ArcherCompanyReport;
  issueStatusBySeverity: ArcherGroupedStatusReport;
  issueStatusByDefectType: ArcherGroupedStatusReport;
  issuesByCompanyAndSeverity: ArcherCompanySeverityReport;
}

export interface ArcherSourceEvidence {
  title: string;
  records: ArcherRecord[];
}

interface ArcherReportNote {
  text: string;
  evidence?: ArcherSourceEvidence;
}

interface ArcherSlaBucket {
  severity: string;
  target: string;
  within: ArcherRecord[];
  beyond: ArcherRecord[];
}

interface ArcherSlaRow extends ArcherSlaBucket {
  totalIssues: number;
  withinShare: number | null;
  beyondShare: number | null;
}

export interface ArcherSlaReport {
  rows: ArcherSlaRow[] | null;
  notes: ArcherReportNote[];
}

interface ArcherIssueStatusRecords {
  closed: ArcherRecord[];
  carryForward: ArcherRecord[];
}

export interface ArcherIssueStatusCounts extends ArcherIssueStatusRecords {
  closedShare: number | null;
  carryForwardShare: number | null;
}

interface ArcherCompanyRow extends ArcherIssueStatusCounts {
  company: string;
  totalIssues: number;
}

export interface ArcherCompanyReport {
  rows: ArcherCompanyRow[] | null;
  note: string;
}

interface ArcherCompanySeverityRow {
  company: string;
  bySeverity: ArcherRecord[][];
  total: ArcherRecord[];
}

export interface ArcherCompanySeverityReport {
  rows: ArcherCompanySeverityRow[] | null;
  note: ArcherReportNote;
}

interface ArcherGroupedStatusRow extends ArcherIssueStatusCounts {
  label: string;
}

interface ArcherStatusGrouping {
  title: string;
  headers: string[];
  field: "severity" | "defectType";
}

export interface ArcherGroupedStatusReport extends ArcherStatusGrouping {
  rows: ArcherGroupedStatusRow[] | null;
  notes: ArcherReportNote[];
}

export const archerReportSectionNames = {
  1: "Reporting period",
  2: "Monthly workload",
  3: "SLA by severity",
  4: "Issues by company",
  5: "Issue status by severity",
  6: "Issue status by defect type",
  7: "Issues by company and severity",
} as const;

export function formatArcherReportText(text: string) {
  return text.replace(/\bTable\s+([1-7])\b/gi, (_, number: string) =>
    archerReportSectionNames[Number(number) as keyof typeof archerReportSectionNames]);
}

export const archerReportTitle = "Archer Report - Table 2";
export const archerTableGroups = [
  { key: "issues", label: "Issues" },
  { key: "crs", label: "CRs" },
] as const;
export const archerPeriodTitle = "Table 1 - Number of Issues by Period";
export const archerPeriodHeaders = ["Period", ...archerTableGroups.map(({ label }) => `Total ${label}`)];
export const archerTableHeaders = ["Metric", ...archerTableGroups.map(({ label }) => label)];
export const archerUnverified = "Unverified";
export const archerSlaTitle = "Table 3 - SLA by Severity";
export const archerSlaHeaders = [
  "Severity", "SLA Target", "Total Issues", "Within SLA", "Beyond SLA", "Within SLA (%)", "Beyond SLA (%)",
];
export const archerCompanyTitle = "Table 4 - Issues by Company";
const issueStatusHeaders = ["Closed", "Closed (%)", "Carry Forward", "Carry Forward (%)"];
export const archerCompanyHeaders = [
  "Company", "Total Issues", ...issueStatusHeaders,
];
export const severityStatusGrouping: ArcherStatusGrouping = {
  title: "Table 5 - Issue Status by Severity",
  headers: ["Severity", ...issueStatusHeaders],
  field: "severity",
};
export const defectTypeStatusGrouping: ArcherStatusGrouping = {
  title: "Table 6 - Issue Status by Defect Type",
  headers: ["Defect Type", ...issueStatusHeaders],
  field: "defectType",
};

const issueStatusBasisNote =
  "Closed (%) and Carry Forward (%) use all Issues opened in the report month (Table 2 New Opened for Issues) as the denominator.";

const severityTargets = [
  ["Sev 1", "6 Business Hours"],
  ["Sev 2", "2 Business Days"],
  ["Sev 3 - High", "4 Business Days"],
  ["Sev 3 - Medium", "6 Business Days"],
  ["Sev 4", "15 Business Days"],
];

const severityLabels = severityTargets.map(([severity]) => severity);
const severityStatusLabels = [...severityLabels].reverse();
const severityByValue = new Map([
  ...severityLabels.map((label) => [normalizeSeverity(label), label] as const),
  ["sev2", "Sev 2"],
  ["high", "Sev 3 - High"],
  ["medium", "Sev 3 - Medium"],
]);
export const archerCompanySeverityTitle = "Table 7 - Issues by Company and Severity";
export const archerCompanySeverityHeaders = ["Company", ...severityLabels, "Grand Total"];

const defectTypeLabels = [
  "01_Code/ Enhancement",
  "02_Configuration",
  "03_UI Improvement",
  "04_Security/ Authorization",
  "05_User's Enquiry",
  "06_Data Migration Issue",
  "07_System Interface",
  "08_Platform Limitation",
  "09_Duplicate Defect",
  "10_New Requirement",
  "11_Email Notification",
  "12_Data Issue",
  "13_Master Data Maintenance",
  "14_User Request",
  "16_User Access Issue",
  "17_Data Feed Fault Internal",
  "18_Data Feed Fault External",
];
const defectTypeByValue = new Map(defectTypeLabels.flatMap((label) => [
  [label.toLowerCase(), label] as const,
  [label.slice(0, 2), label] as const,
]));

const monthFormatter = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
const percentFormatter = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 2 });

export function formatArcherMonth(period: string) {
  return monthFormatter.format(new Date(`${period}-01T00:00:00Z`));
}

export function archerReportFilename(period: string) {
  return `Archer-Table-2-${period}`;
}

export function archerPeriodRows({ period, newOpened }: ArcherReport) {
  return [formatArcherMonth(period), "Total Number"].map((label) => ({ label, ...newOpened }));
}

export function archerPeriodRowValues(report: ArcherReport) {
  return archerPeriodRows(report).map((row) => [
    row.label, ...archerTableGroups.map(({ key }) => row[key].value),
  ]);
}

export function archerTableRows(report: ArcherReport) {
  return report.metrics.map((metric) => [
    metric.label,
    ...archerTableGroups.map(({ key }) => metric[key].value ?? archerUnverified),
  ]);
}

export function formatArcherPercent(share: number | null) {
  return share === null ? "-" : percentFormatter.format(share);
}

export function archerSlaRowCounts(row: ArcherSlaRow) {
  return [row.severity, row.target || "-", row.totalIssues, row.within.length, row.beyond.length];
}

type FormatShare = (share: number | null) => number | string;

function issueStatusValues(row: ArcherIssueStatusCounts, formatShare: FormatShare) {
  return [
    row.closed.length, formatShare(row.closedShare), row.carryForward.length, formatShare(row.carryForwardShare),
  ];
}

export function archerCompanyRowValues(row: ArcherCompanyRow, formatShare: FormatShare) {
  return [row.company, row.totalIssues, ...issueStatusValues(row, formatShare)];
}

export function archerCompanySeverityRowValues(row: ArcherCompanySeverityRow) {
  return [row.company, ...row.bySeverity.map((records) => records.length), row.total.length];
}

export function archerGroupedStatusRowValues(row: ArcherGroupedStatusRow, formatShare: FormatShare) {
  return [row.label, ...issueStatusValues(row, formatShare)];
}

function normalizeSeverity(value: string) {
  return value.replace(/\s*[-\u2010-\u2015\u2212]\s*/g, " - ").replace(/\s+/g, " ").trim().toLowerCase();
}

function issueSeverity({ severity }: ArcherRecord) {
  return severityByValue.get(normalizeSeverity(severity ?? ""));
}

function calculateSlaBySeverity(issues: ArcherRecord[], missingColumns: readonly string[]): ArcherSlaReport {
  if (missingColumns.length > 0) {
    return { rows: null, notes: [{ text: `Missing workbook columns for Table 3 (${missingColumns.join(", ")}).` }] };
  }

  const buckets = severityTargets.map<ArcherSlaBucket>(([severity, target]) => ({
    severity, target, within: [], beyond: [],
  }));
  const bySeverity = new Map(buckets.map((bucket) => [bucket.severity, bucket]));
  const unmatched: ArcherRecord[] = [];
  const unknown: ArcherRecord[] = [];

  for (const issue of issues) {
    const bucket = bySeverity.get(issueSeverity(issue) ?? "");
    if (!bucket) {
      unmatched.push(issue);
      continue;
    }
    const resolution = issue.slaResolution?.trim().toLowerCase();
    if (resolution === "within sla") {
      bucket.within.push(issue);
    } else {
      bucket.beyond.push(issue);
      if (resolution !== "beyond sla" && resolution !== "breached sla") unknown.push(issue);
    }
  }

  const grandTotal = {
    severity: "Grand Total",
    target: "",
    within: buckets.flatMap(({ within }) => within),
    beyond: buckets.flatMap(({ beyond }) => beyond),
  };
  const denominator = grandTotal.within.length + grandTotal.beyond.length;
  const rows = [...buckets, grandTotal].map((bucket) => ({
    ...bucket,
    totalIssues: bucket.within.length + bucket.beyond.length,
    withinShare: denominator === 0 ? null : bucket.within.length / denominator,
    beyondShare: denominator === 0 ? null : bucket.beyond.length / denominator,
  }));
  const notes: ArcherSlaReport["notes"] = [
    { text: "Each percentage uses the Grand Total of Total Issues across the five displayed severities as its denominator." },
    {
      text: `${unknown.length} ${unknown.length === 1 ? "issue has" : "issues have"} missing or unrecognized SLA Resolutions and ${unknown.length === 1 ? "is" : "are"} included in Beyond SLA (Total Issues minus Within SLA).`,
      evidence: unknown.length ? { title: "Missing or unrecognized SLA Resolutions", records: unknown } : undefined,
    },
  ];
  if (unmatched.length > 0) {
    notes.push({
      text: `${unmatched.length} ${unmatched.length === 1 ? "issue has" : "issues have"} unmatched severity and ${unmatched.length === 1 ? "is" : "are"} excluded from the Table 3 totals.`,
      evidence: { title: "Unmatched severity", records: unmatched },
    });
  }
  return { rows, notes };
}

function previousMonth(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return month === 1
    ? `${String(year - 1).padStart(4, "0")}-12`
    : `${year}-${String(month - 1).padStart(2, "0")}`;
}

function terminal(status: string, isCr: boolean): boolean {
  return isCr
    ? /^(18|21)_CR/i.test(status)
    : /^(Closed|07_Issue_Closed|08_Issue_Rejected)$/i.test(status);
}

function issueOutcome(issue: ArcherRecord) {
  return terminal(issue.status, false) ? "closed" : "carryForward";
}

function issueStatusCounts(records: ArcherIssueStatusRecords, denominator: number): ArcherIssueStatusCounts {
  return {
    ...records,
    closedShare: denominator === 0 ? null : records.closed.length / denominator,
    carryForwardShare: denominator === 0 ? null : records.carryForward.length / denominator,
  };
}

export function archerCompanyName({ company }: ArcherRecord) {
  return company?.trim() || "Unassigned";
}

function calculateIssuesByCompany(issues: ArcherRecord[], hasCompanyColumn: boolean): ArcherCompanyReport {
  if (!hasCompanyColumn) {
    return { rows: null, note: "Missing workbook column for Table 4 (Company)." };
  }

  const companies = new Map<string, ArcherIssueStatusRecords>();
  const grandTotal: ArcherIssueStatusRecords = { closed: [], carryForward: [] };

  for (const issue of issues) {
    const company = archerCompanyName(issue);
    let bucket = companies.get(company);
    if (!bucket) {
      bucket = { closed: [], carryForward: [] };
      companies.set(company, bucket);
    }
    const outcome = issueOutcome(issue);
    bucket[outcome].push(issue);
    grandTotal[outcome].push(issue);
  }

  function companyRow(company: string, records: ArcherIssueStatusRecords): ArcherCompanyRow {
    return {
      company,
      ...issueStatusCounts(records, issues.length),
      totalIssues: records.closed.length + records.carryForward.length,
    };
  }

  const rows = [...companies].sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(([company, records]) => companyRow(company, records));
  rows.push(companyRow("Grand Total", grandTotal));
  return { rows, note: issueStatusBasisNote };
}

function calculateIssuesByCompanyAndSeverity(
  issues: ArcherRecord[],
  hasCompanyColumn: boolean,
  hasSeverityColumn: boolean,
): ArcherCompanySeverityReport {
  const missing = [];
  if (!hasCompanyColumn) missing.push("Company");
  if (!hasSeverityColumn) missing.push("Severity");
  if (missing.length > 0) {
    return {
      rows: null,
      note: { text: `Missing workbook ${missing.length === 1 ? "column" : "columns"} for Table 7 (${missing.join(", ")}).` },
    };
  }

  const emptySeverityGroups = () => severityLabels.map<ArcherRecord[]>(() => []);
  const companies = new Map<string, ArcherRecord[][]>();
  const totalsBySeverity = emptySeverityGroups();
  const unmatched: ArcherRecord[] = [];

  for (const issue of issues) {
    const company = archerCompanyName(issue);
    let groups = companies.get(company);
    if (!groups) {
      groups = emptySeverityGroups();
      companies.set(company, groups);
    }
    const severityIndex = severityLabels.indexOf(issueSeverity(issue) ?? "");
    if (severityIndex === -1) {
      unmatched.push(issue);
      continue;
    }
    groups[severityIndex].push(issue);
    totalsBySeverity[severityIndex].push(issue);
  }

  const rows = [...companies].sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(([company, bySeverity]) => ({ company, bySeverity, total: bySeverity.flat() }));
  rows.push({ company: "Grand Total", bySeverity: totalsBySeverity, total: totalsBySeverity.flat() });
  return {
    rows,
    note: {
      text: `Table 7 counts only Issues with a matched severity. ${unmatched.length} ${unmatched.length === 1 ? "issue has" : "issues have"} unmatched severity (blank or unrecognized).`,
      evidence: unmatched.length ? { title: "Unmatched severity", records: unmatched } : undefined,
    },
  };
}

function groupIssueStatus(issues: ArcherRecord[], labels: string[], groupFor: (issue: ArcherRecord) => string | undefined) {
  const buckets = new Map(labels.map((label): [string, ArcherIssueStatusRecords] => [
    label, { closed: [], carryForward: [] },
  ]));
  const grandTotal: ArcherIssueStatusRecords = { closed: [], carryForward: [] };
  const unmatched: ArcherRecord[] = [];
  for (const issue of issues) {
    const bucket = buckets.get(groupFor(issue) ?? "");
    if (!bucket) {
      unmatched.push(issue);
      continue;
    }
    const outcome = issueOutcome(issue);
    bucket[outcome].push(issue);
    grandTotal[outcome].push(issue);
  }

  const rows = [...buckets, ["Grand Total", grandTotal] as const].map(([label, records]) => ({
    label, ...issueStatusCounts(records, issues.length),
  }));
  return { rows, unmatched };
}

function calculateIssueStatusBySeverity(issues: ArcherRecord[], hasSeverityColumn: boolean): ArcherGroupedStatusReport {
  if (!hasSeverityColumn) {
    return { ...severityStatusGrouping, rows: null, notes: [{ text: "Missing workbook column for Table 5 (Severity)." }] };
  }

  const { rows, unmatched } = groupIssueStatus(issues, severityStatusLabels, issueSeverity);
  return {
    ...severityStatusGrouping,
    rows,
    notes: [
      { text: issueStatusBasisNote },
      {
        text: `${unmatched.length} ${unmatched.length === 1 ? "issue has" : "issues have"} unmatched severity (blank or unrecognized). These issues count toward the percentage denominator and are excluded from the five severity rows and Grand Total.`,
        evidence: unmatched.length ? { title: "Unmatched severity", records: unmatched } : undefined,
      },
    ],
  };
}

function calculateIssueStatusByDefectType(issues: ArcherRecord[], hasDefectTypeColumn: boolean): ArcherGroupedStatusReport {
  if (!hasDefectTypeColumn) {
    return { ...defectTypeStatusGrouping, rows: null, notes: [{ text: "Missing workbook column for Table 6 (Defect Type)." }] };
  }

  const { rows, unmatched } = groupIssueStatus(issues, defectTypeLabels, ({ defectType }) => {
    const value = (defectType ?? "").trim().toLowerCase();
    // Only a complete label or standalone code identifies a single type.
    return defectTypeByValue.get(/^\d$/.test(value) ? value.padStart(2, "0") : value);
  });
  return {
    ...defectTypeStatusGrouping,
    rows,
    notes: [
      { text: issueStatusBasisNote },
      {
        text: `${unmatched.length} ${unmatched.length === 1 ? "issue needs" : "issues need"} Defect Type review (blank, unknown, ambiguous, or code 15). These issues count toward the percentage denominator and are excluded from the type rows and Grand Total.`,
        evidence: unmatched.length ? { title: "Defect Type review", records: unmatched } : undefined,
      },
    ],
  };
}

function count(added: ArcherRecord[], deducted: ArcherRecord[] = []): ArcherVerifiedCount {
  return { value: added.length - deducted.length, added, deducted };
}

function groupMetrics(
  prior: ArcherRecord[],
  newOpened: ArcherVerifiedCount,
  isCr: boolean,
  openingBacklogVerified: boolean,
) {
  const current = newOpened.added;
  const opening = prior.filter(({ status }) => !terminal(status, isCr));
  const closed = current.filter(({ status }) => terminal(status, isCr));
  const workload = [...opening, ...current];
  const unverified: ArcherCount = { value: null, added: [], deducted: [] };
  const closing = openingBacklogVerified ? count(workload, closed) : unverified;

  return [
    openingBacklogVerified ? count(opening) : unverified,
    newOpened,
    openingBacklogVerified ? count(workload) : unverified,
    count(closed),
    closing,
    closing,
  ];
}

export function isArcherCr({ status }: ArcherRecord) {
  return /CR/i.test(status);
}

export function calculateArcherReport(
  records: ArcherRecord[],
  period: string,
  missingSlaColumns: readonly string[] = [],
  hasCompanyColumn = records.some(({ company }) => company !== undefined),
  hasDefectTypeColumn = records.some(({ defectType }) => defectType !== undefined),
): ArcherReport {
  const priorPeriod = previousMonth(period);
  const prior = records.filter(({ creationDateTime }) => creationDateTime.slice(0, 7) === priorPeriod);
  const current = records.filter(({ creationDateTime }) => creationDateTime.slice(0, 7) === period);
  const openingBacklogVerified = prior.length > 0;
  const currentIssues = current.filter((record) => !isArcherCr(record));
  const newOpened = { issues: count(currentIssues), crs: count(current.filter(isArcherCr)) };
  const hasSeverityColumn = !missingSlaColumns.includes("Severity");
  const issues = groupMetrics(
    prior.filter((record) => !isArcherCr(record)),
    newOpened.issues,
    false,
    openingBacklogVerified,
  );
  const crs = groupMetrics(prior.filter(isArcherCr), newOpened.crs, true, openingBacklogVerified);
  const labels = [
    "Opening Backlog",
    "New Opened",
    "Total Workload",
    "Closed / Rejected",
    "Closing Backlog",
    "Carry Forward",
  ];

  return {
    period,
    priorPeriod,
    openingBacklogVerified,
    newOpened,
    metrics: labels.map((label, index) => ({ label, issues: issues[index], crs: crs[index] })),
    slaBySeverity: calculateSlaBySeverity(currentIssues, missingSlaColumns),
    issuesByCompany: calculateIssuesByCompany(currentIssues, hasCompanyColumn),
    issueStatusBySeverity: calculateIssueStatusBySeverity(currentIssues, hasSeverityColumn),
    issueStatusByDefectType: calculateIssueStatusByDefectType(currentIssues, hasDefectTypeColumn),
    issuesByCompanyAndSeverity: calculateIssuesByCompanyAndSeverity(currentIssues, hasCompanyColumn, hasSeverityColumn),
  };
}
