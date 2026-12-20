"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import dynamic from "next/dynamic";
import { ChartNoAxesColumn } from "lucide-react";
import { getAnalyticsOverview } from "../../../lib/api";
import { useAuth } from "../../../hooks/useAuth";
import { decision, verdictKey } from "@/components/defect/Decision";
import BandHeader, { SkyButton } from "../../../components/layout/BandHeader";

const Spending = dynamic(() => import("./Charts").then(m => m.Spending), { loading: ChartLoading });
const Breakdown = dynamic(() => import("./Charts").then(m => m.Breakdown), { loading: ChartLoading });
function ChartLoading() {
  return <div role="status" className="p-8 text-center animate-breathe">Loading chart…</div>;
}

/* ─── Response shape (GET /analytics/overview) ─── */

type Decision = "certified" | "rejected" | "reviewer_approved";

interface ReviewStats {
  pendingReview: number;
  awaitingCertification: number;
  inProcessing: number;
  certifiedTotal: number;
  rejectedTotal: number;
  approvedLast7d: number;
  rejectedLast7d: number;
  avgHoursToDecision: number | null;
  duplicatesBlocked: number;
  byReviewer: { name: string; approved: number; rejected: number }[];
  recentDecisions: { documentId: string; filename: string; decision: Decision; at: string; by: string | null }[];
}

interface DocumentStats {
  total: number;
  byRepository: Record<string, number>;
  byProcessingStatus: Record<string, number>;
  byMake: { make: string; count: number }[];
  failedLast7d: number;
}

interface UsageStats {
  chatQuestions: number;
  chatQuestions7d: number;
  defects: number;
  defects7d: number;
  defectsByDecision: Record<string, number>;
  usersByRole: Record<string, number>;
}

interface CostStats {
  todayUsd: number;
  monthUsd: number;
  allTimeUsd: number;
  avgPerQuestionUsd: number;
  avgPerDocumentUsd: number;
  byStage: { stage: string; usd: number; calls: number }[];
  byModel: { model: string; usd: number; calls: number }[];
  daily: { day: string; usd: number }[];
}

interface Overview {
  role: "admin" | "reviewer";
  review: ReviewStats;
  documents?: DocumentStats;
  usage?: UsageStats;
  cost?: CostStats;
}

/* ─── Formatting ─── */

/** 2 decimals; 4 when the amount is below one cent so small LLM costs are not shown as $0.00. */
function formatUsd(v: number | null | undefined): string {
  const n = Number(v) || 0;
  if (n !== 0 && Math.abs(n) < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}

const fmtInt = (n: number | null | undefined) => (Number(n) || 0).toLocaleString();
const label = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function relative(iso: string): string {
  const t = new Date(iso).getTime();
  if (!t) return "—";
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days < 7 ? `${days}d ago` : new Date(iso).toLocaleDateString();
}

/** Object map → sorted rows, largest first. */
function entries(rec?: Record<string, number>): { name: string; value: number }[] {
  return Object.entries(rec || {})
    .map(([name, value]) => ({ name: label(name), value: Number(value) || 0 }))
    .sort((a, b) => b.value - a.value);
}

/** Last 30 calendar days, missing days filled with zero so the chart has no gaps. */
function last30(daily: { day: string; usd: number }[] = []) {
  const byDay = new Map(daily.map((d) => [String(d.day).slice(0, 10), Number(d.usd) || 0]));
  const out: { day: string; label: string; usd: number }[] = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({
      day: key,
      label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      usd: byDay.get(key) ?? 0,
    });
  }
  return out;
}

const DECISION_STYLE: Record<Decision, { text: string; color: string; bg: string }> = {
  certified: { text: "Certified", color: "var(--state-done)", bg: "var(--success-bg)" },
  reviewer_approved: { text: "Reviewer approved", color: "var(--info)", bg: "var(--info-bg)" },
  rejected: { text: "Rejected", color: "var(--state-failed)", bg: "var(--error-bg)" },
};

/* ─── Page ─── */

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: Overview };

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);

  // One call on mount plus the manual Refresh button. No polling.
  const fetchOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await getAnalyticsOverview();
      setLoad({ state: "ready", data: res.data as Overview });
    } catch (err: any) {
      const status = err?.response?.status;
      const m = err?.response?.data?.message;
      setLoad({
        state: "error",
        message:
          (Array.isArray(m) ? m.join(", ") : m) || (status === 403
            ? "Analytics is only available to reviewers and admins."
            : "Couldn't load analytics. Please retry."),
      });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const data = load.state === "ready" ? load.data : null;
  const isAdmin = data ? data.role === "admin" : user?.role === "admin";

  return (
    <div className="analytics">
      <BandHeader
        title="Analytics"
        subtitle={
          isAdmin
            ? "Review throughput, documents, usage and LLM cost across the platform."
            : "How the review queue is moving and who is deciding what."
        }
        action={
          <SkyButton onClick={fetchOverview}>
            {refreshing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Refresh
          </SkyButton>
        }
      />

      <div style={{ padding: "20px var(--gutter) 32px", display: "flex", flexDirection: "column", gap: 16 }}>
        {load.state === "loading" && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-muted)", fontSize: 13, padding: 24 }}>
            <Loader2 size={16} className="animate-spin" /> Loading analytics…
          </div>
        )}

        {load.state === "error" && (
          <div role="alert"
            className="card"
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", fontSize: 13, color: "var(--state-failed)", background: "var(--error-bg)" }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{load.message}</span>
            <button
              type="button"
              onClick={fetchOverview}
              style={{ fontSize: 12, padding: "4px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        )}

        {data && <ReviewSection review={data.review} />}
        {data?.documents && <DocumentsSection docs={data.documents} />}
        {data?.usage && <UsageSection usage={data.usage} />}
        {data?.cost && <CostSection cost={data.cost} />}
      </div>
    </div>
  );
}

/* ─── Sections ─── */

function ReviewSection({ review }: { review: ReviewStats }) {
  const r = review;
  return (
    <>
      <SectionTitle>Review</SectionTitle>
      <KpiRow>
        <Kpi label="Pending review" value={fmtInt(r.pendingReview)} tone="pending" />
        <Kpi label="Awaiting certification" value={fmtInt(r.awaitingCertification)} />
        <Kpi label="In processing" value={fmtInt(r.inProcessing)} />
        <Kpi label="Certified" value={fmtInt(r.certifiedTotal)} tone="good" />
        <Kpi label="Rejected" value={fmtInt(r.rejectedTotal)} />
        <Kpi label="Approved · 7d" value={fmtInt(r.approvedLast7d)} />
        <Kpi label="Rejected · 7d" value={fmtInt(r.rejectedLast7d)} />
        <Kpi
          label="Avg time to decision"
          value={r.avgHoursToDecision == null ? "—" : r.avgHoursToDecision < 1 ? `${Math.round(r.avgHoursToDecision * 60)}m` : `${r.avgHoursToDecision.toFixed(1)}h`}
        />
        <Kpi label="Duplicates blocked" value={fmtInt(r.duplicatesBlocked)} />
      </KpiRow>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Review decisions">
          <HBar rows={[
            { name: "Approved · 7d", value: r.approvedLast7d },
            { name: "Rejected · 7d", value: r.rejectedLast7d },
          ]} empty="No decisions in the last seven days." />
          {(r.byReviewer || []).length === 0 ? (
            <Empty>No review decisions yet.</Empty>
          ) : (
            <Table
              head={["Reviewer", "Approved", "Rejected"]}
              align={["left", "right", "right"]}
              rows={r.byReviewer.map((x) => [x.name || "Unknown", fmtInt(x.approved), fmtInt(x.rejected)])}
            />
          )}
        </Card>

        <Card title="Recent decisions">
          {(r.recentDecisions || []).length === 0 ? (
            <Empty>Nothing has been approved or rejected yet.</Empty>
          ) : (
            <div>
              {r.recentDecisions.map((d, i) => {
                const st = DECISION_STYLE[d.decision] || DECISION_STYLE.reviewer_approved;
                return (
                  <div
                    key={`${d.documentId}-${d.at}-${i}`}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 18px", borderBottom: "1px solid var(--border)", fontSize: 12.5 }}
                  >
                    <Link
                      href={`/documents/${d.documentId}`}
                      style={{ flex: 1, minWidth: 0, color: "var(--text-primary)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                    >
                      {d.filename}
                    </Link>
                    <span style={{ fontSize: 11, fontWeight: 700, color: st.color, background: st.bg, padding: "2px 9px", borderRadius: 999, whiteSpace: "nowrap" }}>
                      {st.text}
                    </span>
                    <span style={{ width: "28%", textAlign: "right", color: "var(--text-muted)", fontSize: 11.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {d.by ? `${d.by} · ` : ""}
                      {relative(d.at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function DocumentsSection({ docs }: { docs: DocumentStats }) {
  const repo = entries(docs.byRepository);
  const status = entries(docs.byProcessingStatus);
  const makes = (docs.byMake || [])
    .map((m) => ({ name: m.make || "Unknown", value: Number(m.count) || 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);

  return (
    <>
      <SectionTitle>Documents</SectionTitle>
      <KpiRow>
        <Kpi label="Documents" value={fmtInt(docs.total)} />
        {repo.slice(0, 4).map((r) => (
          <Kpi key={r.name} label={r.name} value={fmtInt(r.value)} />
        ))}
        <Kpi label="Failed · 7d" value={fmtInt(docs.failedLast7d)} tone={docs.failedLast7d > 0 ? "bad" : undefined} />
      </KpiRow>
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

function UsageSection({ usage }: { usage: UsageStats }) {
  const counts: Record<string, number> = {};
  for (const [key, n] of Object.entries(usage.defectsByDecision || {})) {
    const verdict = verdictKey(key);
    counts[verdict] = (counts[verdict] || 0) + Number(n);
  }
  const decisions = Object.entries(counts).map(([key, value]) => ({ name: decision(key).label, value }));
  const roles = entries(usage.usersByRole);
  return (
    <>
      <SectionTitle>Usage</SectionTitle>
      <KpiRow>
        <Kpi label="Chat questions" value={fmtInt(usage.chatQuestions)} note={`${fmtInt(usage.chatQuestions7d)} in 7d`} />
        <Kpi label="Defects" value={fmtInt(usage.defects)} note={`${fmtInt(usage.defects7d)} in 7d`} />
        {roles.map((r) => (
          <Kpi key={r.name} label={`${r.name} users`} value={fmtInt(r.value)} />
        ))}
      </KpiRow>
      <Card title="Defects by decision">
        <HBar rows={decisions} empty="No defects reported yet." />
      </Card>
    </>
  );
}

function CostSection({ cost }: { cost: CostStats }) {
  const daily = last30(cost.daily);
  const hasDaily = daily.some((d) => d.usd > 0);
  const byStage = [...(cost.byStage || [])].sort((a, b) => b.usd - a.usd);
  const byModel = [...(cost.byModel || [])].sort((a, b) => b.usd - a.usd);

  return (
    <>
      <SectionTitle>LLM cost</SectionTitle>
      <KpiRow>
        <Kpi label="Today" value={formatUsd(cost.todayUsd)} />
        <Kpi label="This month" value={formatUsd(cost.monthUsd)} />
        <Kpi label="All time" value={formatUsd(cost.allTimeUsd)} />
        <Kpi label="Avg / question" value={formatUsd(cost.avgPerQuestionUsd)} />
        <Kpi label="Avg / document" value={formatUsd(cost.avgPerDocumentUsd)} />
      </KpiRow>

      <Card title="Daily cost · last 30 days">
        {!hasDaily ? (
          <Empty>No LLM spend recorded in the last 30 days.</Empty>
        ) : (
          <Spending daily={daily} formatUsd={formatUsd} />
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="By stage">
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
        <Card title="By model">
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

/* ─── Building blocks ─── */

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mt-3 text-lg font-semibold tracking-tight">{children}</h2>;
}

function KpiRow({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", gap: 12 }}>{children}</div>
  );
}

function Kpi({ label: l, value, note, tone }: { label: string; value: ReactNode; note?: string; tone?: "good" | "pending" | "bad" }) {
  const color =
    tone === "good" ? "var(--state-done)" : tone === "pending" ? "var(--info)" : tone === "bad" ? "var(--state-failed)" : "var(--text-primary)";
  return (
    <div className="card flex flex-col" style={{ padding: "15px 18px" }}>
      <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 550, marginBottom: 6 }}>{l}</div>
      <div className="tnum mt-auto" style={{ fontSize: 25, letterSpacing: "-.04em", fontWeight: 650, color }}>
        {value}
      </div>
      {note && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>{note}</div>}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card" style={{ overflow: "auto", minWidth: 0 }}>
      <div style={{ padding: "14px 18px 10px" }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 630 }}>{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-center justify-center gap-2 p-8 text-[var(--text-muted)] text-sm">
    <ChartNoAxesColumn size={26} aria-hidden />{children}
  </div>;
}

function Table({ head, rows, align }: { head: string[]; rows: ReactNode[][]; align: ("left" | "right")[] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
      <thead>
        <tr>
          {head.map((h, i) => (
            <th
              key={h}
              style={{
                textAlign: align[i],
                fontSize: 11,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "var(--text-muted)",
                fontWeight: 600,
                padding: "9px 18px",
                background: "var(--bg-raised)",
                borderBottom: "1px solid var(--border)",
              }}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, ri) => (
          <tr key={ri}>
            {row.map((cell, ci) => (
              <td
                key={ci}
                className={ci > 0 ? "mono tnum" : undefined}
                style={{ textAlign: align[ci], padding: "9px 18px", borderBottom: "1px solid var(--border)", color: ci === 0 ? "var(--text-primary)" : "var(--text-secondary)" }}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Horizontal bar chart for name → count breakdowns. */
function HBar({ rows, empty }: { rows: { name: string; value: number }[]; empty: string }) {
  if (rows.length === 0 || rows.every((r) => r.value === 0)) return <Empty>{empty}</Empty>;
  return <Breakdown rows={rows} />;
}
