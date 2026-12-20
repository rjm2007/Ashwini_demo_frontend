"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, FileText, Files, Plus, UploadCloud } from "lucide-react";
import api, { getAnalyticsOverview, getDailyCost, getDefects } from "@/lib/api";
import type { Defect, DocumentItem } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";
import { useReviewCount } from "@/components/layout/ReviewCount";
import { DecisionBadge, verdictKey } from "@/components/defect/Decision";
import DocumentStatusBadge, { documentStatus, statusColor } from "@/components/DocumentStatusBadge";
import { type DailyCost, formatUsd } from "@/components/dashboard/DashboardCostSummary";
import PacificCrossing from "@/components/pacific/PacificCrossing";
import "./dashboard.css";

type List = { data: DocumentItem[]; total: number };
type Spend = { day: string; usd: number };

function useData<T>(load: () => Promise<T>, enabled = true) {
  const [result, setResult] = useState<{ data?: T; error?: string }>({});
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    load().then(data => { if (active) setResult({ data }); })
      .catch(e => { if (active) setResult({ error: String(e.response?.data?.message || "Data unavailable") }); });
    return () => { active = false; };
  }, [load, enabled]);
  return result;
}

const documents = async (): Promise<List> => (await api.get("/documents")).data;
const defects = async (): Promise<Defect[]> => {
  const { data } = await getDefects();
  return Array.isArray(data) ? data : data.data;
};
const daily = async (): Promise<DailyCost> => {
  const { data } = await getDailyCost();
  if (data.unavailable) throw new Error();
  return data;
};
const trend = async (): Promise<Spend[]> => (await getAnalyticsOverview()).data.cost?.daily || [];

function Count({ value }: { value?: number }) {
  return <span className="tnum">{value?.toLocaleString() ?? "—"}</span>;
}

function ListState({ error, count, children }: { error?: string; count?: number; children: ReactNode }) {
  if (error) return <div role="alert" className="notice">{error}</div>;
  if (count === undefined) return <div className="dash-empty animate-breathe" role="status">Loading…</div>;
  return count ? null : <div className="dash-empty">{children}</div>;
}

function Sparkline({ values }: { values: Spend[] }) {
  const max = Math.max(...values.map(p => p.usd));
  if (values.length < 2 || !max) return <small>No daily spend to plot</small>;
  const points = values.map(({ usd }, i) => [i * 260 / (values.length - 1), 50 - usd / max * 44].join(",")).join(" ");
  return <svg viewBox="0 0 260 56" role="img" aria-label={"Daily spend over " + values.length + " days, peak " + formatUsd(max)}>
    <defs><linearGradient id="spend" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".3" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    <polygon points={"0,56 " + points + " 260,56"} fill="url(#spend)" />
    <polyline points={points} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="none" />
  </svg>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const canReview = user?.role === "admin" || user?.role === "reviewer";
  const queue = useReviewCount();
  const docs = useData(documents);
  const reports = useData(defects);
  // LLM spend is admin-only (the API returns 403 to everyone else).
  const cost = useData(daily, user?.role === "admin");
  const history = useData(trend, user?.role === "admin");
  const rows = docs.data?.data || [];
  const statuses = rows.reduce<Record<string, number>>((counts, doc) => {
    const key = documentStatus(doc);
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
  const stages = Object.entries(cost.data?.by_stage || {}).sort((a,b) => b[1] - a[1]);
  const count = docs.data?.total ?? docs.data?.data.length;
  const limited = rows.length < count;
  const ready = rows.filter(d => d.currentRepository === "certified" && d.processingStatus === "processing_complete").length;
  const pending = (statuses.pending_review || 0) + (statuses.reviewer_approved || 0);
  const covered = reports.data?.filter(report => verdictKey(report.primaryDecision) === "COVERED").length;
  let cursor = 0;
  const segments = Object.entries(statuses).map(([status, n]) => {
    const start = cursor;
    cursor += n * 100 / rows.length;
    return statusColor(status) + " " + start + "% " + cursor + "%";
  });
  return <div className="dashboard">
    <div className="dash-overview card">
      <header className="crossing-hero">
        <PacificCrossing />
        <time>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>
        <h1>{canReview ? "Warranty overview" : "My warranties"}</h1>
        <p>
          <Count value={count} /> {count === 1 ? "document" : "documents"}
          {limited && <> · Showing the latest {rows.length}</>}
        </p>
        <div className="dash-actions">
          <Link href="/defects#new" className="action"><Plus size={16} />New defect</Link>
          <Link href="/upload" className="action"><UploadCloud size={16} />Upload PDF</Link>
        </div>
      </header>
      <div className="dash-stats">
        <Link href="/documents" className="dash-stat">
          <h2>Certified warranties</h2>
          <strong><Count value={docs.data && ready} /></strong>
          <small>{limited ? "In the latest " + rows.length + " uploads" : "Ready to use"}</small>
        </Link>
        {canReview ? <Link className="dash-stat" href="/review">
          <h2>Review queue</h2>
          <strong><Count value={queue.count} /></strong><small>{queue.error || "Waiting for review"}</small>
        </Link> : <Link className="dash-stat" href="/documents">
          <h2>Pending review</h2>
          <strong><Count value={docs.data && pending} /></strong>
          <small>{limited ? "In the latest " + rows.length + " uploads" : "Your uploads"}</small>
        </Link>}
        <Link className="dash-stat" href="/defects">
          <h2>Defect reports</h2>
          <strong><Count value={reports.data?.length} /></strong>
          <small>{covered == null ? "View reports" : covered + " covered"}</small>
        </Link>
        {user?.role === "admin" && <Link className="dash-stat" href="/analytics?report=Costs">
          <h2>Model costs today</h2>
          <ListState count={cost.data ? 1 : undefined} error={cost.error}>No cost data</ListState>
          {cost.data && <>
            <div className="dash-value"><strong className="tnum">{formatUsd(cost.data.today_usd)}</strong>
              {!!history.data?.length && <Sparkline values={history.data.slice(-7)} />}
            </div>
            <small>This month · {formatUsd(cost.data.month_usd)}</small>
          </>}
        </Link>}
      </div>
    </div>
    <div className="dash-pair">
      <section className="card dash-list">
        <h2>Recent defects<Link href="/defects">View all <ArrowRight /></Link></h2>
        <ListState count={reports.data?.length} error={reports.error}>No defects reported<Link href="/defects">Report a defect</Link></ListState>
        {reports.data?.slice(0, 4).map(d => {
          return <Link key={d.id} href={"/defects/" + d.id} className="dash-row">
            <div><b>{d.reportedDefect}</b><small>{[d.year,d.make,d.model].filter(Boolean).join(" ") || "Vehicle not recorded"}</small></div>
            <DecisionBadge value={d.primaryDecision} />
          </Link>;
        })}
      </section>
      <section className="card dash-list">
        <h2>Document status<Link href="/documents">View all <ArrowRight /></Link></h2>
        <ListState count={docs.data?.data.length} error={docs.error}>No uploads yet</ListState>
        {rows.length > 0 && <div className="dash-chart">
          <div className="status-chart" style={{ background: "conic-gradient(" + segments.join(",") + ")" }}>
            <div><b className="tnum">{rows.length}</b><small>{limited ? "Latest uploads" : "Documents"}</small></div>
          </div>
          <div className="legend">
            {Object.entries(statuses).map(([status, n]) => <div key={status}>
              <DocumentStatusBadge status={status} /><b className="tnum">{n}</b>
            </div>)}
          </div>
        </div>}
      </section>
    </div>
    <section className="card dash-list">
      <h2>Recent documents<Link href="/documents">View all <ArrowRight /></Link></h2>
      <ListState count={docs.data?.data.length} error={docs.error}><Files />No documents yet<Link href="/upload">Upload a warranty</Link></ListState>
      {rows.slice(0, 5).map(d => <Link key={d.id} href={"/documents/" + d.id} className="dash-row">
        <FileText /><div><b>{d.originalFilename}</b><small>{d.coverageCount ?? 0} coverage {d.coverageCount === 1 ? "component" : "components"}</small></div>
        <DocumentStatusBadge status={documentStatus(d)} />
      </Link>)}
    </section>
    {cost.data && <details className="card dash-cost">
      <summary>Cost by stage</summary>
      <div className="dash-row">Average per query<b>{formatUsd(cost.data.avg_per_query_usd)}</b></div>
      {history.error && <div className="notice" role="alert">{history.error}</div>}
      {!!history.data?.length && <><Sparkline values={history.data} /><small>Daily cost · last {history.data.length} {history.data.length === 1 ? "day" : "days"}</small></>}
      {stages.map(([key, usd]) => <div className="dash-row" key={key}>{key.replace(/_/g," ")}<b>{formatUsd(usd)}</b></div>)}
    </details>}
  </div>;
}
