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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/review/pending")
      .then((response) => setItems(Array.isArray(response.data) ? response.data : []))
      .catch(e => setError(String(e.response?.data?.message || "Could not load the review queue.")))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="animate-page-in">
      <BandHeader
        title="Review queue"
        subtitle="Check the original PDF and vehicle details before making a decision."
        count={loading || error ? undefined : items.length}
      />

      <div className="library">
      {error ? <div className="notice" role="alert">{error}</div> : loading ? (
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
            <thead><tr>{["Document","Vehicle","Uploaded","Status","Action"].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{items.map(item => {
              const doc = item.document || item;
              const id = item.documentId || item.id;
              const filename = doc.originalFilename || item.originalFilename || "Document " + id;
              const meta = doc.metadataJson || item.metadataJson || {};
              const uploaded = doc.uploadedAt || item.uploadedAt;
              return <tr key={id}>
                <td><div className="file-link"><FileText size={18} /><span>{filename}</span></div></td>
                <td>{[meta.make || doc.make, meta.model || doc.model, meta.year || doc.year].filter(Boolean).join(" ") || "Not recorded"}</td>
                <td>{uploaded ? new Date(uploaded).toLocaleDateString() : "—"}</td>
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
