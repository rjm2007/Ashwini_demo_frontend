"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import api from "../../../../lib/api";
import MetadataEditor from "../../../../components/MetadataEditor";

function StatusBanner({ finalStatus }: { finalStatus?: string }) {
  const status = (finalStatus || "in_review").toLowerCase();
  let bg = "var(--info-bg)";
  let border = "var(--info-bg)";
  let color = "var(--info)";
  let text = "Step 1 of 2 · waiting for review";

  if (status === "reviewer_approved") {
    bg = "var(--info-bg)";
    border = "var(--info)";
    color = "var(--info)";
    text = "Step 2 of 2 · review approved, waiting for an admin to certify";
  } else if (status === "certified") {
    bg = "var(--success-bg)";
    border = "var(--success-bg)";
    color = "var(--state-done)";
    text = "Document certified";
  } else if (status === "rejected") {
    bg = "var(--error-bg)";
    border = "var(--state-failed)";
    color = "var(--state-failed)";
    text = "Document rejected";
  }

  return (
    <div
      style={{
        backgroundColor: bg,
        border: `1px solid ${border}`,
        borderRadius: 8,
        padding: "10px 16px",
        marginBottom: 16
      }}
    >
      <p style={{ fontSize: 14, fontWeight: 600, color }}>{text}</p>
    </div>
  );
}

const decisions = {
  "reviewer-approve": { label: "Approve review", note: "Step 1 of 2. An admin certifies it next.", done: "Approved for certification." },
  "admin-approve": { label: "Certify", note: "Step 2 of 2. Drivers can use this warranty once processing finishes.", done: "Warranty certified." },
  reject: { label: "Reject", note: "This warranty will leave the review queue.", done: "Warranty rejected." },
};
type Decision = keyof typeof decisions;

export default function ReviewDetailPage({ params }: { params: { id: string } }) {
  return <Review key={params.id} params={params} />;
}

function Review({ params }: { params: { id: string } }) {
  const [pendingEdits, setPendingEdits] = useState(false);
  const [decision, setDecision] = useState<Decision>("reviewer-approve");
  const confirm = useRef<HTMLDialogElement>(null);
  const [document, setDocument] = useState<any>(null);
  const [pdfUrl, setPdfUrl] = useState("");
  const [state, setState] = useState<any>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    const [docResponse, stateResponse, preview] = await Promise.all([
      api.get(`/documents/${params.id}`, { fresh: true }),
      api.get(`/review/${params.id}/state`, { fresh: true }),
      api.get(`/documents/${params.id}/pdf-url`)
        .then(({ data }) => ({ url: data.url || "", error: "" }))
        .catch(err => ({ url: "", error: String(err.response?.data?.message || "No PDF preview available.") })),
    ]);
    setDocument(docResponse.data);
    setState(stateResponse.data);
    setPdfUrl(preview.url);
    setPdfError(preview.error);
  }, [params.id]);

  const loadReview = useCallback(() => {
    setLoadError("");
    setDocument(null);
    refresh().catch(err => {
      setLoadError(String(err.response?.data?.message || "Could not load this review."));
    });
  }, [refresh]);

  useEffect(loadReview, [loadReview]);

  const runAction = async (kind: Decision) => {
    confirm.current?.close();
    if (busy || pendingEdits) return;
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      if (kind === "reject") {
        await api.post(`/review/${params.id}/reject`, {
          reason: comment || "Missing coverage details."
        });
      } else if (kind === "reviewer-approve") {
        await api.post(`/review/${params.id}/reviewer-approve`, {
          comment: comment || "Looks good."
        });
      } else {
        await api.post(`/review/${params.id}/admin-approve`, {
          comment: comment || "Certified."
        });
      }
      setComment("");
      setMessage(decisions[kind].done);
      // The server already committed this decision. A failed refresh must
      // never prompt the reviewer to submit it again.
      try {
        await refresh();
      } catch {
        setLoadError(`${decisions[kind].done} Could not reload the updated review.`);
      }
    } catch (err: unknown) {
      setFailed(true);
      // Show the server's reason (e.g. "A certified warranty for Volvo VNL 2020
      // already exists.") instead of a generic retry prompt that would fail again.
      const e = err as { response?: { data?: { message?: string | string[] } } };
      const serverMessage = e?.response?.data?.message;
      setMessage(
        (Array.isArray(serverMessage) ? serverMessage.join(" ") : serverMessage) ||
          "Action failed. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <div role="alert" className="notice m-6 flex flex-wrap gap-3">
    {loadError}
    <button className="underline" onClick={loadReview}>Reload review</button>
    <Link href="/review" className="underline">Back to queue</Link>
  </div>;
  if (!document || !state) return <div role="status" className="card p-8 m-6 animate-breathe">Loading review…</div>;

  const allowed = ([
    state.canReviewerApprove && "reviewer-approve",
    state.canAdminApprove && "admin-approve",
    state.canReject && "reject",
  ] as const).filter((kind): kind is Decision => Boolean(kind));

  const textareaStyle = {
    width: "100%",
    padding: "8px 12px",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 14,
    fontFamily: "inherit", background: "var(--bg-sunk)",
    resize: "vertical" as const,
    minHeight: 72,
    boxSizing: "border-box" as const
  };

  return (
    <div className="animate-page-in library [overflow-wrap:anywhere]">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="card lg:w-[52%] lg:sticky lg:top-[76px]" style={{ overflow: "hidden", flexShrink: 0 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "12px 16px",
              backgroundColor: "var(--bg-raised)",
              borderBottom: "1px solid var(--border)"
            }}
          >
            <span title={document.originalFilename} className="line-clamp-2 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {document?.originalFilename || "PDF Preview"}
            </span>
            {pdfUrl ? (
              <a className="icon-button shrink-0" aria-label="Open PDF in a new tab" href={pdfUrl} target="_blank" rel="noreferrer" style={{ color: "var(--text-muted)" }}>
                <ExternalLink size={17} />
              </a>
            ) : null}
          </div>
          {pdfUrl ? (
            <iframe title="Warranty preview" src={pdfUrl} style={{ width: "100%", height: "min(76dvh,880px)", border: "none" }} />
          ) : (
            <p style={{ padding: 24, color: "var(--text-muted)" }}>{pdfError || "No PDF preview available."}</p>
          )}
        </div>

        <div className="lg:flex-1 lg:min-w-0">
          <StatusBanner finalStatus={state?.finalStatus} />

          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <h2 className="mb-3 text-base font-semibold">Vehicle details</h2>
            <MetadataEditor key={document.updatedAt || document.id} document={document} disabled={busy} onPendingChange={setPendingEdits} />
          </div>

          <div className="card" style={{ padding: 16 }}>
            <h2 className="mb-3 text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Review decision
            </h2>

            {message ? (
              <p
                role={failed ? "alert" : "status"} className="mb-3 text-sm"
                style={{
                  color: failed ? "var(--state-failed)" : "var(--state-done)"
                }}
              >
                {message}
              </p>
            ) : null}

            {allowed.length > 0 && (
              <>
                <label htmlFor="review-comment" className="mb-1 block text-sm" style={{ color: "var(--text-secondary)" }}>
                  Add a comment (optional)
                </label>
                <textarea
                  id="review-comment" className="max-sm:!text-base" disabled={busy} value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Explain your decision…"
                  rows={3}
                  style={{ ...textareaStyle, marginBottom: 12 }}
                  onFocus={(e) => {
                    e.target.style.borderColor = "var(--accent)";
                    e.target.style.boxShadow = "0 0 0 3px var(--accent-soft)";
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = "var(--border)";
                    e.target.style.boxShadow = "none";
                  }}
                />
              </>
            )}

            {pendingEdits && allowed.length > 0 && (
              <p role="status" className="mb-3 text-sm text-[var(--warning)]">Save or discard your vehicle edits before deciding.</p>
            )}
            <div className="grid gap-2">
              {allowed.map(kind => (
                <button
                  key={kind} type="button" className="action" disabled={busy || pendingEdits}
                  onClick={() => { setDecision(kind); confirm.current?.showModal(); }}
                  style={kind === "reject" ? {
                    background: "transparent", color: "var(--state-failed)", border: "1px solid currentColor",
                  } : undefined}
                >
                  {busy && decision === kind ? "Processing…" : decisions[kind].label}
                </button>
              ))}
              {!allowed.length && String(state.finalStatus || "").toLowerCase() === "reviewer_approved" && (
                <p role="status" className="text-sm text-[var(--text-secondary)]">Waiting for admin. An admin certifies this warranty next.</p>
              )}
              {!allowed.length && <Link className="text-sm text-[var(--accent)]" href="/review">Back to review queue →</Link>}
            </div>
          </div>
        </div>
      </div>
      <dialog ref={confirm} aria-labelledby="confirm-title" className="w-[min(420px,92vw)] !p-5">
        <h2 className="text-lg font-semibold" id="confirm-title">{decisions[decision].label}?</h2>
        <p className="mt-3 font-medium">{document.originalFilename}</p>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{decisions[decision].note}</p>
        {decision === "reject" && <p className="mt-3 text-sm"><span className="block text-[var(--text-muted)]">Reason</span>{comment || "Missing coverage details."}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" className="px-3 py-2" onClick={() => confirm.current?.close()}>Cancel</button>
          <button
            type="button" className="action" onClick={() => runAction(decision)}
            style={decision === "reject" ? { background: "var(--state-failed)" } : undefined}
          >
            {decisions[decision].label}
          </button>
        </div>
      </dialog>
    </div>
  );
}
