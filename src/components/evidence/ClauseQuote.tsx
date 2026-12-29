"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, FileSearch } from "lucide-react";
import dynamic from "next/dynamic";
import { hasCitation, isExclusion, isNotListed, notListedHeading } from "../../lib/warranty";
import type { ClauseResult } from "../../lib/types";

const PdfQuoteViewer = dynamic(() => import("./PdfQuoteViewer"), { ssr: false });

/**
 * One matched clause, collapsed to its heading, verdict and the clause's own words.
 * "Details" expands the full reasoning; "View in PDF" opens the warranty at that
 * spot with the words highlighted.
 */
export default function ClauseQuote({ clause, color, verdict, children, pdfData, defaultOpen = false }: {
  pdfData?: ArrayBuffer;
  clause: ClauseResult;
  color: string;
  verdict: string;
  children?: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [viewing, setViewing] = useState(false);
  const missing = isNotListed(clause.coverage_id);
  const quote = missing ? "" : (clause.quote || "").trim();
  const transfer = clause.coverage_id === "transfer";
  const code = missing || transfer || isExclusion(clause) ? "" : clause.coverage_id;
  const heading = missing ? notListedHeading : clause.warranty_heading || (isExclusion(clause) ? "Warranty exclusion" : "");
  const canView = !!clause.document_id && hasCitation(quote, clause.page_number);
  const detailsId = `clause-${clause.coverage_id}-${clause.rank}`;

  return (
    <div style={{ background: "var(--bg-surface)", borderRadius: 12, padding: "1rem", borderLeft: `3px solid ${color}`, color: "var(--text-secondary)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <span style={{ fontWeight: 700, color: "var(--text-secondary)" }}>{heading}</span>{" "}
          <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: "0.75rem", color: "var(--text-muted)" }}>{code}</span>
        </div>
        <span style={{ color, fontWeight: 700, fontSize: "0.85rem", lineHeight: 1.5 }}>{verdict}</span>
      </div>

      {quote && (
        <blockquote style={{ margin: "0.5rem 0 0", padding: "0.1rem 0 0.1rem 0.7rem", borderLeft: "2px solid var(--border-strong, var(--border))",
          fontSize: "0.86rem", lineHeight: 1.5, color: "var(--text-primary)", display: "-webkit-box", WebkitLineClamp: open ? "unset" : 2,
          WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          “{quote}”
        </blockquote>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: "0.55rem" }}>
        {canView && (
          <button type="button" onClick={() => setViewing(true)}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem", fontWeight: 600, padding: "8px 12px",
              borderRadius: 999, background: "rgba(255,255,255,0.08)", color: "var(--accent)" }}>
            <FileSearch size={14} />{transfer ? `Open PDF at page ${clause.page_number}` : `View in PDF · page ${clause.page_number}`}
          </button>
        )}
        {children && (
          <button type="button" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((o) => !o)}
            style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.76rem", fontWeight: 600, padding: "4px 10px",
              borderRadius: 999, color: "var(--text-muted)" }}>
            {open ? "Hide details" : "Details"}
            <ChevronDown size={14} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
          </button>
        )}
      </div>

      {open && children && <div id={detailsId} style={{ marginTop: "0.4rem" }}>{children}</div>}

      {viewing && clause.document_id && (
        <PdfQuoteViewer pdfData={pdfData} documentId={clause.document_id} page={clause.page_number} quote={quote || clause.warranty_heading}
          box={clause.bbox || null} title={`${heading}${code ? ` (${code})` : ""}`}
          onClose={() => setViewing(false)} />
      )}
    </div>
  );
}
