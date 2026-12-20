import type { DocumentItem } from "@/lib/types";

const statuses: Record<string, [string, string]> = {
  in_review: ["Pending review", "info"],
  pending_review: ["Pending review", "info"],
  awaiting_certification: ["Awaiting review", "info"],
  ready_for_review: ["Ready for review", "info"],
  processing_complete: ["Processed", "state-done"],
  certified: ["Certified", "state-done"],
  reviewer_approved: ["Reviewer approved", "info"],
  rejected: ["Rejected", "state-failed"],
  failed: ["Failed", "state-failed"],
  uploaded: ["Uploaded", "info"],
  schema_extraction: ["Extracting", "info"],
};

export function documentStatus(doc: DocumentItem) {
  if (doc.currentRepository === "rejected" || doc.currentRepository === "archived") return doc.currentRepository;
  if (doc.processingStatus === "failed") return "failed";
  if (doc.currentRepository === "pending_review" || doc.currentRepository === "reviewer_approved") return doc.currentRepository;
  if (doc.currentRepository === "certified" && doc.processingStatus === "awaiting_certification") return "processing";
  return doc.processingStatus || "unknown";
}

export function statusColor(status: string) {
  return "var(--" + (statuses[status]?.[1] || "state-idle") + ")";
}

export default function DocumentStatusBadge({ status }: { status: string }) {
  const key = status?.toLowerCase() || "unknown";
  const [label] = statuses[key] || [key.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()), "state-idle"];
  return <span className="status-chip" style={{ color: statusColor(key) }}>
    <span aria-hidden className="status-point" />{label}
  </span>;
}
