"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Phone, Clock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { listCallLogs } from "@/lib/api";
import type { CallLog } from "@/lib/types";
import BandHeader from "@/components/layout/BandHeader";

const COLORS = {
  bgPage: "var(--bg-page)",
  bgCard: "var(--bg-surface)",
  border: "var(--border)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-secondary)",
  accent: "var(--accent-hover)",
  accentSoft: "var(--accent-soft)",
  done: "var(--state-done)",
  doneSoft: "var(--success-bg)",
  failed: "var(--state-failed)",
  failedSoft: "var(--error-bg)",
  warn: "var(--warning)",
  warnSoft: "var(--warning-bg)",
};

function StatusBadge({ status }: { status: CallLog["status"] }) {
  if (status === "completed") {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600,
        color: COLORS.done, background: COLORS.doneSoft, padding: "3px 10px", borderRadius: 999 }}>
        <CheckCircle size={11} /> Completed
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600,
        color: COLORS.failed, background: COLORS.failedSoft, padding: "3px 10px", borderRadius: 999 }}>
        <XCircle size={11} /> Failed
      </span>
    );
  }
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600,
      color: COLORS.warn, background: COLORS.warnSoft, padding: "3px 10px", borderRadius: 999 }}>
      <Clock size={11} /> In Progress
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

export default function CallLogsPage() {
  const [logs, setLogs] = useState<CallLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    listCallLogs()
      .then((res) => setLogs(res.data))
      .catch(() => setError("Could not load call logs."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ minHeight: "100%", background: COLORS.bgPage }}>
      <BandHeader
        title="Call logs"
        subtitle="Transcripts and AI summaries from every voice call."
        stats={[
          { label: "Calls", value: logs.length },
          { label: "Completed", value: logs.filter((l) => l.status === "completed").length },
          { label: "Incomplete", value: logs.filter((l) => l.documentsPending?.length > 0).length },
        ]}
      />
      <div className="library">

      {/* States */}
      {loading && (
        <div style={{ display: "flex", justifyContent: "center", paddingTop: 80 }}>
          <Loader2 size={28} color={COLORS.accent} className="animate-spin" />
        </div>
      )}

      {error && (
        <div style={{ padding: "14px 18px", borderRadius: 12, background: COLORS.failedSoft,
          color: COLORS.failed, fontSize: 13 }}>{error}</div>
      )}

      {!loading && !error && logs.length === 0 && (
        <div style={{ textAlign: "center", paddingTop: 80, color: COLORS.textSecondary }}>
          <Phone size={40} style={{ color: COLORS.accent, margin: "0 auto 16px" }} />
          <p style={{ fontSize: 15, fontWeight: 500 }}>No call logs yet.</p>
          <p style={{ fontSize: 13 }}>Calls you make from the Call page will appear here.</p>
        </div>
      )}

      {!loading && !error && logs.length > 0 && (
        <div className="card table-scroll">
          <table className="data-table">
            <thead>
              <tr>{["Event", "Agent", "Status", "Date", "Details"].map(h => <th scope="col" key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {logs.map(log => (
                <tr key={log.id}>
                  <td style={{ overflowWrap: "anywhere" }}>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {log.eventDescription || "Call logged"}
                    </p>
                    {log.summary && (
                      <p style={{ fontSize: 12, color: COLORS.textSecondary, margin: "3px 0 0",
                        overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical" as any }}>
                        {log.summary}
                      </p>
                    )}
                  </td>
                  <td>
                    {log.agentName || log.agentKey}
                  </td>
                  <td>
                    <StatusBadge status={log.status} />
                  </td>
                  <td>
                    {formatDate(log.startedAt)}
                  </td>
                  <td>
                    <Link aria-label={"View call from " + formatDate(log.startedAt)} href={`/call-logs/${log.id}`}
                      style={{ fontSize: 12, fontWeight: 600, color: COLORS.accent,
                        textDecoration: "none", padding: "6px 14px", borderRadius: 8,
                        background: COLORS.accentSoft, whiteSpace: "nowrap" }}>
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
}
