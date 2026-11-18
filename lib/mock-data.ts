/**
 * lib/mock-data.ts
 *
 * Generates a realistic 5,000-row consulting dataset as a TSV string.
 * No external dependencies — pure JS random generation.
 * Used for the stress-test button on the UI.
 */

const COMPANIES = [
  "SCB Group", "Bangkok Bank", "PTT Exploration", "Kasikorn Financial",
  "True Corporation", "Advanced Info", "Gulf Energy", "Banpu Public",
  "Central Retail", "CP All", "Minor International", "Osotspa",
  "Berli Jucker", "Thai Airways", "Eastern Water", "Ratch Group",
  "IRPC Public", "BTS Group", "MFC Asset", "Muangthai Capital",
];
const REGIONS = ["Bangkok", "Central", "North", "Northeast", "East", "South", "West"];
const CATEGORIES = ["Software", "Hardware", "Consulting", "Manufacturing", "Logistics",
  "Fintech", "Retail", "Healthcare", "Energy", "E-commerce", "Education", "Automotive"];
const STATUSES = ["Active", "Active", "Active", "Active", "Active", "Active",
  "Active", "Active", "Inactive", "Pending", "Review", "Suspended"]; // heavily skewed

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number, dp = 1): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(dp));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Generate a TSV string with 5,000 rows of mock consulting data */
export function generateMockDataTSV(rows = 5000): string {
  const headers = [
    "Company", "Region", "Category", "Month", "Monthly_Revenue",
    "Operating_Cost", "Gross_Profit", "Margin_Pct", "Headcount",
    "Customer_Count", "NPS_Score", "Status", "Remarks",
  ];

  const lines: string[] = [headers.join("\t")];

  const months = [
    "2024-01", "2024-02", "2024-03", "2024-04", "2024-05", "2024-06",
    "2024-07", "2024-08", "2024-09", "2024-10", "2024-11", "2024-12",
  ];

  for (let i = 0; i < rows; i++) {
    const company = pick(COMPANIES);
    const region = pick(REGIONS);
    const category = pick(CATEGORIES);
    const month = pick(months);
    const revenue = rand(200_000, 8_000_000);

    // Inject outliers: ~2% of rows have extreme values
    const isOutlier = Math.random() < 0.02;
    const cost = isOutlier
      ? rand(revenue * 1.1, revenue * 2.5)   // cost > revenue → loss outlier
      : rand(Math.floor(revenue * 0.4), Math.floor(revenue * 0.85));

    const grossProfit = revenue - cost;
    const marginPct = parseFloat(((grossProfit / revenue) * 100).toFixed(1));
    const headcount = rand(5, 500);
    const customerCount = rand(10, 2000);
    const nps = randFloat(-20, 80, 0);
    const status = pick(STATUSES);

    // Add some spike events in mid-year
    const hasRemark =
      isOutlier ||
      (month === "2024-07" && Math.random() < 0.15) ||
      (month === "2024-11" && Math.random() < 0.1);

    const remarks = hasRemark
      ? pick([
          "Cost spike due to system migration",
          "One-time restructuring charge",
          "New client onboarding delayed",
          "Revenue recognition timing shift",
          "Currency FX impact Q3",
          "Merger-related SG&A increase",
          "",
        ])
      : "";

    lines.push(
      [company, region, category, month, revenue, cost, grossProfit,
        marginPct, headcount, customerCount, nps, status, remarks]
        .join("\t")
    );
  }

  return lines.join("\n");
}

/** Returns the mock data as a File object (for testing FileDropzone path) */
export function generateMockDataFile(rows = 5000): File {
  const tsv = generateMockDataTSV(rows);
  const blob = new Blob([tsv], { type: "text/tab-separated-values" });
  return new File([blob], `mock_data_${rows}_rows.tsv`, { type: "text/csv" });
}
