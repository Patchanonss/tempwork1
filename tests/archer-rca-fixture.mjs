import { createArcherFixture } from "./archer-fixture.mjs";

const headers = [
  "TrackingID", "Creation Date/Time", "Status", "Company", "Severity", "Defect Type",
  "SLA Resolutions", "Defect Description", "Immediate Resolutions", "Long Term Resolutions", "Notes",
];

const rows = [
  ["WF-01", "2026-04-02", "07_Issue_Closed", "Entity A", "Sev 2", "02_Configuration", "Beyond SLA",
    "Submitting at Pending Manager Review leaves the record in the same stage.",
    "Support moved the record to the next stage manually.", "", "Logs and workflow rule version were not recorded."],
  ["WF-02", "2026-04-04", "Closed", "Entity B", "Sev 3 - High", "02_Configuration", "Beyond SLA",
    "The record could not advance beyond Pending Manager Review.",
    "Support manually updated the record to the next stage.", "Proposed: review workflow configuration.", ""],
  ["WF-03", "2026-04-07", "02_Issue_In_Progress", "Entity A", "Sev 3 - Medium", "02_Configuration", "Within SLA",
    "The request remains stuck at Pending Manager Review after submission.",
    "", "", "The issue is still under investigation."],
  ["FEED-01", "2026-04-08", "07_Issue_Closed", "Entity B", "Sev 2", "18_Data Feed Fault External", "Within SLA",
    "The daily feed failed validation immediately after a sender configuration change.",
    "The sender restored the agreed date format and replayed the file successfully.",
    "Proposed: add a date-format contract check before sender changes go live.",
    "AMS verified that the sender supplied YYYYMMDD, the interface expected YYYY-MM-DD, and replay with the agreed format passed."],
  ["REQ-01", "2026-04-10", "07_Issue_Closed", "Entity A", "Sev 4", "14_User Request", "Within SLA",
    "The user requested correction of the business category selected in an existing record.",
    "The authorised data owner corrected the category.", "",
    "AMS assessment: user-requested data correction. No system defect was evidenced."],
  ["SLA-01", "2026-04-13", "07_Issue_Closed", "Entity A", "Sev 3 - High", "11_Email Notification", "Beyond SLA",
    "A notification was delayed.", "Support resent the notification.", "",
    "The assignment history shows the ticket spent two business days without an assignee before work began. The cause of the notification delay was not documented."],
  ["SLA-02", "2026-04-15", "01_Issue_Open", "Entity B", "Sev 3 - Medium", "12_Data Issue", "Beyond SLA",
    "Values in a report do not match the submitted figures.", "", "",
    "The SLA outcome is recorded. Assignment history and the reason for the delay are unavailable."],
  ["SLA-03", "2026-04-16", "02_Issue_In_Progress", "Entity B", "Sev 4", "03_UI Improvement", "",
    "The display label is difficult to read.", "", "", "The resolution SLA field is blank."],
  ["CR-01", "2026-04-19", "10_CR_Open", "Entity C", "Sev 4", "15_Change Request", "",
    "Change request: add another transition at Pending Manager Review.", "", "", ""],
  ["MAR-01", "2026-03-25", "07_Issue_Closed", "Entity C", "Sev 3 - High", "02_Configuration", "Beyond SLA",
    "The request did not advance from Pending Manager Review.",
    "Support moved the record manually.", "", ""],
];

export const rcaOracle = {
  period: "2026-04",
  eligibleIssueIds: ["WF-01", "WF-02", "WF-03", "FEED-01", "REQ-01", "SLA-01", "SLA-02", "SLA-03"],
  excludedIds: ["CR-01", "MAR-01"],
  workflow: {
    issueIds: ["WF-01", "WF-02", "WF-03"],
    distinctCompanies: 2,
    documentedManualWorkaroundIds: ["WF-01", "WF-02"],
    causeStatus: "Hypothesis",
  },
  feedFormat: { issueId: "FEED-01", causeStatus: "Documented cause" },
  slaDelay: { documentedWaitId: "SLA-01", businessDaysUnassigned: 2, unknownDelayId: "SLA-02" },
  noSystemDefectEvidencedId: "REQ-01",
  blankResolutionSlaId: "SLA-03",
};

export function createArcherRcaFixture() {
  return createArcherFixture({ rows, headers });
}
