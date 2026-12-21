"use client";

import { useEffect, useState } from "react";
import api from "../lib/api";

interface MetadataEditorProps {
  document: { id: string; make?: string; model?: string; year?: number; warrantyType?: string; country?: string };
  readOnly?: boolean;
  disabled?: boolean;
  onPendingChange?: (pending: boolean) => void;
}

const fields = [
  { name: "make", label: "Make", placeholder: "e.g. Freightliner" },
  { name: "model", label: "Model", placeholder: "e.g. Cascadia" },
  { name: "year", label: "Year", placeholder: "e.g. 2023" },
  { name: "warrantyType", label: "Warranty type", placeholder: "e.g. Powertrain" },
  { name: "country", label: "Country", placeholder: "e.g. USA" },
] as const;

function values(doc: MetadataEditorProps["document"]) {
  return {
    make: doc.make || "",
    model: doc.model || "",
    year: doc.year == null ? "" : String(doc.year),
    warrantyType: doc.warrantyType || "",
    country: doc.country || "",
  };
}

export default function MetadataEditor({ document, readOnly = false, disabled, onPendingChange }: MetadataEditorProps) {
  const [original, setOriginal] = useState(() => values(document));
  const [draft, setDraft] = useState(original);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const dirty = fields.some(({ name }) => draft[name] !== original[name]);

  useEffect(() => { onPendingChange?.(dirty || saving); }, [dirty, saving, onPendingChange]);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 3000);
    return () => clearTimeout(timer);
  }, [saved]);

  const inputStyle = {
    width: "100%",
    padding: "8px 12px",
    border: "1px solid var(--border-field)",
    borderRadius: 8,
    fontSize: 14,
    color: "var(--text-primary)",
    outline: "none",
    fontFamily: "inherit", background: "var(--bg-sunk)",
    boxSizing: "border-box" as const
  };

  const labelStyle = {
    display: "block" as const,
    fontSize: 13,
    fontWeight: 500,
    color: "var(--text-secondary)",
    marginBottom: 6,
  };

  const save = async () => {
    if (!document.id || !dirty || saving) return;
    const cleared = fields.find(({ name }) => original[name] && !draft[name].trim());
    if (cleared) {
      setError(`Enter a replacement value for ${cleared.label.toLowerCase()} or discard the edit.`);
      return;
    }
    if (draft.year !== original.year && draft.year && !/^\d{4}$/.test(draft.year.trim())) {
      setError("Enter a four-digit year.");
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const payload = {
        make: draft.make.trim() || undefined,
        model: draft.model.trim() || undefined,
        year: draft.year ? Number(draft.year) : undefined,
        warrantyType: draft.warrantyType.trim() || undefined,
        country: draft.country.trim() || undefined,
      };
      const response = await api.patch(`/review/${document.id}/metadata`, payload);
      const next = values({ ...document, ...payload, ...response.data });
      setOriginal(next);
      setDraft(next);
      setSaved(true);
    } catch (err: any) {
      setError(String(err.response?.data?.message || "Failed to save. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.label} className="min-w-0">
          <label htmlFor={f.label.replace(/ /g,"-")} style={labelStyle}>{f.label}</label>
          {readOnly ? (
            <p style={{ fontSize: 14, color: "var(--text-primary)", fontWeight: 500, padding: "4px 0" }}>
              {draft[f.name] || "—"}
            </p>
          ) : (
            <input
              style={inputStyle}
              id={f.label.replace(/ /g,"-")} value={draft[f.name]}
              inputMode={f.name === "year" ? "numeric" : "text"}
              disabled={saving || disabled}
              className="max-sm:!text-base"
              onChange={(e) => {
                setDraft({ ...draft, [f.name]: e.target.value });
                setSaved(false);
                setError("");
              }}
              placeholder={f.placeholder}
              onFocus={(e) => {
                e.target.style.borderColor = "var(--accent)";
                e.target.style.boxShadow = "0 0 0 3px var(--accent-soft)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "var(--border-field)";
                e.target.style.boxShadow = "none";
              }}
            />
          )}
        </div>
      ))}

      {!readOnly && (
        <div className="col-span-full flex flex-wrap items-center justify-end gap-3">
          {error && <p role="alert" className="w-full [overflow-wrap:anywhere]" style={{ fontSize: 13, color: "var(--state-failed)", marginBottom: 8 }}>{error}</p>}
          {dirty && <button type="button" disabled={saving || disabled} className="px-2 py-2 text-sm text-[var(--text-secondary)]" onClick={() => { setDraft(original); setError(""); }}>Discard edits</button>}
          {saved && <p role="status" style={{ fontSize: 13, color: "var(--state-done)", marginBottom: 8 }}>Changes saved</p>}
          <button
            onClick={save}
            disabled={saving || disabled || !dirty}
            className="disabled:opacity-60 rounded-md border border-[var(--border-strong)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-raised)]"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
    </div>
  );
}
