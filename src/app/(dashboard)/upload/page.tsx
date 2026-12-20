"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Clock } from "lucide-react";
import api from "../../../lib/api";
import DropZone from "../../../components/upload/DropZone";
import DocumentStatusBadge, { documentStatus } from "@/components/DocumentStatusBadge";
import type { DocumentItem } from "../../../lib/types";
import BandHeader from "../../../components/layout/BandHeader";
import UploadTips from "../../../components/upload/UploadTips";
import HowItWorks from "../../../components/upload/HowItWorks";

function relativeDate(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? "s" : ""} ago`;
  return `${Math.floor(hrs / 24)} day${Math.floor(hrs / 24) > 1 ? "s" : ""} ago`;
}

function formatSize(bytes?: number): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UploadPage() {
  const router = useRouter();
  const [id, setId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recent, setRecent] = useState<DocumentItem[]>([]);

  useEffect(() => {
    let active = true;
    api.get("/documents").then((r) => {
      if (!active) return;
      setError("");
      const list = (r.data.data || []) as DocumentItem[];
      setRecent(list.slice(0, 5));
    }).catch(e => { if (active) setError(String(e.response?.data?.message || "Could not load recent uploads.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  return (
    <div>
      <BandHeader
        title="Upload warranty"
        subtitle="Drop a warranty PDF. A reviewer checks every upload before it can be used for defects."
      />

      <div style={{ maxWidth: 1040, margin: "0 auto", padding: "24px var(--gutter)" }}>

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_270px] mb-5">
        <DropZone onDocument={setId} />
        <UploadTips />
      </div>
      <HowItWorks id={id} />

      {/* Recent Uploads */}
      <div
        className="card"
        style={{ marginTop: 28, padding: 0, overflow: "hidden" }}
      >
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <h3
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Recent Uploads
          </h3>
          <Link
            href="/documents"
            style={{
              fontSize: 12,
              color: "var(--accent)",
              fontWeight: 500,
            }}
          >
            View all →
          </Link>
        </div>

        {loading ? <p role="status" className="p-4 animate-breathe">Loading uploads…</p> : error ? <p role="alert" className="notice">{error}</p> : recent.length === 0 ? (
          <div
            style={{
              padding: "32px 20px",
              textAlign: "center",
              color: "var(--text-muted)",
              fontSize: 13,
            }}
          >
            No uploads yet. Drop a PDF above to get started.
          </div>
        ) : (
          recent.map((doc, i) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => router.push(`/documents/${doc.id}`)}
              className="card-hover"
              style={{
                display: "flex",
                alignItems: "center",
                width: "100%",
                padding: "12px 20px",
                background: "none",
                border: "none",
                borderBottom: i < recent.length - 1 ? "1px solid var(--border)" : "none",
                cursor: "pointer",
                textAlign: "left",
                gap: 12,
                transition: "background 150ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--bg-hover)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "var(--r-sm)",
                  background: "var(--accent-soft)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <FileText size={16} style={{ color: "var(--accent)" }} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 500,
                    color: "var(--text-primary)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {doc.originalFilename}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginTop: 2,
                  }}
                >
                  <span>{formatSize((doc as any).fileSize)}</span>
                  <span>·</span>
                  <Clock size={10} />
                  <span>{relativeDate(doc.uploadedAt)}</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <DocumentStatusBadge status={documentStatus(doc)} />
              </div>
            </button>
          ))
        )}
      </div>
      </div>
    </div>
  );
}
