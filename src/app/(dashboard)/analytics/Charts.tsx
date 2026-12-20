import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const tooltipStyle = {
  background: "var(--bg-raised)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--text-secondary)",
};

type Daily = { day: string; label: string; usd: number };
export function Spending({ daily, formatUsd }: { daily: Daily[]; formatUsd: (v: number) => string }) {
  return (
          <div style={{ height: 220, padding: "8px 12px 12px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart accessibilityLayer data={daily} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--text-muted)" }} minTickGap={30} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
                <YAxis tick={{ fontSize: 12, fill: "var(--text-muted)" }} tickFormatter={(v) => formatUsd(Number(v))} width={80} tickLine={false} axisLine={false} />
                <Tooltip isAnimationActive={false}
                  cursor={{ stroke: "var(--border-strong)" }}
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: "var(--text-primary)" }}
                  formatter={(v: any) => [formatUsd(Number(v)), "Cost"]}
                />
                <defs><linearGradient id="daily-cost" x2="0" y2="1">
                  <stop stopColor="var(--accent)" stopOpacity={.35} />
                  <stop offset="1" stopColor="var(--accent)" stopOpacity={0} />
                </linearGradient></defs>
                <Area isAnimationActive={false} dataKey="usd" stroke="var(--accent)" strokeWidth={2}
                  dot={daily.length === 1} fill="url(#daily-cost)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
  );
}

const tones: Record<string, string> = {
  covered: "state-done", "processing complete": "state-done", failed: "state-failed",
  "not covered": "state-failed", "possibly covered — needs review": "warning",
  "pending review": "info", "awaiting certification": "info",
  "we need more information": "state-idle", unknown: "state-idle",
  "no matching clause found": "state-idle", "less than a day": "state-done",
  "1 to 3 days": "warning", "more than 3 days": "state-failed",
};

export function Breakdown({ rows, total }: { total?: number; rows: { name: string; value: number; note?: string }[] }) {
  const max = Math.max(1, total ?? 0, ...rows.map(row => row.value));
  return <dl className="grid gap-4 px-5 pb-5 text-sm">
    {rows.map(row => <div key={row.name} className="flex flex-wrap gap-2 justify-between">
      <dt>{row.name}</dt>
      <dd className="tnum">{row.value.toLocaleString()}{row.note && <span style={{ color: "var(--text-muted)" }}> · {row.note}</span>}</dd>
      <div aria-hidden="true" className="w-full rounded-full h-2 bg-[var(--bg-raised)]">
        <div className="h-full rounded-full" style={{
          width: row.value * 100 / max + "%",
          background: "var(--" + (tones[row.name.toLowerCase()] || "cat-coverage") + ")",
        }} />
      </div>
    </div>)}
  </dl>;
}

const axisTick = { fontSize: 12, fill: "var(--text-muted)" };
const legendStyle = { fontSize: 12, color: "var(--text-secondary)" };

/** Grouped bars, one group per x value. Used for weekly review decisions. */
export function GroupedBars({ data, xKey, series }: {
  data: Record<string, string | number>[];
  xKey: string;
  series: { key: string; name: string; color: string }[];
}) {
  return (
    <div style={{ height: 230, padding: "8px 12px 12px" }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart accessibilityLayer data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={xKey} tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
          <YAxis tick={axisTick} allowDecimals={false} width={36} tickLine={false} axisLine={false} />
          <Tooltip isAnimationActive={false} cursor={{ fill: "var(--bg-raised)" }} contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--text-primary)" }} />
          <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={8} />
          {series.map(s => (
            <Bar key={s.key} isAnimationActive={false} dataKey={s.key} name={s.name} fill={s.color}
              radius={[4, 4, 0, 0]} maxBarSize={28} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Two daily counts as lines (defects created, chat questions). */
export function UsageTrend({ data }: { data: { label: string; defects: number; questions: number }[] }) {
  return (
    <div style={{ height: 230, padding: "8px 12px 12px" }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart accessibilityLayer data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} minTickGap={30} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
          <YAxis tick={axisTick} allowDecimals={false} width={36} tickLine={false} axisLine={false} />
          <Tooltip isAnimationActive={false} cursor={{ stroke: "var(--border-strong)" }} contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--text-primary)" }} />
          <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={8} />
          <Bar isAnimationActive={false} dataKey="defects" name="Defects created" fill="var(--accent)"
            radius={[3, 3, 0, 0]} maxBarSize={14} />
          <Line isAnimationActive={false} dataKey="questions" name="Chat questions" stroke="var(--cat-claims)"
            strokeWidth={2} dot={false} type="monotone" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Warranties added per month (bars) and the running library size (line). */
export function LibraryGrowth({ data }: { data: { label: string; added: number; total: number }[] }) {
  return (
    <div style={{ height: 230, padding: "8px 12px 12px" }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart accessibilityLayer data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
          <YAxis tick={axisTick} allowDecimals={false} width={36} tickLine={false} axisLine={false} />
          <Tooltip isAnimationActive={false} cursor={{ fill: "var(--bg-raised)" }} contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--text-primary)" }} />
          <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={8} />
          <Bar isAnimationActive={false} dataKey="added" name="Added that month" fill="var(--state-done)"
            radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Line isAnimationActive={false} dataKey="total" name="Library size" stroke="var(--accent)"
            strokeWidth={2} dot={false} type="monotone" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
