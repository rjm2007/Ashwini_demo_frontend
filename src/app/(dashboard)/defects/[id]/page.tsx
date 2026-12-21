"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useRememberReports } from "@/components/layout/RecentReports";
import Link from "next/link";
import { ArrowLeft, BookOpen, MessagesSquare, Truck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getDefect } from "@/lib/api";
import type { Defect, MultiDecisionResponse } from "@/lib/types";
import DefectThread from "@/components/defect/DefectThread";
import { decision } from "@/components/defect/Decision";
import MonoChip from "@/components/ui/MonoChip";
import "../defects.css";

function reportDate(value?: string | null) {
  if (!value) return;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? value + "T00:00:00" : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function Verdict({ defect }: { defect: Defect }) {

  const { user } = useAuth();
  const latest = defect.messages?.slice().reverse().find(m =>
    m.role === "assistant" && (m.evidenceJson?.primary_decision ?? null) === (defect.primaryDecision ?? null));
  const { label, color, Icon } = decision(defect.primaryDecision);
  const evidence = latest?.evidenceJson as Partial<MultiDecisionResponse> | undefined;
  const clause = evidence?.clause_results?.[0];
  const limits = clause?.asset_eligibility;
  const coverageId = clause?.coverage_id ?? defect.primaryCoverageId;
  const score = evidence?.overall_confidence_score ?? defect.overallConfidenceScore;
  return <>
    <section className="card verdict" key={label} aria-label="Warranty decision" style={{ color }}>
      <div>
        <div className="stamp" role="status"><Icon aria-hidden /><h1>{label}</h1></div>
        <h2>{defect.reportedDefect}</h2>
        {typeof score === "number" && <p>Confidence {Math.round(score * 100)}%</p>}
        {score != null && score < .7 && <div className="notice">Below the 70% threshold. A person needs to confirm this decision.</div>}
      </div>
      <div className="verdict-truck" aria-hidden="true" />
    </section>
    <section className="card clause">
      <h2><BookOpen size={17} /> Supporting evidence</h2>
      <div className="clause-body">
        <h3>{clause?.warranty_heading || defect.primaryComponent || "No match recorded"}</h3>
        {clause && <p>{clause.explanation || clause.matched_context_summary}</p>}
        <div className="evidence">
          {coverageId && <MonoChip value={coverageId} />}
          {clause?.page_number != null && <MonoChip>Page {clause.page_number}</MonoChip>}
          {limits?.duration_months != null && <MonoChip>{limits.duration_months} months</MonoChip>}
          {limits?.warranty_mileage_limit != null && <MonoChip>Mileage limit {limits.warranty_mileage_limit.toLocaleString()}</MonoChip>}
          {limits?.warranty_expiration_date && <MonoChip>Expires {reportDate(limits.warranty_expiration_date)}</MonoChip>}
        </div>
        {(user?.role === "admin" || user?.role === "reviewer") && defect.documentId &&
          <Link href={"/documents/" + defect.documentId}>Open warranty →</Link>}
        {clause && <a href="#discussion">View clause details ↓</a>}
      </div>
    </section>
    <section className="card vehicle">
      <h2><Truck size={18} />{[defect.make, defect.model, defect.year].filter(Boolean).join(" ") || "Unknown vehicle"}</h2>
      <dl>{[
        ["Warranty type", defect.warrantyType?.replace(/_/g, " ").replace(/^./, c => c.toUpperCase())],
        ["Purchase date", reportDate(defect.purchaseDate)],
        ["Current mileage", defect.currentMileage?.toLocaleString()],
        ["Reported", reportDate(defect.createdAt)],
      ].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value || "Not recorded"}</dd></div>)}</dl>
    </section>
  </>;
}

export default function DefectThreadPage() {
  const { id } = useParams<{ id: string }>();
  return <Report key={id} id={id} />;
}

function Report({ id }: { id: string }) {
  const [defect, setDefect] = useState<Defect | null>(null);
  useRememberReports(defect);
  const [error, setError] = useState("");
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const seq = ++request.current;
    try {
      const res = await getDefect(id);
      if (seq !== request.current) return;
      if (!res.data?.id) throw new Error("Invalid report");
      setDefect(res.data);
      setError("");
    } catch (err: any) {
      if (seq !== request.current) return;
      if ([403, 404].includes(err?.response?.status)) setDefect(null);
      setError(String(err.response?.data?.message || "Could not load the decision."));
    }
  }, [id]);
  useEffect(() => { void refresh(); return () => { request.current++; }; }, [refresh]);
  return <div className="defect-detail">
    <Link className="back-link" href="/defects"><ArrowLeft size={16} /> All defects</Link>
    {error && <div role="alert" className="notice">{error} <button className="underline" onClick={refresh}>Retry</button></div>}
    {defect ? <div className="decision-layout">
      <Verdict defect={defect} />
      <section id="discussion" className="card thread">
        <h2><MessagesSquare size={17} /> Coverage discussion</h2>
        <DefectThread defect={defect} onMessageSent={refresh} />
      </section>
    </div> : !error && <p role="status" className="card p-8 animate-breathe">Loading warranty decision…</p>}
  </div>;
}
