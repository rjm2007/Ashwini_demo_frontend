"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { archiveDocument, restoreDocument } from "../../lib/api";

/**
 * Delete (archive) for admins and reviewers; Restore for admins.
 * Archiving removes the warranty from chat search, the defect panel and the duplicate
 * checks, but keeps the file and drivers' past defects so an admin can restore it.
 */
export default function DeleteDocumentButton({ documentId, filename, archived, role, onDone, compact }: {
  documentId: string;
  filename: string;
  archived: boolean;
  role?: string;
  onDone?: (action: "archived" | "restored") => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal(); else dialog.current?.close();
  }, [open]);

  const canDelete = !archived && (role === "admin" || role === "reviewer");
  const canRestore = archived && role === "admin";
  if (!canDelete && !canRestore) return null;

  const message = (e: any, fallback: string) =>
    String(e?.response?.data?.message?.message || e?.response?.data?.message || fallback);

  if (canRestore) {
    return <span style={{ display: "inline-flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", gap: 8, maxWidth: "100%", overflowWrap: "anywhere" }}>
      <button type="button" className="icon-button" style={compact ? undefined : { width: "auto", padding: "0 12px", gap: 6 }}
        aria-label={`Restore ${filename}`} title="Restore" disabled={busy}
        onClick={async () => {
          setBusy(true); setError("");
          try { await restoreDocument(documentId); onDone?.("restored"); }
          catch (e) { setError(message(e, "Could not restore this document.")); }
          finally { setBusy(false); }
        }}>
        <RotateCcw size={16} />{!compact && (busy ? "Restoring…" : "Restore")}
      </button>
      {error && <span role="alert" style={{ color: "var(--state-failed)", fontSize: 12, maxWidth: 260 }}>{error}</span>}
    </span>;
  }

  return <>
    <button type="button" className="icon-button" aria-label={`Delete ${filename}`} title="Delete"
      style={{ color: "var(--state-failed)", ...(compact ? {} : { width: "auto", padding: "0 12px", gap: 6 }) }}
      onClick={() => { setError(""); setReason(""); setOpen(true); }}>
      <Trash2 size={16} />{!compact && "Delete"}
    </button>
    <dialog ref={dialog} onCancel={e => { if (busy) e.preventDefault(); }} onClose={() => setOpen(false)} aria-labelledby={`del-${documentId}`}
      style={{ background: "var(--bg-surface)", color: "var(--text-primary)", border: "1px solid var(--border)",
        textAlign: "left", borderRadius: "var(--r-lg)", padding: "clamp(16px, 5vw, 24px)", width: "min(440px, 92vw)", boxShadow: "var(--shadow-lg)" }}>
      <form method="dialog" onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true); setError("");
        try { await archiveDocument(documentId, reason || undefined); setOpen(false); onDone?.("archived"); }
        catch (err) { setError(message(err, "Could not delete this document.")); }
        finally { setBusy(false); }
      }}>
        <h2 id={`del-${documentId}`} style={{ fontSize: 17, fontWeight: 650, marginBottom: 8 }}>Delete this document?</h2>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: 14, overflowWrap: "anywhere" }}>
          <strong style={{ color: "var(--text-primary)" }}>{filename}</strong> will be removed from search, the defect panel and the
          documents list. Drivers&apos; earlier defect answers are kept, and an admin can restore it from the Archived view.
        </p>
        <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }} htmlFor={`reason-${documentId}`}>
          Reason (optional)
        </label>
        <textarea className="max-sm:!text-base" id={`reason-${documentId}`} value={reason} disabled={busy} maxLength={500} rows={3} onChange={e => setReason(e.target.value)}
          placeholder="e.g. Outdated contract, uploaded by mistake"
          style={{ width: "100%", background: "var(--bg-sunk, var(--bg-page))", border: "1px solid var(--border)", borderRadius: "var(--r-md)",
            color: "var(--text-primary)", padding: "8px 10px", fontSize: 13, resize: "vertical" }} />
        {error && <p role="alert" className="notice" style={{ marginTop: 12 }}>{error}</p>}
        <div style={{ display: "flex", flexWrap: "wrap-reverse", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
          <button type="button" disabled={busy} className="icon-button" style={{ width: "auto", padding: "0 14px" }} onClick={() => setOpen(false)}>Cancel</button>
          <button type="submit" className="action" disabled={busy}
            style={{ background: "var(--state-failed)", color: "var(--text-inverse)" }}>{busy ? "Deleting…" : "Delete document"}</button>
        </div>
      </form>
    </dialog>
  </>;
}
