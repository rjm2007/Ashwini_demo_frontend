"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import api from "../../../../lib/api";
import MetadataEditor from "../../../../components/MetadataEditor";

function StatusBanner({ finalStatus }: { finalStatus?: string }) {
  const status = (finalStatus || "in_review").toLowerCase();
  let bg = "var(--info-bg)";
  let border = "var(--info-bg)";
  let color = "var(--info)";
  let text = "Pending reviewer approval";

  if (status === "reviewer_approved") {
    bg = "var(--info-bg)";
    border = "var(--info)";
    color = "var(--info)";
    text = "Approved by a reviewer · waiting for an admin to certify";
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

export default function ReviewDetailPage({ params }: { params: { id: string } }) {
  const [document, setDocument] = useState<any>(null);
  const [pdfUrl, setPdfUrl] = useState("");
  const [state, setState] = useState<any>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = async () => {
    const [docResponse, stateResponse, urlResponse] = await Promise.all([
      api.get(`/documents/${params.id}`),
      api.get(`/review/${params.id}/state`),
      api.get(`/documents/${params.id}/pdf-url`).catch(err => {
        setPdfError(String(err.response?.data?.message || "No PDF preview available."));
        return { data: { url: "" } };
      })
    ]);
    setDocument(docResponse.data);
    setState(stateResponse.data);
    setPdfUrl(urlResponse.data.url || "");
  };

  useEffect(() => {
    refresh().catch(err => {
      setLoadError(String(err.response?.data?.message || "Could not load this review."));
      setDocument(null);
      setState(null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const runAction = async (kind: "reviewer-approve" | "admin-approve" | "reject") => {
    if (!window.confirm("Are you sure?")) return;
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
      await refresh();
      setMessage("Action completed successfully.");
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

  if (loadError) return <div role="alert" className="notice m-6">{loadError}</div>;
  if (!document || !state) return <div role="status" className="card p-8 m-6 animate-breathe">Loading review…</div>;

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
    <div className="animate-page-in library">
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
            <span className="truncate text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {document?.originalFilename || "PDF Preview"}
            </span>
            {pdfUrl ? (
              <a aria-label="Open PDF in a new tab" href={pdfUrl} target="_blank" rel="noreferrer" style={{ color: "var(--text-muted)" }}>
                <Download size={14} />
              </a>
            ) : null}
          </div>
          {pdfUrl ? (
            <iframe title="pdf" src={pdfUrl} style={{ width: "100%", height: "min(76dvh,880px)", border: "none" }} />
          ) : (
            <p style={{ padding: 24, color: "var(--text-muted)" }}>{pdfError || "No PDF preview available."}</p>
          )}
        </div>

        <div className="lg:flex-1 lg:min-w-0">
          <StatusBanner finalStatus={state?.finalStatus} />

          <p
            className="mb-2 text-xs font-bold uppercase tracking-wide"
            style={{ color: "var(--text-muted)" }}
          >
            Document Details
          </p>
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <MetadataEditor document={document} readOnly={false} />
          </div>

          <div className="card" style={{ padding: 16 }}>
            <h2 className="mb-3 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Review Actions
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

            {(state?.canReviewerApprove || state?.canAdminApprove || state?.canReject) && (
              <>
                <label htmlFor="review-comment" className="mb-1 block text-sm" style={{ color: "var(--text-secondary)" }}>
                  Add a comment (optional)
                </label>
                <textarea
                  id="review-comment" value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Describe your decision..."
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

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {state?.canReviewerApprove && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("reviewer-approve")}
                  style={{
                    width: "100%",
                    padding: "10px",
                    backgroundColor: busy ? "var(--bg-raised)" : "var(--accent)",
                    color: busy ? "var(--text-secondary)" : "var(--accent-fg)",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 600,
                    cursor: busy ? "not-allowed" : "pointer"
                  }}
                >
                  {busy ? "Processing..." : "Approve as Reviewer"}
                </button>
              )}
              {state?.canAdminApprove && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("admin-approve")}
                  style={{
                    width: "100%",
                    padding: "10px",
                    backgroundColor: busy ? "var(--bg-raised)" : "var(--state-done)",
                    color: busy ? "var(--text-secondary)" : "var(--accent-fg)",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 600,
                    cursor: busy ? "not-allowed" : "pointer"
                  }}
                >
                  {busy ? "Processing..." : "Certify Document"}
                </button>
              )}
              {state?.canReject && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("reject")}
                  style={{
                    width: "100%",
                    padding: "10px",
                    backgroundColor: "transparent",
                    color: "var(--state-failed)",
                    border: "1px solid var(--state-failed)",
                    borderRadius: 8,
                    fontWeight: 600,
                    cursor: busy ? "not-allowed" : "pointer"
                  }}
                >
                  {busy ? "Processing..." : "Reject"}
                </button>
              )}
              {!state?.canReviewerApprove &&
                !state?.canAdminApprove &&
                !state?.canReject && (
                  <p style={{ fontSize: 13, color: "var(--text-muted)" }}>No further actions available</p>
                )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
