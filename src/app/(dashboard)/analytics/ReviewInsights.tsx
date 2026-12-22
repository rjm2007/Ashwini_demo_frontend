/* Reviewer-facing sections: what needs attention now, and how review is going.
 * Shown to reviewers and admins. No cost numbers here. */
import dynamic from "next/dynamic";
import type { ReviewStats } from "./types";
import {
  Card, ChartLoading, Empty, HBar, Kpi, KpiRow, SectionTitle, Table,
  countLabel, fmtHours, fmtInt, shortDate,
} from "./Blocks";

const GroupedBars = dynamic(() => import("./Charts").then(m => m.GroupedBars), { loading: ChartLoading });

export function ReviewInsights({ review }: { review: ReviewStats }) {
  const age = review.queue?.age ?? { under24h: 0, oneToThreeDays: 0, overThreeDays: 0 };
  const t = review.turnaround30d;
  const d = review.duplicates30d ?? { fileHash: 0, vehicle: 0, total: 0 };
  const weeks = (review.decisionsByWeek || []).map((w) => ({
    week: shortDate(w.weekStart + "T00:00:00"),
    approved: w.approved,
    certified: w.certified,
    rejected: w.rejected,
  }));
  const hasWeeks = weeks.some((w) => w.approved + w.certified + w.rejected > 0);
  const reasons = (review.topRejectionReasons30d || []).map((r) => ({ name: r.reason, value: r.count }));
  const gaps = review.demandGaps || [];

  return (
    <>
      <SectionTitle>Review times · last 30 days</SectionTitle>
      <KpiRow>
        <Kpi
          label="Median time to approval"
          value={fmtHours(t?.uploadToReviewerHours)}
          note={t?.uploadToReviewerCount ? countLabel(t.uploadToReviewerCount, "approval") : "No approvals yet"}
        />
        <Kpi
          label="Median time from approval to certification"
          value={fmtHours(t?.reviewerToCertifiedHours)}
          note={t?.reviewerToCertifiedCount ? countLabel(t.reviewerToCertifiedCount, "sign-off") : "No sign-offs yet"}
        />
        <Kpi
          label="Duplicates blocked"
          value={fmtInt(d.total)}
          note={`${fmtInt(d.fileHash)} same file · ${fmtInt(d.vehicle)} same vehicle`}
        />
      </KpiRow>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Time in the review queue">
          <HBar
            rows={[
              { name: "Less than a day", value: age.under24h },
              { name: "1 to 3 days", value: age.oneToThreeDays },
              { name: "More than 3 days", value: age.overThreeDays },
            ]}
            empty="The review queue is empty."
          />
        </Card>
        <Card title="Rejection reasons · last 30 days">
          <HBar rows={reasons} empty="No rejections with a reason in the last 30 days." />
        </Card>
      </div>

      <Card title="Weekly decisions · last 30 days">
        {hasWeeks ? (
          <GroupedBars
            data={weeks}
            xKey="week"
            series={[
              { key: "approved", name: "Approved by reviewer", color: "var(--info)" },
              { key: "certified", name: "Signed off by admin", color: "var(--state-done)" },
              { key: "rejected", name: "Rejected", color: "var(--state-failed)" },
            ]}
          />
        ) : (
          <Empty>No review decisions in the last 30 days.</Empty>
        )}
      </Card>

      <Card
        title="Unmatched vehicle searches · last 90 days"
        hint="Vehicles drivers searched for without a certified warranty."
      >
        {gaps.length === 0 ? (
          <Empty>No unmatched searches in the last 90 days.</Empty>
        ) : (
          <Table
            head={["Vehicle", "Times asked", "Drivers", "Last asked", "Status"]}
            align={["left", "right", "right", "right", "right"]}
            rows={gaps.map((g) => [
              [g.make, g.model, g.years || g.year].filter(Boolean).join(" "),
              fmtInt(g.requests),
              fmtInt(g.drivers),
              shortDate(g.lastAskedAt),
              <span key="s" style={{ color: g.status === "pending_review" ? "var(--info)" : "var(--warning)" }}>
                {g.status === "pending_review" ? "Pending review" : "Not uploaded"}
              </span>,
            ])}
          />
        )}
      </Card>
    </>
  );
}
