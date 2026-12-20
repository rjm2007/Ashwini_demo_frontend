export default function CertifyGate({ repository, processingStatus }: {
  repository: string;
  processingStatus: string;
}) {
  // Display the human decision here. The approval form owns certification.
  const label = repository === "rejected" ? "Review rejected"
    : repository === "archived" ? "Archived"
    : repository === "certified" ? "Certified"
    : processingStatus === "awaiting_certification" ? "Waiting for review"
    : "Human review required";
  return (
    <div className="flex items-center gap-3 my-4">
      <div className="flex-1 h-px bg-[var(--border)]" />
      <span className="text-xs text-[var(--text-secondary)]">{label}</span>
      <div className="flex-1 h-px bg-[var(--border)]" />
    </div>
  );
}
