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
    documentId?: string | null;
    filename?: string | null;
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
  // 400/413: the server refused this file (password-protected, too many pages,
  // unreadable, too large). Retrying the same file cannot succeed.
  const [refused, setRefused] = useState(false);

  const match = duplicate?.duplicateOf;
  const staff = !!duplicate && isStaffUser();
  const vehicle = [match?.year, match?.make, match?.model].filter(Boolean).join(" ");
  const matchLabel = [vehicle || (staff && match?.filename), match?.status?.replace(/_/g, " ")]
    .filter(Boolean).join(" · ");

  const reset = () => {
    setFile(null);
    setDocumentId(null);
    onDocument();
    setError("");
    setDuplicate(null);
    setRefused(false);
    setZoneState("idle");
    if (inputRef.current) inputRef.current.value = "";
  };

  const pickFile = (files?: FileList | null) => {
    if (!files?.length) return;
    // FileList is live, so read the file and count before clearing the input.
    const next = files[0];
    const validationError =
      files.length > 1 ? "Choose one PDF at a time." :
      next.type !== "application/pdf" ? "Choose a PDF file." :
      !next.size ? "This file is empty. Choose a PDF with content." :
      next.size > 50 * 1024 * 1024 ? "The file exceeds 50 MB. Choose a smaller PDF." :
      next.name.length > 255 ? "Shorten the filename to 255 characters or fewer." : "";
    reset();
    if (validationError) {
      setError(validationError);
      setZoneState("error");
      return;
    }
    setFile(next);
    setZoneState("selected");
  };

  const onUpload = async () => {
    if (!file || zoneState === "uploading") return;
    setZoneState("uploading");
    setError("");
    setDuplicate(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await api.post("/documents/upload", form);
      if (!response.data?.documentId) throw new Error("Missing document ID");
      setDocumentId(response.data.documentId);
      onDocument(response.data.documentId);
      setZoneState("success");
      setFile(null);
    } catch (err: unknown) {
      const res = (err as { response?: { status?: number; data?: any } })?.response;
      if (res?.status === 409) {
        const data = (res.data || {}) as Partial<DuplicateInfo>;
        const m = Array.isArray(data.message) ? data.message.join(", ") : data.message;
        setDuplicate({
          message: typeof m === "string" && m ? m : "This warranty is already in the system.",
          duplicateOf: data.duplicateOf,
        });
        setZoneState("duplicate");
        return;
      }
      const raw = (res?.data as { message?: string | string[] } | undefined)?.message;
      const msg = Array.isArray(raw) ? raw.join(", ") : typeof raw === "string" ? raw : "";
      setRefused(res?.status === 400 || res?.status === 413);
      setError(
        msg ||
        (res?.status === 413 ? "The file exceeds 50 MB. Choose a smaller PDF." :
          res?.status === 400 ? "This PDF could not be accepted. Choose another file." :
          "Upload failed")
      );
      setZoneState("error");
    }
  };

  const zoneHeight = zoneState === "selected" || zoneState === "uploading" ? 96 : 210;
  const isDisabled = zoneState === "uploading";

  return (
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDisabled) setDragHover(true);
        }}
        onDragLeave={() => setDragHover(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragHover(false);
          if (!isDisabled) pickFile(e.dataTransfer.files);
        }}
        style={{
          minHeight: zoneHeight,
          borderRadius: "var(--r-lg)",
          border: `1.5px dashed ${zoneState === "error" ? "var(--state-failed)" : dragHover ? "var(--accent)" : "var(--border-field)"}`,
          background: dragHover ? "var(--accent-soft)" : "var(--bg-surface)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          opacity: isDisabled ? 0.6 : 1,
          transition: "all 0.2s ease",
          cursor: isDisabled ? "not-allowed" : zoneState === "selected" || zoneState === "success" ? "default" : "pointer"
        }}
        onClick={() => !isDisabled && zoneState !== "selected" && zoneState !== "success" && inputRef.current?.click()}
      >
        {isDisabled && <UploadCloud className="animate-breathe" />}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          style={{ display: "none" }}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => { pickFile(e.target.files); e.target.value = ""; }}
        />

        {zoneState === "idle" || zoneState === "error" || zoneState === "duplicate" ? (
          <>
            <UploadCloud size={30} strokeWidth={1.5} className="mb-3 text-[var(--text-secondary)]" />
            <p style={{ fontSize: 16, fontWeight: 560, margin: 0 }}>Drop a warranty PDF here</p>
            <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "4px 0 16px" }}>PDF only · Up to 50 MB</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className="action"
            >
              Browse files
            </button>
          </>
        ) : null}

        {zoneState === "selected" && file ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
            <FileText size={20} style={{ color: "var(--accent)" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p title={file.name} className="mono line-clamp-2" style={{ fontSize: 13, margin: 0 }}>
                {file.name}
              </p>
              <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>{formatBytes(file.size)}</p>
            </div>
            <button type="button" className="icon-button" aria-label="Remove file" onClick={(e) => { e.stopPropagation(); reset(); }} style={{ background: "none", border: "none", cursor: "pointer" }}>
              <X size={16} color="var(--text-muted)" />
            </button>
          </div>
        ) : null}

        {zoneState === "success" ? (
          <div className="animate-scale-in max-w-full" style={{ textAlign: "center" }}>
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
          <p role="status" style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 8 }}>Uploading…</p>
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
          <Clock size={16} style={{ color: "var(--warning)", flexShrink: 0, marginTop: 2 }} />
          <span role="status">
            Your warranty was submitted and is waiting for review. It will be available for defects after certification and processing.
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
                {duplicate.message}
              </p>
              {!staff && (
                <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
                  Select your vehicle in a defect report to check coverage under a certified warranty.
                </p>
              )}
              {matchLabel && (
                <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6, overflowWrap: "anywhere" }}>
                  {matchLabel}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3 [&>*]:max-sm:w-full [&>*]:text-center [&>*]:min-h-10 [&>a]:inline-flex [&>a]:items-center [&>a]:justify-center">
            {!staff ? (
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
            {match?.documentId && staff ? (
              <Link
                href={`/documents/${match.documentId}`}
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
            {file && <span className="block">{file.name}</span>}
            {error}
          </p>
          <button
            type="button"
            onClick={file && !refused ? onUpload : reset}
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
            {file && !refused ? "Retry upload" : refused ? "Choose another PDF" : "Dismiss"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
