"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  FileText,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { getUser } from "../../../../lib/auth";
import api, { getDocumentSummary } from "../../../../lib/api";
import { useDocument } from "../../../../hooks/useDocument";
import { usePipelineEvents } from "../../../../hooks/usePipelineEvents";
import Timeline from "@/components/pipeline/Timeline";
import DocumentStatusBadge, { documentStatus } from "@/components/DocumentStatusBadge";
import dynamic from "next/dynamic";
import TypePill from "../../../../components/ui/TypePill";
import CoverageExplorer, { CoverageSkeleton } from "../../../../components/coverage/CoverageExplorer";
import DocumentFloatingChat from "../../../../components/DocumentFloatingChat";
import WarrantyTypeBadge from "../../../../components/ui/WarrantyTypeBadge";
import ApprovalCard from "../../../../components/review/ApprovalCard";
import DeleteDocumentButton from "../../../../components/documents/DeleteDocumentButton";
import type { SummaryPayload } from "../../../../lib/types";

const PipelineTab = dynamic(() => import("../../../../components/pipeline/PipelineTab"), { loading: () => <p className="p-5 animate-breathe">Loading…</p> });
const LogsView = dynamic(() => import("../../../../components/observability/LogsView"), { loading: () => <p className="p-5 animate-breathe">Loading…</p> });
const MetricsView = dynamic(() => import("../../../../components/observability/MetricsView"), { loading: () => <p className="p-5 animate-breathe">Loading…</p> });
const CostView = dynamic(() => import("../../../../components/observability/CostView"), { loading: () => <p className="p-5 animate-breathe">Loading…</p> });

export default function DocumentDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const content = useRef<HTMLDivElement>(null);
  const chatTrigger = useRef<HTMLButtonElement>(null);
  const { doc, loading, error, refresh } = useDocument(params.id);
  const processingStatus = doc?.processingStatus || "";
  // A certified doc still at awaiting_certification is about to start Act 2,
  // so the events hook keeps polling for it.
  const { events, error: eventError } = usePipelineEvents(
    doc?.id === params.id ? params.id : "",
    processingStatus,
    doc?.currentRepository === "certified",
    doc?.currentRepository,
  );
  const [leftTab, setLeftTab] = useState<"pipeline" | "summary" | "logs" | "metrics" | "cost">("pipeline");
  useEffect(() => {
    content.current?.scrollTo(0, 0);
  }, [leftTab]);
  const [summaryPayload, setSummaryPayload] = useState<SummaryPayload | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [summaryAttempt, setSummaryAttempt] = useState(0);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const role = getUser()?.role;
  const isAdmin = role === "admin";
  const certified = doc?.currentRepository === "certified";

  /* ─── Lifecycle contract (§4) ─── */
  const coverageReady = certified && processingStatus === "processing_complete";
  const canAsk = coverageReady && (isAdmin || role === "reviewer");
  const isAwaitingCert = processingStatus === "awaiting_certification" && doc?.currentRepository === "pending_review";
  // A reviewer's part ends at "Approve as reviewer"; after that only an admin can certify.
  const [waitingForAdmin, setWaitingForAdmin] = useState(false);
  useEffect(() => {
    if (!isAwaitingCert || role !== "reviewer") return;
    let active = true;
    api.get(`/review/${params.id}/state`, { fresh: true })
      .then(({ data }) => { if (active) setWaitingForAdmin(data?.finalStatus === "reviewer_approved"); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [isAwaitingCert, role, params.id]);

  /* ─── Switch to summary tab when processing completes ─── */
  useEffect(() => {
    if (coverageReady) setLeftTab("summary");
    else setLeftTab(tab => tab === "summary" || tab === "cost" ? "pipeline" : tab);
  }, [coverageReady]);

  /* ─── Load summary data when complete ─── */
  useEffect(() => {
    if (!coverageReady) {
      setSummaryPayload(null);
      return;
    }
    let active = true;
    setSummaryError("");
    setSummaryLoading(true);
    getDocumentSummary(params.id)
      .then((r) => { if (active) setSummaryPayload(r.data); })
      .catch(err => { if (!active) return; setSummaryPayload(null); setSummaryError(String(err.response?.data?.message || "Could not load coverage.")); })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [params.id, coverageReady, summaryAttempt]);

  if (loading && !doc) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          color: "var(--text-muted)",
        }}
      >
        <Loader2 size={24} className="animate-spin" style={{ marginRight: 8 }} />
        Loading document…
      </div>
    );
  }

  if (error && !doc) {
    return (
      <div role="alert" className="notice m-6 flex flex-wrap gap-3">
        {error}
        <button className="underline" onClick={refresh}>Retry</button>
        <Link href="/documents" className="underline">Back to documents</Link>
      </div>
    );
  }

  if (!doc) return null;

  const tabs: { key: typeof leftTab; label: string }[] = [
    { key: "pipeline", label: "Pipeline" },
    { key: "logs", label: "Logs" },
    { key: "metrics", label: "Metrics" },
  ];

  // Add summary tab when processing is complete
  if (coverageReady) {
    tabs.unshift({ key: "summary", label: "Coverage" });
    if (isAdmin) tabs.push({ key: "cost", label: "Cost" });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100dvh - var(--topbar-height))" }}>
      {/* ═══ Document Header ═══ */}
      <header className="document-title"
        style={{
          minHeight: 60, flexWrap: "wrap",
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          padding: "10px var(--gutter)",
          gap: 12,
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          aria-label="Back to documents" onClick={() => router.push("/documents")}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--text-muted)",
            padding: 4,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
          }}
        >
          <ChevronLeft size={20} />
        </button>

        <FileText size={20} style={{ color: "var(--text-muted)", flexShrink: 0 }} />

        <span
          title={doc.originalFilename}
          style={{
            fontSize: 16,
            fontWeight: 600,
            color: "var(--text-primary)",
            maxWidth: "40%",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            letterSpacing: "-0.01em",
          }}
        >
          {doc.originalFilename}
        </span>

        {doc.documentType ? <TypePill type={doc.documentType} /> : null}
        {!coverageReady && <DocumentStatusBadge status={documentStatus(doc)} />}

        <div style={{ flex: 1 }} />

        {isAwaitingCert && role === "reviewer" && (waitingForAdmin
          ? <span className="action" aria-disabled="true" title="You approved this document. An admin needs to certify it."
              style={{ opacity: .65, cursor: "default", pointerEvents: "none" }}>Waiting for admin</span>
          : <Link className="action" href={`/review/${params.id}`}>Open review</Link>
        )}

        <DeleteDocumentButton documentId={params.id} filename={doc.originalFilename} role={role}
          archived={doc.currentRepository === "archived"}
          onDone={(action) => action === "archived" ? router.push("/documents") : window.location.reload()} />

        {coverageReady && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              fontWeight: 500,
              color: "var(--state-done)",
              paddingBlock: 4,
            }}
          >
            <ShieldCheck size={14} />
            Certified
          </div>
        )}
        {doc?.warrantyType && <WarrantyTypeBadge warrantyType={doc.warrantyType} />}
      </header>

      {error && <div role="alert" className="notice">{error} <button className="underline" onClick={refresh}>Retry</button></div>}
      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        {/* ─── Left column (workspace) ─── */}
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
          }}
        >
          {/* Tab bar */}
          <div className="document-tabs"
            style={{
              display: "flex",
              gap: 0, overflowX: "auto",
              padding: "0 var(--gutter)",
              borderBottom: "1px solid var(--border)",
              flexShrink: 0,
              background: "var(--bg-surface)",
            }}
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={leftTab === tab.key}
                onClick={() => setLeftTab(tab.key)}
                style={{
                  padding: "14px 16px",
                  background: "none",
                  border: "none",
                  borderBottom:
                    leftTab === tab.key
                      ? "2px solid var(--accent)"
                      : "2px solid transparent",
                  color:
                    leftTab === tab.key
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  fontSize: 13,
                  fontWeight: leftTab === tab.key ? 600 : 400,
                  cursor: "pointer",
                  transition: "all 150ms ease",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div ref={content} style={{ flex: 1, overflowY: "auto", background: "var(--bg-page)" }}>
            {leftTab === "pipeline" && (
              <div className="px-5 py-2">
                {eventError && <p className="notice" role="alert">{eventError}</p>}
                <Timeline doc={doc} events={events} />
              </div>
            )}
            {/* Required fields form at awaiting_certification */}
            {isAwaitingCert && isAdmin && (
              // Keep unsaved fields mounted when inspecting logs or metrics.
              <div hidden={leftTab !== "pipeline"} style={{ padding: 24 }}>
                <ApprovalCard
                  docId={params.id}
                  document={doc}
                  masterSchema={doc.masterSchemaJson}
                  onApproved={refresh}
                />
              </div>
            )}

            {leftTab === "pipeline" && (
              <div style={{ height: "100%", minHeight: 500 }}>
                <PipelineTab
                  events={events}
                  processingStatus={certified && doc.processingStatus === "awaiting_certification" ? "processing" : doc.processingStatus}
                  repository={doc.currentRepository}
                  masterSchema={doc.masterSchemaJson}
                  filename={doc.originalFilename}
                  docId={params.id}
                  onViewSummary={coverageReady ? () => setLeftTab("summary") : undefined}
                  onAskQuestions={canAsk ? () => chatTrigger.current?.click() : undefined}
                />
              </div>
            )}

            {leftTab === "summary" && coverageReady && (
              <div className="coverage-content">
                {summaryLoading ? (
                  <CoverageSkeleton />
                ) : summaryPayload ? (
                  <CoverageExplorer summary={summaryPayload} />
                ) : (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: 200,
                      color: "var(--text-muted)",
                      fontSize: 13,
                    }}
                  >
                    {summaryError ? <p role="alert" className="notice">{summaryError} <button className="underline" onClick={() => setSummaryAttempt(n => n + 1)}>Retry</button></p> : "Coverage data is not available"}
                  </div>
                )}
              </div>
            )}

            {leftTab === "cost" && coverageReady && isAdmin && (
              <div style={{ padding: 24 }}>
                <CostView documentId={params.id} />
              </div>
            )}

            {leftTab === "logs" && (
              <div style={{ padding: 24 }}>
                <LogsView events={events} />
              </div>
            )}

            {leftTab === "metrics" && (
              <div style={{ padding: 24 }}>
                <MetricsView events={events} document={doc} />
              </div>
            )}
          </div>
        </div>

        {canAsk && <DocumentFloatingChat key={params.id} triggerRef={chatTrigger} docId={params.id} filename={doc.originalFilename} document={doc} />}
      </div>
    </div>
  );
}
