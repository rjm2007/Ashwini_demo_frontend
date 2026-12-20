import {
  Area,
  AreaChart,
  CartesianGrid,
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
  "approved · 7d": "state-done", "rejected · 7d": "state-failed",
  covered: "state-done", "processing complete": "state-done", failed: "state-failed",
  "not covered": "state-failed", "possibly covered — needs review": "warning",
  "pending review": "info", "awaiting certification": "info",
  "we need more information": "state-idle", unknown: "state-idle",
};

export function Breakdown({ rows }: { rows: { name: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map(row => row.value));
  return <dl className="grid gap-4 px-5 pb-5 text-sm">
    {rows.map(row => <div key={row.name} className="flex flex-wrap gap-2 justify-between">
      <dt>{row.name}</dt>
      <dd className="tnum">{row.value.toLocaleString()}</dd>
      <div aria-hidden="true" className="w-full rounded-full h-2 bg-[var(--bg-raised)]">
        <div className="h-full rounded-full" style={{
          width: row.value * 100 / max + "%",
          background: "var(--" + (tones[row.name.toLowerCase()] || "cat-coverage") + ")",
        }} />
      </div>
    </div>)}
  </dl>;
}
