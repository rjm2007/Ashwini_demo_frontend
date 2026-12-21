"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

import { FileText, Upload, Search } from "lucide-react";
import api from "../../../lib/api";
import DocumentStatusBadge, { documentStatus } from "@/components/DocumentStatusBadge";
import EmptyState from "@/components/EmptyState";
import TypePill from "../../../components/ui/TypePill";

import { useAuth } from "../../../hooks/useAuth";
import BandHeader from "../../../components/layout/BandHeader";
import type { DocumentDetail } from "../../../lib/types";
import DeleteDocumentButton from "../../../components/documents/DeleteDocumentButton";

import { isResting } from "@/hooks/useDocument";
import styles from "./library.module.css";

function vehicleName(doc: DocumentDetail) {
  return [doc.year, doc.make, doc.model].filter(Boolean).join(" ");
}

function relativeDate(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString();
}

export default function DocumentsPage() {
  const [filter, setFilter] = useState("All");
  const [total, setTotal] = useState(0);
  const { user } = useAuth();
  const [documents, setDocuments] = useState<DocumentDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  // Every logged-in role can upload; uploads land in the review queue.
  const showUpload = !!user;
  const role: string | undefined = user?.role;
  const canManage = role === "admin" || role === "reviewer";
  const showArchived = filter === "Archived";

  const latest = useRef(0);
  const fetchDocs = useCallback((fresh = false) => {
    const request = ++latest.current;
    api
      .get("/documents", { params: showArchived ? { repository: "archived", limit: 100 } : { limit: 100 }, fresh })
      .then((r) => {
        if (request !== latest.current) return;
        setDocuments(r.data.data || []);
        setTotal(r.data.total ?? r.data.data?.length ?? 0);
        setLoadError("");
      })
      // Clearing the list on failure made a broken API look like an empty
      // workspace. Keep whatever was last shown and surface the error instead —
      // this also polls every 10s, so one blip must not wipe the table.
      .catch(e => {
        if (request === latest.current) setLoadError(String(e.response?.data?.message || "Could not refresh documents."));
      })
      .finally(() => { if (request === latest.current) setLoading(false); });
  }, [showArchived]);

  // A restore may finish after the user has switched away from Archived.
  // Refresh whichever view is now active, and ignore a completion after unmount.
  const activeView = useRef<typeof fetchDocs | null>(null);
  useEffect(() => {
    activeView.current = fetchDocs;
    setLoading(true);
    setDocuments([]);
    setLoadError("");
    fetchDocs();
    return () => { activeView.current = null; latest.current++; };
  }, [fetchDocs]);

  // Keep the 10s refresh only while at least one listed document is still
  // moving through the pipeline. A certified doc parked at
  // awaiting_certification is about to start Act 2, so it counts as moving.
  const anyInFlight = documents.some(doc => !isResting(doc));
  useEffect(() => {
    if (!anyInFlight) return;
    const interval = setInterval(() => fetchDocs(true), 10000); // live while processing
    return () => clearInterval(interval);
  }, [anyInFlight, fetchDocs]);

  const term = search.trim().toLowerCase();
  const filtered = documents.filter(doc => {
    const status = documentStatus(doc);
    if (filter === "Processed" && status !== "processing_complete") return false;
    if (filter === "Pending review" && status !== "pending_review" && status !== "reviewer_approved") return false;
    if (filter === "Failed" && status !== "failed") return false;
    if (filter === "Archived" && status !== "archived") return false;
    return [doc.originalFilename, vehicleName(doc), doc.id].some(value => value.toLowerCase().includes(term));
  });

  return <>
    <BandHeader title="Documents" count={loading || loadError ? undefined : total}
      subtitle={!loading && !loadError && total > documents.length ? "Showing the latest " + documents.length + " uploads" : undefined}
      action={showUpload && <Link href="/upload" className="action"><Upload size={16} />Upload warranty</Link>} />
    <div className="library document-library">
      <div className="library-tools">
        <div className={`segments ${styles.filters}`} role="group" aria-label="Filter documents">
          {["All","Processed","Pending review","Failed", ...(canManage ? ["Archived"] : [])].map(item =>
            <button type="button" key={item} aria-pressed={item === filter} onClick={() => setFilter(item)}>{item}</button>)}
        </div>
        <label className="file-search">
          <Search size={17} />
          <input className="max-sm:!text-base" type="search" aria-label="Search documents" placeholder="Search files or vehicles" value={search} onChange={e => setSearch(e.target.value)} />
        </label>
      </div>
      {loadError && <div role="alert" className="notice">{loadError} <button className="underline" onClick={() => fetchDocs(true)}>Retry</button></div>}
      <div className="card table-scroll">
        {loading ? <p className="animate-breathe p-8" role="status">Loading warranties…</p>
        : filtered.length ? <table className="data-table">
          <thead><tr>{["Document","Type","Coverages","Status","Uploaded", ...(canManage ? [""] : [])].map((h, i) => <th scope="col" key={h || i}>{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
          <tbody>{filtered.map(doc => <tr key={doc.id}>
            <td><Link className="file-link" href={"/documents/" + doc.id}>
              <FileText size={18} />
              <span title={`${doc.originalFilename} · ${doc.id}`}>
                <span className="line-clamp-2">{doc.originalFilename}</span>
                {vehicleName(doc) ? <small>{vehicleName(doc)}</small> : <code>{doc.id.slice(0, 8)}</code>}
              </span>
            </Link></td>
            <td><TypePill type={doc.documentType || "generic_document"} /></td>
            <td className="tnum">{doc.coverageCount ?? 0}<span className="count-suffix"> {doc.coverageCount === 1 ? "coverage" : "coverages"}</span></td>
            <td><DocumentStatusBadge status={documentStatus(doc)} /></td>
            <td>{relativeDate(doc.uploadedAt)}</td>
            {canManage && <td style={{ textAlign: "right" }}>
              <DeleteDocumentButton compact={!showArchived} documentId={doc.id} filename={doc.originalFilename} role={role}
                archived={doc.currentRepository === "archived"} onDone={() => {
                  if (activeView.current === fetchDocs) {
                    setDocuments(rows => rows.filter(row => row.id !== doc.id));
                    setTotal(count => Math.max(0, count - 1));
                  }
                  activeView.current?.(true);
                }} />
            </td>}
          </tr>)}</tbody>
        </table>
        : !loadError && (documents.length ? <EmptyState icon={Search} title="No matching documents" description="Try a different file, vehicle or filter." />
          : showArchived ? <EmptyState icon={FileText} title="No archived documents" description="Deleted warranties will appear here." />
          : <EmptyState icon={FileText} title="No warranties uploaded" description="Upload a PDF to send it for review." action={showUpload ? { href: "/upload", label: "Upload warranty" } : undefined} />)}
      </div>
    </div>
  </>;
}
