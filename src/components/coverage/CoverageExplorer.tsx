"use client";

import { useMemo, useState } from "react";
import CoverageCard from "./CoverageCard";
import SchemaJsonPanel from "./SchemaJsonPanel";
import WarrantyTypeBadge from "../ui/WarrantyTypeBadge";
import type { WarrantySummaryPayload } from "../../lib/types";

interface CoverageExplorerProps {
  summary: WarrantySummaryPayload;
}

export default function CoverageExplorer({ summary }: CoverageExplorerProps) {
  const [filter, setFilter] = useState("");
  const [showJson, setShowJson] = useState(false);
  const rows = useMemo(() => Array.isArray(summary.coverage_components) ? summary.coverage_components.filter(Boolean) : [], [summary.coverage_components]);
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        String(r.coverage_id ?? "").toLowerCase().includes(q) ||
        String(r.coverage_name ?? "").toLowerCase().includes(q) ||
        String(r.coverage_type ?? "").toLowerCase().includes(q)
    );
  }, [rows, filter]);

  const program = summary.warranty_program || {};
  const stats = summary.stats || { coverage_count: rows.length };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="coverage-title">
        <h2>
          {program.program_name || summary.filename || "Warranty program"}
        </h2>
        <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--text-secondary)", display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          {[
            summary.applicability?.make,
            Array.isArray(summary.applicability?.models) ? summary.applicability.models.join(", ") : summary.applicability?.models,
            (summary as any).vehicle?.model_year?.value,
            (summary as any).vehicle?.vin?.value ? `VIN ${(summary as any).vehicle.vin.value}` : null
          ]
            .filter(Boolean)
            .join(" · ") || "—"}
          {summary.warrantyType && <WarrantyTypeBadge warrantyType={summary.warrantyType} />}
        </p>
      </div>

      <dl className="coverage-stats">
        {[
          { label: "Coverages", value: stats.coverage_count ?? rows.length },
          { label: "Time limits", value: stats.with_time_limit ?? 0 },
          { label: "Mileage limits", value: stats.with_mileage_limit ?? 0 },
          { label: "Extraction confidence", value: stats.extraction_confidence ?? "—" },
        ].map((tile) => (
          <div key={tile.label}>
            <dt>{tile.label}</dt>
            <dd className="tnum">{tile.value}</dd>
          </div>
        ))}
      </dl>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <input
          className="max-sm:!text-base"
          type="search"
          aria-label="Filter coverages"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by code, name, or type…"
          style={{
            flex: "1 1 220px", minWidth: 0,
            padding: "8px 12px",
            borderRadius: "var(--r-sm)",
            border: "1px solid var(--border)",
            background: "var(--bg-raised)",
            color: "var(--text-primary)",
            fontSize: 13,
          }}
        />
        <button
          type="button"
          onClick={() => setShowJson(true)}
          style={{
            padding: "8px 14px",
            borderRadius: "var(--r-sm)",
            border: "1px solid var(--border)",
            background: "transparent",
            color: "var(--text-secondary)",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          View raw schema
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(min(100%,280px), 1fr))",
          gap: 12,
        }}
      >
        {filtered.length === 0 && <p className="p-4" role="status">{rows.length ? "No matching coverages" : "No coverage components recorded"}</p>}
        {filtered.map((row, index) => (
          <CoverageCard key={`${row.coverage_id}-${index}`} row={row} />
        ))}
      </div>

      {showJson ? (
        <SchemaJsonPanel schema={summary} onClose={() => setShowJson(false)} />
      ) : null}
    </div>
  );
}

export function CoverageSkeleton() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="card" style={{ height: 120, animation: "breathe 1.4s ease-in-out infinite" }} />
      ))}
    </div>
  );
}
