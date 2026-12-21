"use client";

import type { CoverageComponent } from "../../lib/types";

export default function CoverageCard({ row }: { row: CoverageComponent }) {
  const period = row.coverage_period || {};
  const hierarchy = row.coverage_hierarchy || {};

  const periodText = period.duration_text || [
    period.duration_months != null ? `${period.duration_months} mo` : null,
    period.mileage_unit === "unlimited" ? "Unlimited mileage" :
      period.mileage_limit != null ? `${period.mileage_limit.toLocaleString()} ${period.mileage_unit || "mi"}` : null,
  ].filter(Boolean).join(" / ");
  const path = [hierarchy.system, hierarchy.subsystem, hierarchy.component_group].filter(Boolean).join(" › ");

  function amount(value: number, currency?: string) {
    return currency && currency !== "USD" ? `${value.toLocaleString()} ${currency}` : "$" + value.toLocaleString();
  }

  return (
    <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <span
          className="mono"
          style={{ fontSize: 12, fontWeight: 600, color: "var(--accent)" }}
        >
          {row.coverage_id}
        </span>
        {row.coverage_type ? (
          <span
            style={{
              fontSize: 11,
              padding: "2px 8px",
              borderRadius: "var(--r-sm)",
              background: "var(--bg-hover)",
              color: "var(--text-muted)",
            }}
          >
            {row.coverage_type}
          </span>
        ) : null}
      </div>
      <div style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)" }}>
        {row.coverage_name}
      </div>
      {periodText && <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{periodText}</div>}
      {path && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{path}</div>}
      <div className="flex flex-wrap gap-1.5 empty:hidden">
        {row.limit_of_liability?.amount != null ? (
          <Badge label={`Liability limit ${amount(row.limit_of_liability.amount, row.limit_of_liability.currency)}`} />
        ) : null}
        {row.deductible?.amount != null ? (
          <Badge label={`Deductible ${amount(row.deductible.amount, row.deductible.currency)}`} />
        ) : null}
        {row.plan_tier ? <Badge label={row.plan_tier} /> : null}
      </div>
    </div>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span
      style={{
        fontSize: 11,
        padding: "2px 8px",
        borderRadius: "var(--r-sm)",
        border: "1px solid var(--border)",
        color: "var(--text-secondary)",
      }}
    >
      {label}
    </span>
  );
}
