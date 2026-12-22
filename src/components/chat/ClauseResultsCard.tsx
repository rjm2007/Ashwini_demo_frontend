import React from "react";
import { isExclusion, isNotListed, possibleCoverageHint, answerText } from "../../lib/warranty";
import AnswerMarkdown from "./AnswerMarkdown";
import { decision } from "../defect/Decision";
import ClauseQuote from "../evidence/ClauseQuote";
import type { MultiDecisionResponse, ClauseResult } from "../../lib/types";

const TEXT_PRIMARY = "var(--text-secondary)";
const TEXT_SECONDARY = "var(--text-muted)";

function confidenceWord(score: number): string {
  if (score >= 0.85) return "strong match";
  if (score >= 0.65) return "likely match";
  return "possible match";
}

function Eligibility({ e }: { e?: ClauseResult["asset_eligibility"] }) {
  if (!e) return null;
  const dur = e.duration_months != null ? `${e.duration_months} months` : "No time limit";
  const mil =
    e.warranty_mileage_limit != null ? `${e.warranty_mileage_limit.toLocaleString()} miles` : "No mileage limit";
  return (
    <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: "0.8rem", color: TEXT_SECONDARY, marginTop: "0.4rem" }}>
      <div>Duration: {dur}</div>
      <div>Mileage limit: {mil}</div>
      {e.warranty_expiration_date && <div>Expires: {e.warranty_expiration_date}</div>}
      {e.current_mileage != null && <div>Current mileage: {e.current_mileage.toLocaleString()}</div>}
      <div>
        Time: {e.time_eligible == null ? "n/a" : e.time_eligible ? "eligible ✓" : "expired ✗"}
        {"   "}Mileage: {e.mileage_eligible == null ? "n/a" : e.mileage_eligible ? "eligible ✓" : "exceeded ✗"}
      </div>
    </div>
  );
}

export default function ClauseResultsCard({ data }: { data: MultiDecisionResponse }) {
  if (!data) return null;
  const di = data.defect_interpretation;
  const ex = data.exclusions_checked && data.exclusions_checked[0];
  const first = data.clause_results?.[0];
  const exclusion = isExclusion(first);
  const results = exclusion || isNotListed(first?.coverage_id) ? [first] : data.clause_results || [];
  const message = answerText(data.user_message, true, exclusion ? first.quote : "");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", color: TEXT_PRIMARY }}>
      {message ? (
        <div style={{ marginBottom: "0.75rem" }}>
          <AnswerMarkdown text={message} />
        </div>
      ) : null}

      {first?.decision === "POSSIBLY_COVERED" && <p>{possibleCoverageHint}</p>}
      {di && (
        <div style={{ background: "var(--bg-surface)", borderRadius: 8, padding: "0.75rem", color: TEXT_PRIMARY }}>
          <div style={{ fontWeight: 600, color: TEXT_PRIMARY }}>Reported: {String(di.reported_defect || "")}</div>
          <div style={{ fontSize: "0.85rem", color: TEXT_SECONDARY, marginTop: 4 }}>
            Interpreted as{" "}
            <b style={{ color: TEXT_PRIMARY }}>{String(di.interpreted_component || "")}</b> ·{" "}
            {String(di.interpreted_failure_type || "")} · {String(di.defect_category || "")}
          </div>
        </div>
      )}

      {results
        .filter((c) => isNotListed(c.coverage_id) || c.warranty_heading || c.why_matched || c.explanation)
        .map((c) => (
          // Collapsed to heading + verdict + the clause's own words; details expand,
          // and "View in PDF" opens the warranty with the words highlighted.
          <ClauseQuote
            key={c.coverage_id + String(c.rank)}
            clause={{ ...c, document_id: c.document_id || (data as { document_id?: string }).document_id }}
            color={decision(c.decision).color}
            verdict={isNotListed(c.coverage_id) || c.context_confidence_score == null ? decision(c.decision).label : `${decision(c.decision).label} · ${confidenceWord(c.context_confidence_score)}`}
          >
            {c.why_matched && (
              <div style={{ fontSize: "0.88rem", marginTop: "0.4rem", color: TEXT_PRIMARY }}>{c.why_matched}</div>
            )}
            {c.explanation && (
              <div style={{ fontSize: "0.88rem", marginTop: "0.3rem", color: TEXT_SECONDARY }}>{c.explanation}</div>
            )}
            {c.decision !== "INFORMATION_ONLY" && <Eligibility e={c.asset_eligibility} />}
            {c.matched_context_summary && (
              <div style={{ fontSize: "0.82rem", marginTop: "0.4rem", color: TEXT_SECONDARY, fontStyle: "italic" }}>
                {c.matched_context_summary}
              </div>
            )}
          </ClauseQuote>
        ))}

      {!exclusion && ex && ex.exclusion_result && (
        <div style={{ background: "var(--bg-surface)", borderRadius: 8, padding: "0.7rem", fontSize: "0.85rem", color: TEXT_PRIMARY }}>
          <b style={{ color: TEXT_PRIMARY }}>Exclusion check:</b>{" "}
          <span style={{ color: TEXT_SECONDARY }}>
            {String(ex.exclusion_result || "")}
            {ex.exclusion_confidence_score != null
              ? ` (${Math.round(Number(ex.exclusion_confidence_score) * 100)}%)`
              : ""}{" "}
            — {String(ex.explanation || "")}
          </span>
        </div>
      )}
    </div>
  );
}
