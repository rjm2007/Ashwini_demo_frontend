"use client";

import { useRememberReports } from "@/components/layout/RecentReports";
import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { ArrowRight, FileText, Files, Plus, UploadCloud } from "lucide-react";
import api, { getAnalyticsOverview, getDailyCost, getDefects } from "@/lib/api";
import type { Defect, DocumentDetail } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";
import { useReviewCount } from "@/components/layout/ReviewCount";
import { DecisionBadge, verdictKey } from "@/components/defect/Decision";
import DocumentStatusBadge, { documentStatus } from "@/components/DocumentStatusBadge";
import { type DailyCost, formatUsd } from "@/components/dashboard/DashboardCostSummary";
import PacificCrossing from "@/components/pacific/PacificCrossing";
import "./dashboard.css";

type List = { data: DocumentDetail[]; total: number };
type Spend = { day: string; usd: number };

function useData<T>(load: (fresh?: boolean) => Promise<T>, enabled = true) {
  const [result, setResult] = useState<{ data?: T; error?: string }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    load(attempt > 0).then(data => { if (active) setResult({ data }); })
      .catch(e => { if (active) setResult({ error: String(e.response?.data?.message || "Data unavailable") }); });
    return () => { active = false; };
  }, [load, enabled, attempt]);
  return { ...result, retry: () => { setResult({}); setAttempt(n => n + 1); } };
}

const documents = async (fresh = false): Promise<List> => {
  const { data } = await api.get<List>("/documents", { fresh });
  if (!Array.isArray(data?.data)) throw new Error();
  return data;
};
const defects = async (fresh = false): Promise<Defect[]> => {
  const { data } = await getDefects(fresh);
  const list = Array.isArray(data) ? data : (data as { data?: Defect[] })?.data;
  if (!Array.isArray(list)) throw new Error();
  return list;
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

function ListState({ error, count, retry, children }: { error?: string; count?: number; retry?: () => void; children: ReactNode }) {
  if (error) return <div role="alert" className="notice dash-error">
    <span>{error}</span>{retry && <button type="button" onClick={retry}>Retry</button>}
  </div>;
  if (count === undefined) return <div className="dash-empty animate-breathe" role="status">Loading…</div>;
  return count ? null : <div className="dash-empty">{children}</div>;
}

function Sparkline({ values }: { values: Spend[] }) {
  const gradient = useId();
  const max = Math.max(...values.map(p => p.usd));
  if (values.length < 2 || !max) return <small>No daily spend to plot</small>;
  const points = values.map(({ usd }, i) => [i * 260 / (values.length - 1), 50 - usd / max * 44].join(",")).join(" ");
  return <svg viewBox="0 0 260 56" role="img" aria-label={"Daily spend over " + values.length + " days, peak " + formatUsd(max)}>
    <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".3" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    <polygon points={"0,56 " + points + " 260,56"} fill={`url(#${gradient})`} />
    <polyline points={points} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="none" />
  </svg>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const canReview = user?.role === "admin" || user?.role === "reviewer";
  const queue = useReviewCount();
  const docs = useData(documents);
  const reports = useData(defects);
  useRememberReports(reports.data);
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
  return <div className="dashboard">
    <div className="dash-overview card">
      <header className="crossing-hero">
        <PacificCrossing />
        <time>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>
        <h1>{canReview ? "Warranty overview" : "My warranties"}</h1>
        <div className="dash-actions">
          {canReview && <Link href="/review" className="action">Review queue <ArrowRight size={15}/></Link>}
          <Link href="/defects#new" className="action"><Plus size={16} />New defect</Link>
          {!canReview && <Link href="/upload" className="action"><UploadCloud size={16} />Upload PDF</Link>}
        </div>
      </header>
      <div className="dash-stats">
        <Link href="/documents" className="dash-stat">
          <h2>Certified warranties</h2>
          <strong><Count value={docs.data && ready} /></strong>
          <small>{docs.error ? "Unavailable" : limited ? "In the latest " + rows.length + " uploads" : "Ready to use"}</small>
        </Link>
        {canReview ? <Link className="dash-stat" href="/review">
          <h2>Review queue</h2>
          <strong><Count value={queue.count} /></strong><small>{queue.error || "Waiting for review"}</small>
        </Link> : <Link className="dash-stat" href="/documents">
          <h2>Pending review</h2>
          <strong><Count value={docs.data && pending} /></strong>
          <small>{docs.error ? "Unavailable" : limited ? "In the latest " + rows.length + " uploads" : "Your uploads"}</small>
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
        <h2>Recent defects<Link href="/defects" aria-label="View all defects">View all <ArrowRight /></Link></h2>
        <ListState count={reports.data?.length} error={reports.error} retry={reports.retry}>No defects reported<Link href="/defects#new">Report a defect</Link></ListState>
        {reports.data?.slice(0, 4).map(d => {
          return <Link key={d.id} href={"/defects/" + d.id} className="dash-row">
            <div><b>{d.reportedDefect}</b><small>{[d.year,d.make,d.model].filter(Boolean).join(" ") || "Vehicle not recorded"}</small></div>
            <DecisionBadge value={d.primaryDecision} />
          </Link>;
        })}
      </section>
      <section className="card dash-list">
        <h2>Recent documents<Link href="/documents" aria-label="View all documents">View all <ArrowRight /></Link></h2>
        <ListState count={rows.length} error={docs.error} retry={docs.retry}><Files />No documents yet<Link href="/upload">Upload a warranty</Link></ListState>
        {rows.slice(0, 4).map(d => <Link key={d.id} href={"/documents/" + d.id} className="dash-row">
          <FileText /><div><b>{d.originalFilename}</b><small>{[d.year,d.make,d.model].filter(Boolean).join(" ") || "Vehicle not recorded"}</small></div>
          <DocumentStatusBadge status={documentStatus(d)} />
        </Link>)}
        {!!rows.length && <details className="dash-inventory">
          <summary>{limited ? "Latest " + rows.length + " of " + count : "Document status"} · {rows.length} {rows.length === 1 ? "file" : "files"}</summary>
          {Object.entries(statuses).map(([status, n]) => <div key={status}>
            <DocumentStatusBadge status={status} /><b className="tnum">{n}</b>
          </div>)}
        </details>}
      </section>
    </div>
    {cost.data && <details className="card dash-cost">
      <summary>Cost by stage</summary>
      <div className="dash-row">Average per query<b>{formatUsd(cost.data.avg_per_query_usd)}</b></div>
      {history.error && <div className="notice" role="alert">{history.error}</div>}
      {!!history.data?.length && <><Sparkline values={history.data} /><small>Daily cost · last {history.data.length} {history.data.length === 1 ? "day" : "days"}</small></>}
      {stages.map(([key, usd]) => <div className="dash-row" key={key}>{key.replace(/_/g," ")}<b>{formatUsd(usd)}</b></div>)}
    </details>}
  </div>;
}
