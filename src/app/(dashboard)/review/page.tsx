"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardCheck, FileText } from "lucide-react";
import api from "../../../lib/api";
import DocumentStatusBadge from "../../../components/DocumentStatusBadge";
import EmptyState from "../../../components/EmptyState";
import LoadingSkeleton from "../../../components/LoadingSkeleton";
import BandHeader from "../../../components/layout/BandHeader";

export default function ReviewPage() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setError("");
    setLoading(true);
    api
      .get("/review/pending", { fresh: attempt > 0 })
      .then((response) => active && setItems(Array.isArray(response.data) ? response.data : []))
      .catch(e => active && setError(String(e.response?.data?.message || "Could not load the review queue.")))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <div className="animate-page-in">
      <BandHeader
        title="Review queue"
        count={loading || error ? undefined : items.length}
      />

      <div className="library">
      {error ? <div className="notice" role="alert">{error} <button className="underline" onClick={() => setAttempt(n => n + 1)}>Retry</button></div> : loading ? (
        <LoadingSkeleton type="card" count={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No documents pending review"
          description="Documents will appear here once they are processed and ready."
        />
      ) : (
        <div className="card table-scroll">
          <table className="data-table">
            <thead><tr>{["Document","Vehicle","Updated","Status","Action"].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{items.map(item => {
              const doc = item.document || item;
              const id = item.documentId || item.id;
              const filename = doc.originalFilename || item.originalFilename || "Document " + id;
              const meta = doc.metadataJson || item.metadataJson || {};
              const updated = item.updatedAt || doc.updatedAt || doc.uploadedAt || item.uploadedAt;
              return <tr key={id}>
                <td><div className="file-link"><FileText size={18} /><span title={filename} className="line-clamp-2">{filename}</span></div></td>
                <td className="[overflow-wrap:anywhere]">{[meta.make || doc.make, meta.model || doc.model, meta.year || doc.year].filter(Boolean).join(" ") || "Not recorded"}</td>
                <td>{updated ? <time dateTime={updated}>
                  {new Date(updated).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </time> : "—"}</td>
                <td><DocumentStatusBadge status={item.finalStatus || "pending_review"} /></td>
                <td><Link className="action" aria-label={"Review " + filename} href={"/review/" + id}>Review</Link></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
}
