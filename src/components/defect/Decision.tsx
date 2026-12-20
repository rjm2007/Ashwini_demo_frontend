import { ShieldCheck, ShieldX, ShieldQuestion, ShieldAlert } from "lucide-react";
import type { CoverageDecision } from "@/lib/types";

export const verdicts = {
  COVERED: { label: "Covered", color: "var(--cov-covered)", Icon: ShieldCheck },
  POSSIBLY_COVERED: { label: "Possibly covered — needs review", color: "var(--warning)", Icon: ShieldAlert },
  NOT_COVERED: { label: "Not covered", color: "var(--cov-not-covered)", Icon: ShieldX },
  INFORMATION_ONLY: { label: "We need more information", color: "var(--cov-unknown)", Icon: ShieldQuestion },
};

export function verdictKey(value?: string): CoverageDecision {
  const key = value?.trim().toUpperCase().replace(/ /g, "_");
  return Object.prototype.hasOwnProperty.call(verdicts, key) ? key as CoverageDecision : "INFORMATION_ONLY";
}

export function decision(value?: string) {
  return verdicts[verdictKey(value)];
}

export function DecisionBadge({ value }: { value?: string }) {
  const { label, color, Icon } = decision(value);
  return <span className="status-chip decision-chip" style={{ color }}><Icon size={14} aria-hidden />{label}</span>;
}
