/* Admin-only sections: is the product working, and what does it cost. */
import dynamic from "next/dynamic";
import { decision } from "@/components/defect/Decision";
import type { CostStats, DocumentStats, LibraryStats, PipelineStats, UsageStats } from "./types";
import {
  Card, ChartLoading, Empty, FailureList, HBar, Kpi, KpiRow, SectionTitle, Table,
  countLabel, entries, fmtInt, fmtPct, fmtSeconds, formatUsd, label,
} from "./Blocks";

const Spending = dynamic(() => import("./Charts").then(m => m.Spending), { loading: ChartLoading });
const UsageTrend = dynamic(() => import("./Charts").then(m => m.UsageTrend), { loading: ChartLoading });
const LibraryGrowth = dynamic(() => import("./Charts").then(m => m.LibraryGrowth), { loading: ChartLoading });

const dayLabel = (key: string) =>
  new Date(`${key}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Last 30 calendar days, missing days filled with zero so the chart has no gaps. */
function last30Keys(): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }
  return out;
}

/* ─── Usage ─── */

export function UsageSection({ usage }: { usage: UsageStats }) {
  const byDay = new Map((usage.daily || []).map((d) => [String(d.day).slice(0, 10), d]));
  const trend = last30Keys().map((key) => ({
    label: dayLabel(key),
    defects: byDay.get(key)?.defects ?? 0,
    questions: byDay.get(key)?.questions ?? 0,
  }));
  const hasTrend = trend.some((d) => d.defects + d.questions > 0);
  const v = usage.verdicts;
  const verdictRows = v
    ? [
      { name: decision("COVERED").label, value: v.covered },
      { name: decision("POSSIBLY_COVERED").label, value: v.possiblyCovered },
      { name: decision("NOT_COVERED").label, value: v.notCovered },
      { name: decision("INFORMATION_ONLY").label, value: v.informationOnly },
      { name: "No matching clause found", value: v.noMatch },
    ].filter((r) => r.value > 0)
    : [];
  const share = (n: number) => (v?.total ? `${Math.round((n * 100) / v.total)}%` : undefined);

  return (
    <>
      <SectionTitle>Account activity</SectionTitle>
      <KpiRow>
        <Kpi label="Active drivers · last 7 days" value={fmtInt(usage.activeDrivers7d)}
          note={`${fmtInt(usage.activeDrivers30d)} in the last 30 days`} />
        <Kpi label="Defects created" value={fmtInt(usage.defects)} note={`${fmtInt(usage.defects7d)} in the last 7 days`} />
        <Kpi label="Chat questions" value={fmtInt(usage.chatQuestions)} note={`${fmtInt(usage.chatQuestions7d)} in the last 7 days`} />
        <Kpi label="Driver accounts" value={fmtInt(usage.usersByRole?.user)}
          note={`${countLabel(usage.usersByRole?.reviewer, "reviewer")} · ${countLabel(usage.usersByRole?.admin, "admin")}`} />
      </KpiRow>

      <Card title="Daily activity · last 30 days">
        {hasTrend ? <UsageTrend data={trend} /> : <Empty>No driver activity in the last 30 days.</Empty>}
      </Card>

      <SectionTitle>Defect outcomes · all time</SectionTitle>
      <KpiRow>
        <Kpi label="Defects answered" value={fmtInt(v?.total)} />
        <Kpi label="Possibly covered" value={fmtPct(v?.needsReviewRate)} tone={(v?.needsReviewRate ?? 0) > 0.25 ? "warn" : undefined}
          note={countLabel(v?.possiblyCovered, "defect")} />
        <Kpi label="Missing information" value={fmtPct(v?.missingInfoRate)} tone={(v?.missingInfoRate ?? 0) > 0.25 ? "warn" : undefined}
          note={countLabel(v?.informationOnly, "defect")} />
        <Kpi label="No matching clause" value={fmtInt(v?.noMatch)}
          note="Answer did not point to a warranty clause" />
      </KpiRow>
      <Card title="Defects by verdict">
        <HBar total={v?.total} rows={verdictRows.map((r) => ({ ...r, note: share(r.value) }))} empty="No defects reported yet." />
      </Card>
    </>
  );
}

/* ─── Pipeline health ─── */

export function PipelineSection({ pipeline }: { pipeline: PipelineStats }) {
  const p = pipeline.last30d;
  return (
    <>
      <SectionTitle>
        Processing · last 30 days
      </SectionTitle>
      <KpiRow>
        <Kpi label="Read successfully" value={fmtPct(p.successRate)}
          tone={p.successRate == null ? undefined : p.successRate >= 0.95 ? "good" : p.successRate >= 0.8 ? "warn" : "bad"}
          note={`${fmtInt(p.succeeded)} succeeded · ${fmtInt(p.failed)} failed${p.inProgress ? ` · ${fmtInt(p.inProgress)} in progress` : ""}`} />
        <Kpi label="Median time to read an upload" value={fmtSeconds(pipeline.act1MedianSeconds)}
          note={pipeline.act1Runs ? `${countLabel(pipeline.act1Runs, "upload")} (before review)` : "No uploads yet"} />
        <Kpi label="Median time to prepare a warranty" value={fmtSeconds(pipeline.act2MedianSeconds)}
          note={pipeline.act2Runs ? `${countLabel(pipeline.act2Runs, "warranty", "warranties")} (after sign-off)` : "Nothing certified yet"} />
      </KpiRow>
      <Card title="Recent processing failures" hint="Includes rejected and deleted documents.">
        <FailureList rows={pipeline.recentFailures || []} empty="No processing failures in the last 30 days." />
      </Card>
    </>
  );
}

/* ─── Library ─── */

export function LibrarySection({ library }: { library: LibraryStats }) {
  const months = (library.byMonth || []).map((m) => ({
    label: new Date(`${m.month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
    added: m.added,
    total: m.total,
  }));
  const hasMonths = months.some((m) => m.added > 0);
  const makes = (library.byMake || []).map((m) => ({ name: m.make || "Unknown", value: Number(m.count) || 0 }));
  return (
    <>
      <SectionTitle>Regular warranties in the library</SectionTitle>
      <KpiRow>
        <Kpi label="Certified warranties" value={fmtInt(library.certified)} tone="good" />
        <Kpi label="Ready for drivers" value={fmtInt(library.usable)}
          note={library.certified > library.usable ? `${fmtInt(library.certified - library.usable)} still being prepared` : undefined} />
      </KpiRow>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Library growth · last 12 months">
          {hasMonths ? <LibraryGrowth data={months} /> : <Empty>No warranties signed off in the last 12 months.</Empty>}
        </Card>
        <Card title="Certified warranties by make">
          <HBar rows={makes} empty="No certified warranties yet." />
        </Card>
      </div>
    </>
  );
}

/* ─── Documents (all uploads) ─── */

export function DocumentsSection({ docs }: { docs: DocumentStats }) {
  const repo = entries(docs.byRepository);
  const status = entries(docs.byProcessingStatus);
  const makes = (docs.byMake || [])
    .map((m) => ({ name: m.make || "Unknown", value: Number(m.count) || 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);

  return (
    <>
      <SectionTitle>{docs.extendedPrivate == null ? "All uploads" : "Regular warranty uploads"}</SectionTitle>
      <KpiRow>
        <Kpi label="Documents" value={fmtInt(docs.total)} />
        {repo.slice(0, 4).map((r) => (
          <Kpi key={r.name} label={r.name} value={fmtInt(r.value)} />
        ))}
        <Kpi label="Failed · last 7 days" value={fmtInt(docs.failedLast7d)} tone={docs.failedLast7d > 0 ? "bad" : undefined} />
      </KpiRow>
      {docs.extendedPrivate != null && (
        <p className="text-sm text-[var(--text-secondary)]">
          Drivers' private Extended plans: <strong>{fmtInt(docs.extendedPrivate)}</strong> (not reviewed)
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="By processing status">
          <HBar rows={status} empty="No documents yet." />
        </Card>
        <Card title="By make">
          <HBar rows={makes} empty="No vehicle makes extracted yet." />
        </Card>
      </div>
    </>
  );
}

/* ─── Cost ─── */

export function CostSection({ cost }: { cost: CostStats }) {
  const byDay = new Map((cost.daily || []).map((d) => [String(d.day).slice(0, 10), Number(d.usd) || 0]));
  const daily = last30Keys().map((key) => ({ day: key, label: dayLabel(key), usd: byDay.get(key) ?? 0 }));
  const hasDaily = daily.some((d) => d.usd > 0);
  const byStage = [...(cost.byStage || [])].sort((a, b) => b.usd - a.usd);
  const byModel = [...(cost.byModel || [])].sort((a, b) => b.usd - a.usd);

  return (
    <>
      <SectionTitle>Model costs</SectionTitle>
      <KpiRow>
        <Kpi label="Today" value={formatUsd(cost.todayUsd)} />
        <Kpi label="This month" value={formatUsd(cost.monthUsd)} />
        <Kpi label="Projected month total" value={formatUsd(cost.projectedMonthUsd)}
          note="If spending continues at this month's pace" tone="pending" />
        <Kpi label="All time" value={formatUsd(cost.allTimeUsd)} />
      </KpiRow>
      <KpiRow>
        <Kpi label="Per driver answer" value={formatUsd(cost.perAnswerUsd)}
          note={`Estimate · ${countLabel(cost.answers30d, "answer")} in 30 days`} />
        <Kpi label="Per warranty processed" value={formatUsd(cost.perProcessedDocumentUsd)}
          note="Reading and indexing · 30-day estimate" />
        <Kpi label="Avg / question (all time)" value={formatUsd(cost.avgPerQuestionUsd)} />
        <Kpi label="Avg / document (all time)" value={formatUsd(cost.avgPerDocumentUsd)} />
      </KpiRow>

      <Card title="Daily cost · last 30 days">
        {!hasDaily ? (
          <Empty>No AI spend recorded in the last 30 days.</Empty>
        ) : (
          <Spending daily={daily} formatUsd={formatUsd} />
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="By stage · this month">
          {byStage.length === 0 ? (
            <Empty>No calls recorded.</Empty>
          ) : (
            <Table
              head={["Stage", "Calls", "Cost"]}
              align={["left", "right", "right"]}
              rows={byStage.map((s) => [label(s.stage || "unknown"), fmtInt(s.calls), formatUsd(s.usd)])}
            />
          )}
        </Card>
        <Card title="By model · this month">
          {byModel.length === 0 ? (
            <Empty>No calls recorded.</Empty>
          ) : (
            <Table
              head={["Model", "Calls", "Cost"]}
              align={["left", "right", "right"]}
              rows={byModel.map((m) => [<span key="m" className="mono">{m.model || "unknown"}</span>, fmtInt(m.calls), formatUsd(m.usd)])}
            />
          )}
        </Card>
      </div>
    </>
  );
}
