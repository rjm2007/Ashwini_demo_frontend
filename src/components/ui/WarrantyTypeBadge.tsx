export default function WarrantyTypeBadge({ warrantyType }: { warrantyType?: string }) {
  const isNonStandard = warrantyType === "non_standard";
  return (
    <span
      title={
        isNonStandard
          ? "Non-Standard — this Make/Model/Year already has a standard warranty on file; this one is tied to a specific VIN/Chassis and may be extended or customized."
          : "Standard — the baseline warranty for this Make/Model/Year."
      }
      style={{
        fontSize: 12,
        fontWeight: 520,
        padding: "2px 10px",
        borderRadius: "var(--r-sm)",
        color: isNonStandard ? "var(--warning)" : "var(--text-secondary)",
        background: isNonStandard ? "var(--warning-bg)" : "var(--neu-bg)"
      }}
    >
      {isNonStandard ? "Non-Standard" : "Standard"}
    </span>
  );
}
