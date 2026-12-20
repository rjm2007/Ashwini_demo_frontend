"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ReviewOverview from "./ReviewOverview";
import { ReviewInsights } from "./ReviewInsights";
import { CostSection, DocumentsSection, LibrarySection, PipelineSection, UsageSection } from "./AdminSections";
import type { Overview } from "./types";
import styles from "./ReviewOverview.module.css";
import { getAnalyticsOverview } from "../../../lib/api";
import BandHeader from "../../../components/layout/BandHeader";

/* ─── Page ─── */

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: Overview };

export default function AnalyticsPage() {
  const report = useSearchParams().get("report") ?? "Overview";
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);

  // One call on mount plus the manual Refresh button. No polling.
  const fetchOverview = useCallback(async (fresh = false) => {
    setRefreshing(true);
    try {
      const res = await getAnalyticsOverview(fresh);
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
  const reports = data && {
    Overview: <ReviewOverview review={data.review} />,
    "Review trends": <ReviewInsights review={data.review} />,
    Usage: data.role === "admin" && data.usage && <UsageSection usage={data.usage} />,
    Processing: data.role === "admin" && data.pipeline && <PipelineSection pipeline={data.pipeline} />,
    Library: data.role === "admin" && (data.library || data.documents) && (
      <>
        {data.library && <LibrarySection library={data.library} />}
        {data.documents && <DocumentsSection docs={data.documents} />}
      </>
    ),
    Costs: data.role === "admin" && data.cost && <CostSection cost={data.cost} />,
  };
  const available = Object.entries(reports ?? {}).filter(([, content]) => content);
  const active = available.find(([name]) => name === report) ?? available[0];

  return (
    <div className={`analytics ${styles.page}`}>
      <BandHeader
        title="Analytics"
        action={
          <button type="button" className={`action ${styles.refresh}`} disabled={refreshing} onClick={() => fetchOverview(true)} aria-busy={refreshing}>
            {refreshing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Refresh
          </button>
        }
      />

      <div className={styles.content}>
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
              onClick={() => fetchOverview(true)}
              style={{ fontSize: 12, padding: "4px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--text-secondary)", cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        )}

        {active && (
          <>
            <nav aria-label="Analytics reports" className={styles.reports}>
              {available.map(([name]) => (
                <Link key={name} aria-current={name === active[0] ? "page" : undefined}
                  href={name === "Overview" ? "/analytics" : { pathname: "/analytics", query: { report: name } }}
                  scroll={false}>{name}</Link>
              ))}
            </nav>
            <section aria-label={active[0]} className={styles.report}>{active[1]}</section>
          </>
        )}
      </div>
    </div>
  );
}
