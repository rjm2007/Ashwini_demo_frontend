"use client";

import { useEffect, useState } from "react";
import api from "../lib/api";

interface MetadataEditorProps {
  document: any;
  readOnly?: boolean;
}

export default function MetadataEditor({ document, readOnly = false }: MetadataEditorProps) {
  const [make, setMake] = useState(document?.make || "");
  const [model, setModel] = useState(document?.model || "");
  const [year, setYear] = useState(String(document?.year || ""));
  const [warrantyType, setWarrantyType] = useState(document?.warrantyType || "");
  const [country, setCountry] = useState(document?.country || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMake(document?.make || "");
    setModel(document?.model || "");
    setYear(String(document?.year || ""));
    setWarrantyType(document?.warrantyType || "");
    setCountry(document?.country || "");
  }, [document]);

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
    if (!document?.id) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      await api.patch(`/review/${document.id}/metadata`, {
        make: make || undefined,
        model: model || undefined,
        year: year ? Number(year) : undefined,
        warrantyType: warrantyType || undefined,
        country: country || undefined
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(String(err.response?.data?.message || "Failed to save. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { label: "Make", value: make, setter: setMake, placeholder: "e.g. Freightliner" },
    { label: "Model", value: model, setter: setModel, placeholder: "e.g. Cascadia" },
    { label: "Year", value: year, setter: setYear, placeholder: "e.g. 2023" },
    { label: "Warranty type", value: warrantyType, setter: setWarrantyType, placeholder: "e.g. Powertrain" },
    { label: "Country", value: country, setter: setCountry, placeholder: "e.g. USA" }
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.label} className="min-w-0">
          <label htmlFor={f.label.replace(/ /g,"-")} style={labelStyle}>{f.label}</label>
          {readOnly ? (
            <p style={{ fontSize: 14, color: "var(--text-primary)", fontWeight: 500, padding: "4px 0" }}>
              {f.value || "—"}
            </p>
          ) : (
            <input
              style={inputStyle}
              id={f.label.replace(/ /g,"-")} value={f.value}
              onChange={(e) => f.setter(e.target.value)}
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
          {error && <p role="alert" style={{ fontSize: 13, color: "var(--state-failed)", marginBottom: 8 }}>{error}</p>}
          {saved && <p style={{ fontSize: 13, color: "var(--state-done)", marginBottom: 8 }}>Changes saved</p>}
          <button
            onClick={save}
            disabled={saving}
            className="rounded-md border border-[var(--border-strong)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-raised)]"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
    </div>
  );
}
