import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import styles from "./ReviewOverview.module.css";

import { Card, FailureList, fmtHours, fmtInt, since } from "./Blocks";
import type { Decision, ReviewStats } from "./types";

export type { ReviewStats };

const DECISION_STYLE: Record<Decision, { text: string; color: string }> = {
  certified: { text: "Certified", color: "var(--state-done)" },
  reviewer_approved: { text: "Reviewer approved", color: "var(--info)" },
  rejected: { text: "Rejected", color: "var(--state-failed)" },
};

function relative(iso: string): string {
  const t = new Date(iso).getTime();
  if (!t) return "—";
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days < 7 ? `${days}d ago` : new Date(iso).toLocaleDateString();
}

function Pipeline({ review }: { review: ReviewStats }) {
  const queue = review.queue;
  return (
    <section className={`card ${styles.pipeline}`}>
      <div className={styles.bay}>
        <h2>Review queue</h2>
        <Link href="/review">Open queue <ArrowRight size={15} aria-hidden /></Link>
      </div>
      <dl className={styles.stages}>
        <div>
          <dt>Pending review</dt>
          <dd>{fmtInt(queue?.waitingForReviewer ?? review.pendingReview)}</dd>
          {queue?.oldestWaitingSince && <dd className={styles.wait}>Oldest {since(queue.oldestWaitingSince)}</dd>}
        </div>
        <div>
          <dt>Awaiting certification</dt>
          <dd>{fmtInt(queue?.waitingForCertification ?? review.awaitingCertification)}</dd>
          {queue?.oldestCertificationSince && <dd className={styles.wait}>Oldest {since(queue.oldestCertificationSince)}</dd>}
        </div>
        <div><dt>Processing</dt><dd>{fmtInt(review.inProcessing)}</dd></div>
      </dl>
    </section>
  );
}

function Outcomes({ review }: { review: ReviewStats }) {
  const total = review.certifiedTotal + review.rejectedTotal;
  const share = total ? review.certifiedTotal * 100 / total : 0;
  const ring = total
    ? `conic-gradient(var(--state-done) ${share}%, var(--state-failed) ${share}%)`
    : "var(--border)";

  return (
    <section className={`card ${styles.outcomes}`}>
      <h2>Final decisions</h2>
      <div className={styles.breakdown}>
        <div className={styles.ring} style={{ background: ring }}>
          <div><strong className={total > 999 ? styles.largeCount : undefined}>{total.toLocaleString()}</strong>Total</div>
        </div>
        <dl className={styles.outcomeCounts}>
          <div><dt>Certified</dt><dd>{review.certifiedTotal.toLocaleString()}</dd></div>
          <div><dt>Rejected</dt><dd>{review.rejectedTotal.toLocaleString()}</dd></div>
        </dl>
      </div>
    </section>
  );
}

function Efficiency({ review }: { review: ReviewStats }) {
  return (
    <dl className={`card ${styles.efficiency}`}>
      <div>
        <dt>Avg. time to decision<small>Upload to final review</small></dt>
        <dd>{fmtHours(review.avgHoursToDecision)}</dd>
      </div>
      <div>
        <dt>Duplicates blocked<small>All time</small></dt>
        <dd>{fmtInt(review.duplicatesBlocked)}</dd>
      </div>
      {review.failedUploads30d && (
        <div>
          <dt>Failed uploads<small>Last 30 days</small></dt>
          <dd>{fmtInt(review.failedUploads30d.count)}</dd>
        </div>
      )}
    </dl>
  );
}

function WeeklyDecisions({ review }: { review: ReviewStats }) {
  const { approvedLast7d: approved, rejectedLast7d: rejected } = review;
  const total = approved + rejected;
  return (
    <section className={`card ${styles.week}`}>
      <div className={styles.heading}>
        <h2>Review decisions</h2>
        <span>Last 7 days</span>
      </div>
      <dl className={styles.weekCounts}>
        <div><dt>Approved</dt><dd>{approved.toLocaleString()}</dd></div>
        <div><dt>Rejected</dt><dd>{rejected.toLocaleString()}</dd></div>
      </dl>
      {total > 0 ? (
        <div className={styles.bar} aria-hidden="true">
          <span style={{ flex: approved }} />
          <span style={{ flex: rejected }} />
        </div>
      ) : <p className={styles.quiet}>No decisions in the last seven days.</p>}
    </section>
  );
}

function Reviewers({ rows }: { rows: ReviewStats["byReviewer"] }) {
  return (
    <section className={`card ${styles.team}`}>
      <div className={styles.heading}>
        <h2>Reviewer activity</h2>
        <span>All time</span>
      </div>
      {rows?.length ? (
        <table>
          <thead><tr><th scope="col">Reviewer</th><th scope="col">Approved</th><th scope="col">Rejected</th></tr></thead>
          <tbody>
            {rows.map(({ name, approved, rejected }, index) => {
              const initials = name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
              return (
                <tr key={index}>
                  <th scope="row">
                    <span className={styles.member}>
                      <span aria-hidden>{initials || "?"}</span>{name || "Unknown"}
                    </span>
                  </th>
                  <td>{approved.toLocaleString()}</td>
                  <td>{rejected.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <p className={styles.empty}>No review decisions yet.</p>}
    </section>
  );
}

function RecentDecisions({ rows }: { rows: ReviewStats["recentDecisions"] }) {
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(false);
  const visible = (rows || []).filter(row => filter === "all" || row.decision === filter);
  const previewCount = 4;
  const shown = expanded ? visible : visible.slice(0, previewCount);
  return (
    <section className={`card ${styles.recent}`}>
      <div className={styles.heading}>
        <h2>Recent decisions <small aria-live="polite">{visible.length}</small></h2>
        <label className={styles.filter}>
          <select aria-label="Filter recent decisions" value={filter} onChange={e => { setFilter(e.target.value); setExpanded(false); }}>
            <option value="all">All statuses</option>
            {Object.entries(DECISION_STYLE).map(([key, status]) => (
              <option key={key} value={key}>{status.text}</option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden />
        </label>
      </div>
      {visible.length ? (
        <ul id="recent-decisions" aria-label="Recent document decisions">
          {shown.map((d, i) => {
            const status = DECISION_STYLE[d.decision] || DECISION_STYLE.reviewer_approved;
            return (
              <li key={`${d.documentId}-${d.at}-${i}`}>
                <Link href={`/documents/${d.documentId}`} title={d.filename}>
                  <div className={styles.filename}>
                    <strong>{d.filename}</strong>
                    <small>{d.by && <span>{d.by}</span>}<time dateTime={d.at}>{relative(d.at)}</time></small>
                  </div>
                  <span className={styles.badge} style={{ color: status.color }}>
                    {status.text}
                  </span>
                  <ChevronRight size={15} aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p role="status" className={styles.empty}>
          {rows?.length ? "No recent decisions match this status." : "No recent decisions yet."}
        </p>
      )}
      {visible.length > previewCount && (
        <button type="button" className={styles.expand} aria-expanded={expanded}
          aria-controls="recent-decisions" onClick={() => setExpanded(value => !value)}>
          {expanded ? "Show fewer decisions" : `Show all ${visible.length} decisions`}
          <ChevronDown size={15} aria-hidden />
        </button>
      )}
    </section>
  );
}

export default function ReviewOverview({ review }: { review: ReviewStats }) {
  return (
    <div className={styles.review}>
      <div className={styles.grid}>
        <Pipeline review={review} />
        <div className={styles.summary}>
          <Outcomes review={review} />
          <Efficiency review={review} />
        </div>
        {review.failedUploads30d?.count > 0 && (
          <div className={styles.failures}>
            <Card title="Failed uploads · last 30 days">
              <FailureList rows={review.failedUploads30d.recent} empty="No error details available." />
            </Card>
          </div>
        )}
        <div className={styles.activity}>
          <WeeklyDecisions review={review} />
          <Reviewers rows={review.byReviewer} />
        </div>
        <RecentDecisions rows={review.recentDecisions} />
      </div>
    </div>
  );
}
