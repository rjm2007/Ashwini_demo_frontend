"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { UploadCloud, FileText, CheckCircle, X, Copy, Clock } from "lucide-react";
import api from "../../lib/api";
import MonoChip from "../ui/MonoChip";

function isStaffUser(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const role = JSON.parse(localStorage.getItem("user") || "{}").role;
    return role === "admin" || role === "reviewer";
  } catch {
    return false;
  }
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

type ZoneState = "idle" | "selected" | "uploading" | "success" | "error" | "duplicate";

/** Shape of the backend's HTTP 409 body for a duplicate warranty. */
type DuplicateInfo = {
  message: string;
  duplicateOf?: {
    documentId: string;
    filename?: string;
    make?: string | null;
    model?: string | null;
    year?: number | string | null;
    status?: string | null;
  };
};

export default function DropZone({ onDocument }: { onDocument: (id?: string) => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [zoneState, setZoneState] = useState<ZoneState>("idle");
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [dragHover, setDragHover] = useState(false);
  const [duplicate, setDuplicate] = useState<DuplicateInfo | null>(null);

  const reset = () => {
    setFile(null);
    setDocumentId(null);
    onDocument();
    setError("");
    setDuplicate(null);
    setZoneState("idle");
    if (inputRef.current) inputRef.current.value = "";
  };

  const pickFile = (next?: File | null) => {
    if (!next) return;
    setFile(next);
    setError("");
    setDocumentId(null);
    onDocument();
    setDuplicate(null);
    setZoneState("selected");
  };

  const onUpload = async () => {
    if (!file) return;
    setZoneState("uploading");
    setError("");
    setDuplicate(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await api.post("/documents/upload", form);
      setDocumentId(response.data.documentId);
      onDocument(response.data.documentId);
      setZoneState("success");
      setFile(null);
      // No auto-redirect: the uploader should read the "waiting for review"
      // note. "View pipeline" below takes them on when they are ready.
    } catch (err: unknown) {
      const res = (err as { response?: { status?: number; data?: any } })?.response;
      if (res?.status === 409) {
        const data = (res.data || {}) as Partial<DuplicateInfo>;
        const m = Array.isArray(data.message) ? data.message.join(", ") : data.message;
        setDuplicate({
          message: m || "This warranty is already in the system.",
          duplicateOf: data.duplicateOf?.documentId ? data.duplicateOf : undefined,
        });
        setZoneState("duplicate");
        return;
      }
      const msg = (res?.data as { message?: string | string[] } | undefined)?.message || "Upload failed";
      setError(Array.isArray(msg) ? msg.join(", ") : String(msg));
      setZoneState("error");
    }
  };

  const zoneHeight = zoneState === "selected" || zoneState === "uploading" ? 96 : 254;
  const isDisabled = zoneState === "uploading";

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDisabled) setDragHover(true);
        }}
        onDragLeave={() => setDragHover(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragHover(false);
          if (!isDisabled) pickFile(e.dataTransfer.files?.[0]);
        }}
        style={{
          height: zoneHeight,
          borderRadius: "var(--r-lg)",
          border: `2px dashed ${zoneState === "error" || zoneState === "duplicate" ? "var(--state-failed)" : dragHover ? "var(--accent)" : "var(--border-accent)"}`,
          background: dragHover ? "var(--accent-soft)" : "radial-gradient(ellipse at 50% 0%, var(--accent-soft), transparent 76%), var(--bg-surface)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          opacity: isDisabled ? 0.6 : 1,
          transition: "all 0.2s ease",
          cursor: isDisabled ? "not-allowed" : "pointer"
        }}
        onClick={() => !isDisabled && zoneState !== "selected" && inputRef.current?.click()}
      >
        {isDisabled && <UploadCloud className="animate-breathe" />}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          style={{ display: "none" }}
          onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }}
        />

        {zoneState === "idle" || zoneState === "error" || zoneState === "duplicate" ? (
          <>
            <UploadCloud size={42} strokeWidth={1.6} className="mb-4 text-[var(--accent)]" />
            <p style={{ fontSize: 14, color: "var(--text-secondary)", margin: 0 }}>Drop a warranty PDF here</p>
            <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0" }}>or</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              style={{
                fontSize: 13,
                color: "var(--accent)",
                border: "1px solid var(--accent)",
                borderRadius: 6,
                background: "transparent",
                padding: "6px 14px",
                cursor: "pointer"
              }}
            >
              Browse files
            </button>
          </>
        ) : null}

        {zoneState === "selected" && file ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
            <FileText size={20} style={{ color: "var(--accent)" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="mono" style={{ fontSize: 13, margin: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                {file.name}
              </p>
              <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>{formatBytes(file.size)}</p>
            </div>
            <button type="button" aria-label="Remove file" onClick={(e) => { e.stopPropagation(); reset(); }} style={{ background: "none", border: "none", cursor: "pointer" }}>
              <X size={16} color="var(--text-muted)" />
            </button>
          </div>
        ) : null}

        {zoneState === "success" ? (
          <div className="animate-scale-in" style={{ textAlign: "center" }}>
            <CheckCircle size={32} className="mx-auto mb-2 text-[var(--state-done)]" />
            <p style={{ fontSize: 13, color: "var(--state-done)", margin: 0 }}>PDF received</p>
            {documentId ? (
              <div style={{ marginTop: 8 }}>
                <MonoChip value={documentId} size="sm" />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {zoneState === "selected" && file ? (
        <button
          type="button"
          onClick={onUpload}
          style={{
            marginTop: 12,
            width: "100%",
            padding: "10px",
            background: "var(--accent)",
            color: "var(--bg-page)",
            border: "none",
            borderRadius: 8,
            fontWeight: 500,
            cursor: "pointer"
          }}
        >
          Upload document
        </button>
      ) : null}

      {zoneState === "uploading" ? (
        <div style={{ marginTop: 12 }}>
          <div
            style={{
              height: 4,
              width: "100%",
              background: "var(--bg-raised)",
              borderRadius: 2,
              overflow: "hidden",
              position: "relative"
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                width: "40%",
                background: "var(--accent)",
                animation: "breathe 1.2s ease-in-out infinite"
              }}
            />
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 8 }}>Uploading…</p>
        </div>
      ) : null}

      {zoneState === "success" ? (
        <div
          style={{
            marginTop: 12,
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid var(--border)",
            background: "var(--bg-raised)",
            fontSize: 13,
            color: "var(--text-secondary)",
            lineHeight: 1.5,
          }}
        >
          <Clock size={16} style={{ color: "var(--info)", flexShrink: 0, marginTop: 2 }} />
          <span role="status">
            Your warranty was submitted and is waiting for review. It will appear for defects once a
            reviewer approves it and processing finishes.
          </span>
        </div>
      ) : null}

      {zoneState === "success" && documentId ? (
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <Link
            href={`/documents/${documentId}`}
            style={{
              flex: 1,
              textAlign: "center",
              padding: "8px",
              border: "1px solid var(--accent)",
              borderRadius: 8,
              color: "var(--accent)",
              fontSize: 13
            }}
          >
            View document →
          </Link>
          <button
            type="button"
            onClick={reset}
            style={{
              padding: "8px 12px",
              border: "1px solid var(--border)",
              borderRadius: 8,
              background: "transparent",
              color: "var(--text-muted)",
              fontSize: 12,
              cursor: "pointer"
            }}
          >
            Upload another
          </button>
        </div>
      ) : null}

      {zoneState === "duplicate" && duplicate ? (
        <div role="alert"
          style={{
            marginTop: 12,
            padding: "12px 14px",
            borderRadius: 8,
            border: "1px solid var(--warning)",
            background: "var(--bg-raised)",
          }}
        >
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <Copy size={16} style={{ color: "var(--info)", flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
                Already in the system
              </p>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "4px 0 0", lineHeight: 1.5 }}>
                {duplicate.message}
              </p>
              {duplicate.duplicateOf ? (
                <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "6px 0 0" }}>
                  {[duplicate.duplicateOf.make, duplicate.duplicateOf.model, duplicate.duplicateOf.year]
                    .filter(Boolean)
                    .join(" ") || (isStaffUser() ? duplicate.duplicateOf.filename : "Matching warranty")}
                  {duplicate.duplicateOf.status ? ` · ${String(duplicate.duplicateOf.status).replace(/_/g, " ")}` : ""}
                </p>
              ) : null}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            {!isStaffUser() ? (
              // Drivers never open other people's documents: the shared warranty is used
              // through the defect panel instead.
              <Link
                href="/defects"
                style={{
                  fontSize: 13,
                  padding: "6px 12px",
                  border: "1px solid var(--accent)",
                  borderRadius: 6,
                  color: "var(--accent)",
                }}
              >
                Create a defect instead →
              </Link>
            ) : null}
            {duplicate.duplicateOf && isStaffUser() ? (
              <Link
                href={`/documents/${duplicate.duplicateOf.documentId}`}
                style={{
                  fontSize: 13,
                  padding: "6px 12px",
                  border: "1px solid var(--accent)",
                  borderRadius: 6,
                  color: "var(--accent)",
                }}
              >
                Open existing warranty →
              </Link>
            ) : null}
            <button
              type="button"
              onClick={reset}
              style={{
                fontSize: 13,
                padding: "6px 12px",
                border: "1px solid var(--border)",
                borderRadius: 6,
                background: "transparent",
                color: "var(--text-secondary)",
                cursor: "pointer"
              }}
            >
              Upload a different file
            </button>
          </div>
        </div>
      ) : null}

      {zoneState === "error" ? (
        <div role="alert" style={{ marginTop: 12 }}>
          <p style={{ fontSize: 13, color: "var(--state-failed)", margin: "0 0 8px" }}>
            Upload failed — {error}
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              fontSize: 13,
              padding: "6px 12px",
              border: "1px solid var(--border)",
              borderRadius: 6,
              background: "transparent",
              color: "var(--text-secondary)",
              cursor: "pointer"
            }}
          >
            Try again
          </button>
        </div>
      ) : null}
    </div>
  );
}
