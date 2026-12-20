/* Shared building blocks and formatters for the analytics page. */
import Link from "next/link";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import styles from "./ReviewOverview.module.css";
import { ChevronRight, FileWarning } from "lucide-react";
import type { DocLink } from "./types";

const Breakdown = dynamic(() => import("./Charts").then(m => m.Breakdown), { loading: ChartLoading });
export function ChartLoading() {
  return <div role="status" className="p-8 text-center animate-breathe">Loading chart…</div>;
}

/* ─── Formatting ─── */

/** 2 decimals; 4 when the amount is below one cent so small LLM costs are not shown as $0.00. */
export function formatUsd(v: number | null | undefined): string {
  const n = Number(v) || 0;
  if (n !== 0 && Math.abs(n) < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}

export const fmtInt = (n: number | null | undefined) => (Number(n) || 0).toLocaleString();
export const countLabel = (n: number | undefined, singular: string, plural = singular + "s") =>
  `${fmtInt(n)} ${n === 1 ? singular : plural}`;
export const label = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const fmtPct = (r: number | null | undefined) => (r == null ? "—" : `${Math.round(r * 100)}%`);

/** Hours → "35 min", "4.2 h", "2.5 days". */
export function fmtHours(h: number | null | undefined): string {
  if (h == null || !Number.isFinite(h)) return "—";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${h.toFixed(1)} h`;
  return `${(h / 24).toFixed(1)} days`;
}

/** Seconds → "12 s", "2.2 min". */
export function fmtSeconds(s: number | null | undefined): string {
  if (s == null || !Number.isFinite(s)) return "—";
  if (s < 90) return `${Math.round(s)} s`;
  return `${(s / 60).toFixed(1)} min`;
}

/** "3 hours", "2 days" since an ISO time. */
export function since(iso: string | null | undefined): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (!t) return "—";
  return fmtHours((Date.now() - t) / 3_600_000);
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Object map → sorted rows, largest first. */
export function entries(rec?: Record<string, number>): { name: string; value: number }[] {
  return Object.entries(rec || {})
    .map(([name, value]) => ({ name: label(name), value: Number(value) || 0 }))
    .sort((a, b) => b.value - a.value);
}

/* ─── Layout ─── */

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className={styles.sectionTitle}>{children}</h2>;
}

export function KpiRow({ children }: { children: ReactNode }) {
  return <dl className={styles.metrics}>{children}</dl>;
}

export type Tone = "good" | "pending" | "bad" | "warn";
const toneColor = (tone?: Tone) =>
  tone === "good" ? "var(--state-done)"
    : tone === "pending" ? "var(--info)"
      : tone === "bad" ? "var(--state-failed)"
        : tone === "warn" ? "var(--warning)"
          : "var(--text-primary)";

export function Kpi({ label, value, note, tone }: {
  label: string; value: ReactNode; note?: ReactNode; tone?: Tone;
}) {
  return (
    <div className={styles.metric}>
      <dt>{label}</dt>
      <dd className="tnum" style={{ color: toneColor(tone) }}>{value}</dd>
      {note && <dd className={styles.note}>{note}</dd>}
    </div>
  );
}

export function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="card" style={{ overflow: "auto", minWidth: 0 }}>
      <div style={{ padding: "14px 18px 10px" }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 630 }}>{title}</h3>
        {hint && <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--text-muted)" }}>{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="flex flex-col items-center justify-center gap-2 p-8 text-[var(--text-muted)] text-sm text-center">
    {children}
  </div>;
}

export function Table({ head, rows, align }: { head: string[]; rows: ReactNode[][]; align: ("left" | "right")[] }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
      <thead>
        <tr>
          {head.map((h, i) => (
            <th
              key={h}
              style={{
                textAlign: align[i],
                fontSize: 12,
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
export function HBar({ rows, empty, total }: { total?: number; rows: { name: string; value: number; note?: string }[]; empty: string }) {
  if (rows.length === 0 || rows.every((r) => r.value === 0)) return <Empty>{empty}</Empty>;
  return <Breakdown rows={rows} total={total} />;
}

/** Documents that failed processing, each linking to its page. */
export function FailureList({ rows, empty }: { rows: DocLink[]; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: "0 0 6px" }}>
      {rows.map((r) => (
        <li key={r.documentId} style={{ borderTop: "1px solid var(--border)" }}>
          <Link
            href={`/documents/${r.documentId}`}
            title={r.error || r.filename}
            style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", color: "inherit", textDecoration: "none" }}
          >
            <FileWarning size={17} aria-hidden style={{ color: "var(--state-failed)", flexShrink: 0 }} />
            <span style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ display: "block", fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {r.filename}
              </strong>
              <small style={{ display: "block", fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {shortDate(r.at)} · {r.error || "No error message recorded"}
              </small>
            </span>
            <ChevronRight size={15} aria-hidden style={{ color: "var(--text-muted)", flexShrink: 0 }} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
