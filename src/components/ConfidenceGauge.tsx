interface ConfidenceGaugeProps {
  value: number;
  showLabel?: boolean;
}

export default function ConfidenceGauge({ value, showLabel = true }: ConfidenceGaugeProps) {
  const percent = Math.max(0, Math.min(1, value));
  const color = percent >= 0.8 ? "var(--state-done)" : percent >= 0.5 ? "var(--warning)" : "var(--state-failed)";
  const label = percent >= 0.8 ? "High" : percent >= 0.5 ? "Medium" : "Low";

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        style={{
          width: 100,
          height: 6,
          backgroundColor: "var(--bg-raised)",
          borderRadius: 3,
          overflow: "hidden"
        }}
      >
        <div
          className="confidence-bar-fill"
          style={{
            height: "100%",
            width: `${Math.round(percent * 100)}%`,
            backgroundColor: color,
            borderRadius: 3
          }}
        />
      </div>
      <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "var(--text-secondary)", minWidth: 30 }}>
        {Math.round(percent * 100)}%
      </span>
      {showLabel && (
        <span style={{ fontSize: 11, fontWeight: 600, color }}>{label}</span>
      )}
    </div>
  );
}
