import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { dashboardSeverityLabels, type ArcherDashboardData, type DashboardInsight } from "@/lib/archer-dashboard";

const blue = "#3b5fce";
const teal = "#087f79";
const orange = "#aa4b16";
const quiet = "#52627a";
const grid = "grid gap-3 md:grid-cols-12";
const wide = "md:col-span-8";
const narrow = "md:col-span-4";
const half = "md:col-span-6";

function Panel({ title, subtitle, size, children }: {
  title: string;
  subtitle?: string;
  size: string;
  children: ReactNode;
}) {
  return <section className={`flex min-w-0 flex-col rounded-xl border border-[#dce5f0] bg-white p-4 ${size}`}>
    <h3 className="text-xl leading-tight font-bold tracking-tight">{title}</h3>
    {subtitle && <p className="mt-1 text-sm text-[#52627a]">{subtitle}</p>}
    {children}
  </section>;
}

function Sheet({ title, period, insight, expandedInsight, children }: {
  title: string;
  period: string;
  insight?: DashboardInsight;
  expandedInsight?: boolean;
  children: ReactNode;
}) {
  const heading = useId();
  return <section aria-labelledby={heading} data-expanded-insight={expandedInsight || undefined} className="space-y-3 border-b border-[#cad7e8] pb-5 last:border-0 last:pb-0">
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <h2 id={heading} className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
      <p className="text-sm text-[#52627a]">{period}</p>
    </header>
    {children}
    {insight && <aside className="rounded-lg border-l-4 border-[#bf5e33] bg-[#ffeddf] px-4 py-3 text-[#492719] in-[[data-expanded-insight]]:px-5 in-[[data-expanded-insight]]:py-5">
      <h3 className="font-bold text-[#823b23]">{insight.title}</h3>
      {insight.table2Summary && <p className="mt-1 text-sm font-semibold">{insight.table2Summary}</p>}
      {insight.observation && <p className="mt-1 max-w-[90ch] font-semibold [overflow-wrap:anywhere] in-[[data-expanded-insight]]:text-lg">{insight.observation}</p>}
    </aside>}
  </section>;
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#52627a]">
    {items.map(({ label, color }) => <li key={label} className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="size-2.5 rounded-xs" style={{ backgroundColor: color }} />{label}
    </li>)}
  </ul>;
}

type ChartSeries = { label: string; color: string; values: number[] };

function Chart({ labels, series, line = false, captions, wrapLabels = false }: {
  labels: string[];
  series: ChartSeries[];
  line?: boolean;
  captions?: string[];
  wrapLabels?: boolean;
}) {
  const chart = useRef<SVGSVGElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const hasData = labels.length > 0;

  useEffect(() => {
    if (!hasData || !chart.current) return;
    const observer = new ResizeObserver(([entry]) => setMeasuredWidth(entry.contentRect.width));
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, [hasData]);

  if (!hasData) return <p className="mt-4 text-sm text-[#52627a]">No data available.</p>;

  const width = Math.max(225, measuredWidth || (line ? 620 : 440));
  const plotHeight = line ? 216 : 141;
  const left = 44;
  const right = width - 8;
  const top = 16;
  const bottom = plotHeight - 34;
  const maxValue = Math.max(0, ...series.flatMap(({ values }) => values));
  const step = Math.max(1, Math.ceil(maxValue / 3));
  const span = (right - left) / labels.length;
  const x = (index: number) => left + span * (index + 0.5);
  const y = (value: number) => bottom - value / (step * 3) * (bottom - top);
  const barWidth = Math.min(28, span / (series.length + 1));
  const labelLength = Math.max(3, Math.floor((span - 4) / 6));
  const labelPattern = wrapLabels ? new RegExp(`.{1,${labelLength}}(?:\\s+|$)|.{1,${labelLength}}`, "gu") : null;
  const labelLines = labels.map((label) => labelPattern
    ? (label.match(labelPattern) ?? []).map((part) => part.trim()).filter(Boolean)
    : [label]);
  const showLabelKey = wrapLabels && (span < 53 || labelLines.some((lines) => lines.length > 3));
  const height = plotHeight + (wrapLabels && !showLabelKey ? 24 : 0);
  const description = labels.map((label, index) => [
    label, ...series.map(({ label: name, values }) => `${name}: ${captions?.[index] ?? values[index]}`),
  ].join(", ")).join(". ");

  const plot = <svg ref={chart} role="img" aria-label={description} height={height} viewBox={`0 0 ${width} ${height}`} className="mt-2 block w-full tabular-nums">
    {[0, 1, 2, 3].map((index) => <g key={index}>
      <line x1={left} x2={right} y1={y(index * step)} y2={y(index * step)} stroke="#dce5f0" />
      <text x={left - 7} y={y(index * step) + 4} textAnchor="end" fontSize="11" fill={quiet}>{index * step}</text>
    </g>)}
    {series.map(({ label, color, values }, seriesIndex) => <g key={label}>
      {line && <polyline points={values.map((value, index) => `${x(index)},${y(value)}`).join(" ")} fill="none" stroke={color} strokeWidth="2.2" />}
      {values.map((value, index) => {
        const center = x(index) + (line ? 0 : (seriesIndex - (series.length - 1) / 2) * barWidth);
        return <g key={index}>
          {line ? <circle cx={center} cy={y(value)} r="3" fill={color} />
            : <rect x={center - barWidth * 0.44} y={y(value)} width={barWidth * 0.88} height={bottom - y(value)} fill={color} />}
          {(captions || (value > 0 && (!line || seriesIndex === 0 || value !== series[0].values[index]))) &&
            <text x={center} y={y(value) - (line && seriesIndex > 0 ? 15 : 5)} textAnchor="middle" fontSize="11" fill={color}>
              {captions?.[index] ?? value}
            </text>}
        </g>;
      })}
    </g>)}
    {labels.map((label, index) => {
      const lines = showLabelKey ? [String(index + 1)] : labelLines[index];
      return <text key={label} x={x(index)} y={bottom + 16} textAnchor="middle" fontSize="11" fill={quiet}>
        <title>{label}</title>
        {lines.map((part, row) => <tspan key={row} x={x(index)} dy={row ? 12 : 0}>
          {!showLabelKey && part.length > labelLength ? part.slice(0, labelLength - 1) + "…" : part}
        </tspan>)}
      </text>;
    })}
  </svg>;

  return <>
    {plot}
    {showLabelKey && <ol aria-label="Chart category labels" className="mt-1 list-decimal space-y-1 ps-6 text-xs text-[#52627a] marker:tabular-nums">
      {labels.map((label) => <li key={label} className="[overflow-wrap:anywhere]">{label}</li>)}
    </ol>}
  </>;
}

function Ranking({ entries, empty }: { entries: ArcherDashboardData["entities"]; empty: string }) {
  if (!entries.length) return <p className="mt-3 text-sm text-[#52627a]">{empty}</p>;

  return <div className="overflow-x-auto">
    <div style={entries.length > 5 ? { minWidth: 52 + entries.length * 43 } : undefined}>
      <Chart wrapLabels labels={entries.map(({ label }) => label)}
        series={[{ label: "Issues", color: blue, values: entries.map(({ count }) => count) }]} />
    </div>
  </div>;
}

function SlaOutcome({ sla, note }: { sla: ArcherDashboardData["sla"]; note: string }) {
  if (!sla) return <p className="mt-3 text-sm text-[#52627a]">{note}</p>;

  const beyondPercent = sla.total ? sla.beyond / sla.total * 100 : 0;
  const gradient = sla.total ? `conic-gradient(#cc6129 ${beyondPercent}%, #087f79 0)` : "#dce5f0";

  return <>
    <div className="my-5 grid flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
      <div className="grid size-24 place-items-center rounded-full sm:size-28" style={{ background: gradient }}>
        <div aria-hidden="true" className="flex size-[76%] flex-col items-center justify-center gap-1 rounded-full bg-white">
          <strong className="text-xl leading-none tracking-tight">{sla.total ? `${Math.round(beyondPercent)}%` : "N/A"}</strong>
          <span className="text-[10px] font-medium leading-none text-[#52627a]">Beyond SLA</span>
        </div>
      </div>
      <dl className="space-y-2 text-sm tabular-nums">
        {([["Beyond SLA", sla.beyond], ["Within SLA", sla.within], ["Unclassified", sla.unclassified]] as const).map(([label, value], index) =>
          <div className="flex flex-wrap justify-between gap-x-2" key={label}>
            <dt className={index === 0 ? "text-[#984016]" : "text-[#52627a]"}>{label}</dt><dd className="font-bold">{value}</dd>
          </div>
        )}
      </dl>
    </div>
    <p className="text-sm text-[#52627a]">{note}</p>
  </>;
}

function Heatmap({ rows }: { rows: ArcherDashboardData["heatmap"] }) {
  if (!rows.length) return <p className="mt-3 text-sm text-[#52627a]">No company and severity data available.</p>;

  const maxCount = Math.max(1, ...rows.flatMap(({ counts }) => counts));
  return <div className="mt-2 overflow-x-auto">
    <table aria-label="Company × Severity" className="w-full min-w-80 border-separate border-spacing-1 text-center text-sm tabular-nums">
      <thead><tr className="text-[#52627a]"><th scope="col" className="text-left">Company</th>
        {dashboardSeverityLabels.map((label) => <th scope="col" key={label}>{label}</th>)}
      </tr></thead>
      <tbody>{rows.map(({ label, counts }) => <tr key={label}>
        <th scope="row" className="w-1/4 text-left [overflow-wrap:anywhere]">{label}</th>
        {counts.map((count, index) => <td key={dashboardSeverityLabels[index]} className="rounded px-1 py-1 font-semibold text-[#183964]"
          style={{ backgroundColor: count ? `hsl(214 76% ${92 - 17 * count / maxCount}%)` : "#f0f4fa" }}>{count}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function DefectTable({ rows }: { rows: ArcherDashboardData["defects"] }) {
  const closedTotal = rows.reduce((sum, row) => sum + row.closed, 0);
  const carryTotal = rows.reduce((sum, row) => sum + row.carry, 0);
  const cells = (closed: number, carry: number) => [closed + carry, closed, carry].map((count, index) =>
    <td key={index} className="px-2 py-1.5 text-right tabular-nums">{count}</td>
  );

  return <div className="mt-2 overflow-x-auto">
    <table aria-label="Issue status by defect type" className="w-full min-w-88 text-sm">
      <thead><tr className="border-b border-[#dce5f0] text-[#52627a]">
        {["Defect type", "New", "Closed / Rejected", "Carry Forward"].map((label, index) =>
          <th key={label} scope="col" className={`px-2 py-2 ${index === 0 ? "text-left" : "text-right"}`}>{label}</th>)}
      </tr></thead>
      <tbody>{rows.map(({ label, closed, carry }) => <tr key={label} className="border-b border-[#dce5f0]">
        <th scope="row" className="px-2 py-1.5 text-left font-semibold">{label}</th>{cells(closed, carry)}
      </tr>)}</tbody>
      <tfoot><tr className="font-bold">
        <th scope="row" className="px-2 py-1.5 text-left">Total classified</th>{cells(closedTotal, carryTotal)}
      </tr></tfoot>
    </table>
  </div>;
}

export function ArcherDashboard({ data, metricDetails, evidence }: {
  data: ArcherDashboardData;
  metricDetails: (label: string) => ReactNode;
  evidence: ReactNode;
}) {
  const companies = [...data.companies].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const plottedCompanies = companies.length > 7 ? companies.slice(0, 7) : data.companies;
  const trendSeries = [
    { label: "Issues", color: blue, values: data.trend.map((month) => month.issues) },
    { label: "CRs", color: teal, values: data.trend.map((month) => month.crs) },
  ];
  const severitySeries = [
    { label: "Closed / Rejected", color: teal, values: data.severity.map((row) => row.closed) },
    { label: "Carry Forward", color: blue, values: data.severity.map((row) => row.carry) },
  ];

  return <div className="space-y-5 rounded-xl bg-[#edf2f8] p-3 text-[#17243b] sm:p-5">
    <Sheet title="Monthly operations dashboard" period={data.period} insight={data.insights?.[0]}>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {data.kpis.map(({ label, total }) => <div key={label} role="group" aria-label={label} className="rounded-xl border border-[#dce5f0] bg-white p-3 last:border-[#bdcff7] last:bg-[#dce7ff] sm:p-4">
          <dt className="font-bold text-[#344866] sm:text-lg">{label}</dt>
          <dd>
            <strong className={`my-1 block leading-tight font-extrabold tracking-tight tabular-nums ${total === "Unverified" ? "text-lg" : "text-3xl"}`}>{total}</strong>
            {metricDetails(label)}
          </dd>
        </div>)}
      </dl>
      {evidence}
      <div className={grid}>
        <Panel size={wide} title="New work over time" subtitle="New Opened per month">
          <Legend items={trendSeries} /><Chart line labels={data.trend.map((month) => month.label)} series={trendSeries} />
        </Panel>
        <Panel size={narrow} title="SLA outcomes" subtitle="New Issues with matched severity">
          <SlaOutcome sla={data.sla} note={data.slaNote} />
        </Panel>
        <Panel size={half} title="Top 3 Entities" subtitle="New Issues opened in the selected month">
          <Ranking entries={data.entities} empty="No new Issues by entity." />
          {data.entityTie && <p className="mt-2 text-sm text-[#52627a]">Includes entities tied at the cutoff.</p>}
        </Panel>
        <Panel size={half} title="Top 5 Defect Types" subtitle="Among new Issues carried forward">
          <Ranking entries={data.topDefects} empty="No classified defects carried forward." />
        </Panel>
      </div>
    </Sheet>
    <Sheet expandedInsight title="SLA, company & severity" period={data.period} insight={data.insights?.[1]}>
      <div className={grid}>
        <Panel size={half} title="SLA by severity" subtitle="Beyond SLA out of new Issues with matched severity">
          <Chart labels={data.slaRows.map((row) => row.label)}
            series={[{ label: "Beyond SLA", color: orange, values: data.slaRows.map((row) => row.count) }]}
            captions={data.slaRows.map((row) => row.total ? `${row.count} / ${row.total}` : "—")} />
        </Panel>
        <Panel size={half} title="Issues by company" subtitle={companies.length > 7 ? "Top 7 by new Issues. See company details below for all entities." : "New Issues opened in the selected month"}>
          <Chart labels={plottedCompanies.map((row) => row.label)}
            series={[{ label: "New Issues", color: blue, values: plottedCompanies.map((row) => row.count) }]} />
        </Panel>
        <Panel size={half} title="Status by severity" subtitle="New Issues, by severity and status">
          <Legend items={severitySeries} /><Chart labels={data.severity.map((row) => row.label)} series={severitySeries} />
        </Panel>
        <Panel size={half} title="Company × Severity" subtitle="New Issues with matched severity"><Heatmap rows={data.heatmap} /></Panel>
      </div>
    </Sheet>
    <Sheet expandedInsight title="Defect types & root cause" period={data.period} insight={data.insights?.[2]}>
      <div className={grid}>
        <Panel size={wide} title="Issue status by defect type" subtitle="New Issues opened in the selected month, by recorded type and outcome">
          {data.defects.length > 0 && <DefectTable rows={data.defects} />}
          <p className="mt-3 text-sm text-[#52627a]">{data.defectNote}</p>
        </Panel>
        <Panel size={narrow} title="Root Cause Analysis">
          <p className="mt-3 text-sm font-semibold text-[#52627a]">Source RCA pending validation.</p>
          <p className="mt-2 text-sm text-[#52627a]">Recorded defect types describe how Issues were categorized. Confirm root causes against reviewed case evidence.</p>
        </Panel>
      </div>
    </Sheet>
  </div>;
}
