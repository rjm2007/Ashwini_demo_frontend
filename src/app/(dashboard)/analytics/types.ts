/* Response shape of GET /analytics/overview.
 * Reviewers get { role, review }. Admins also get documents, usage, cost,
 * pipeline and library. Cost numbers are never sent to reviewers. */

export type Decision = "certified" | "rejected" | "reviewer_approved";

export interface DocLink {
  documentId: string;
  filename: string;
  error: string | null;
  at: string | null;
}

export interface ReviewStats {
  pendingReview: number;
  awaitingCertification: number;
  inProcessing: number;
  certifiedTotal: number;
  rejectedTotal: number;
  approvedLast7d: number;
  rejectedLast7d: number;
  avgHoursToDecision: number | null;
  duplicatesBlocked: number;
  byReviewer: { name: string; approved: number; rejected: number }[];
  recentDecisions: { documentId: string; filename: string; decision: Decision; at: string; by: string | null }[];

  queue: {
    waitingForReviewer: number;
    oldestWaitingSince: string | null;
    waitingForCertification: number;
    oldestCertificationSince: string | null;
    age: { under24h: number; oneToThreeDays: number; overThreeDays: number };
  };
  failedUploads30d: { count: number; recent: DocLink[] };
  turnaround30d: {
    uploadToReviewerHours: number | null;
    uploadToReviewerCount: number;
    reviewerToCertifiedHours: number | null;
    reviewerToCertifiedCount: number;
  };
  decisionsByWeek: { weekStart: string; approved: number; certified: number; rejected: number }[];
  topRejectionReasons30d: { reason: string; count: number }[];
  duplicates30d: { fileHash: number; vehicle: number; total: number };
  demandGaps: {
    make: string;
    model: string | null;
    year: number | null;
    years?: string | null;
    requests: number;
    drivers: number;
    lastAskedAt: string | null;
    status: "not_found" | "pending_review";
  }[];
}

export interface DocumentStats {
  extendedPrivate?: number;
  total: number;
  byRepository: Record<string, number>;
  byProcessingStatus: Record<string, number>;
  byMake: { make: string; count: number }[];
  failedLast7d: number;
}

export interface UsageStats {
  chatQuestions: number;
  chatQuestions7d: number;
  defects: number;
  defects7d: number;
  defectsByDecision: Record<string, number>;
  usersByRole: Record<string, number>;
  activeDrivers7d: number;
  activeDrivers30d: number;
  daily: { day: string; defects: number; questions: number }[];
  verdicts: {
    total: number;
    covered: number;
    possiblyCovered: number;
    notCovered: number;
    informationOnly: number;
    noMatch: number;
    needsReviewRate: number | null;
    missingInfoRate: number | null;
  };
}

export interface CostStats {
  todayUsd: number;
  monthUsd: number;
  allTimeUsd: number;
  avgPerQuestionUsd: number;
  avgPerDocumentUsd: number;
  byStage: { stage: string; usd: number; calls: number }[];
  byModel: { model: string; usd: number; calls: number }[];
  daily: { day: string; usd: number }[];
  perProcessedDocumentUsd: number;
  perAnswerUsd: number;
  answers30d: number;
  projectedMonthUsd: number;
}

export interface PipelineStats {
  last30d: { succeeded: number; failed: number; inProgress: number; successRate: number | null };
  act1MedianSeconds: number | null;
  act1Runs: number;
  act2MedianSeconds: number | null;
  act2Runs: number;
  recentFailures: DocLink[];
}

export interface LibraryStats {
  certified: number;
  usable: number;
  byMonth: { month: string; added: number; total: number }[];
  byMake: { make: string; count: number }[];
}

export interface Overview {
  role: "admin" | "reviewer";
  review: ReviewStats;
  documents?: DocumentStats;
  usage?: UsageStats;
  cost?: CostStats;
  pipeline?: PipelineStats;
  library?: LibraryStats;
}
