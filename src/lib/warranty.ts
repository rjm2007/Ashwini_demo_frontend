import type { ClauseResult, CoverageDecision, DocumentItem, Defect } from "./types";
export type Role = "user" | "reviewer" | "admin";
export type Kind = "regular" | "extended";
export type Asset = "truck" | "trailer";
export type Ownership = Pick<Defect, "boughtUsed" | "inServiceDate">;
export type VehicleFields = Ownership & {
  assetType: Asset;
  make: string;
  model: string;
  year?: number;
  nickname?: string;
  vin?: string;
  purchaseDate?: string;
  currentMileage?: number;
};
export type Vehicle = VehicleFields & { id: string };
export type Model = Pick<VehicleFields, "make" | "model" | "year" | "assetType"> & {
  years?: string | null;
  yearTo?: number | null;
};
export type ReviewStatus = "in_review" | "reviewer_approved" | "certified" | "rejected" | "archived" | "private";
export type TermRange = {
  minMonths: number | null;
  maxMonths: number | null;
  minMiles: number | null;
  maxMiles: number | null;
  unlimitedMiles: boolean;
};
export type ReviewChecklist = {
  makeModelYear: boolean;
  warrantyKind: boolean;
  readable: boolean;
  notDuplicate: boolean;
};
export type ReviewHistory = {
  reviewChecklist?: ReviewChecklist & { at?: string };
  uploadedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  certifiedBy: string | null;
  certifiedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  archivedBy?: string | null;
  archivedAt?: string | null;
  archiveReason?: string | null;
  restoredBy?: string | null;
  restoredAt?: string | null;
};
export type TicketStatus = "open" | "resolved";
export type Ticket = {
  ticketId: string;
  status: TicketStatus;
  note: string | null;
  question: string | null;
  createdAt: string;
  raisedBy: { name: string | null; email: string | null };
  sessionId: string | null;
  document: {
    documentId: string;
    filename: string | null;
    make: string | null;
    model: string | null;
    year: number | null;
    years?: string | null;
    warrantyKind: Kind | null;
    repository: string | null;
  } | null;
};
export type Warranty = Omit<DocumentItem, "id"> &
  Model & {
    documentId: string;
    warrantyKind: Kind;
    vin: string | null;
    purchaseDate: string | null;
    vehicleId: string | null;
    usable: boolean;
    reviewStatus: ReviewStatus;
    warrantyType?: string | null;
    vinMismatch?: boolean;
    vinDetected: boolean;
    looksExtended?: boolean;
    alsoPending?: {
      documentId: string;
      originalFilename: string;
      uploaderName?: string | null;
      years?: string | null;
    }[];
    needsKindConfirmation: boolean;
    duplicateOf: string | null;
    uploadedBy: string;
    uploaderName?: string | null;
    ownerConfirmedKind?: Kind | null;
    term: TermRange | null;
    history?: ReviewHistory;
    usedInDefects?: number;
    rejectionReason: string | null;
    archivedFrom?: ReviewStatus;
    yours?: boolean;
    kindConfirmed?: boolean;
  };
export type LibraryRow = Model & {
  documentId: string;
  coverageCount: number;
  pinned: boolean;
  filename?: string;
  uploadedBy?: string;
  uploaderName?: string | null;
  term: TermRange | null;
  certifiedAt: string | null;
};
export type WarrantySummary = Model &
  Pick<Warranty, "warrantyKind" | "processingStatus" | "usable"> & {
    documentId: string;
    repository: string;
    vinMismatch?: boolean;
    planVinEnd?: string | null;
    ownerPurchaseDate?: string | null;
    purchaseDate?: string | null;
    reviewed: boolean | null;
    yours: boolean;
  };
export type EligibleWarranty = Model &
  Pick<WarrantySummary, "documentId" | "warrantyKind" | "reviewed" | "yours"> & {
    originalFilename?: string;
    vinSuffix?: string;
    purchaseDate?: string;
  };
export type RegularStatus =
  "available" | "your_upload" | "processing" | "could_not_be_read" | "pending_review" | "not_found" | "needs_year";
export type VehicleWarranties = {
  extended: WarrantySummary[];
  regular: WarrantySummary | null;
  regularStatus: RegularStatus;
  message: string;
};
export type Checked = Partial<Model> & {
  title?: string | null;
  // Live status, if supplied on a fresh defect read. Never infer this from reviewed.
  currentReviewStatus?: ReviewStatus | null;
  message: string | null;
  clause: {
    heading: string | null;
    decision: CoverageDecision | null;
    quote: string | null;
    page: number | null;
    explanation: string | null;
    coverageEndsOn: string | null;
    mileageLimit: number | null;
  } | null;
  documentId: string;
  warrantyKind: Kind;
  decision: CoverageDecision;
  reviewed: boolean | null;
};
export type SkippedWarranty = Pick<Checked, "documentId" | "warrantyKind"> & {
  reason: "still_being_read" | "could_not_be_read" | "other_vin";
};
export type Report = Defect &
  Model & {
    vehicleId?: string;
    checkedWarranties: Checked[];
    skippedWarranties: SkippedWarranty[];
    skippedNote: string | null;
    informationCause?: "purchaseDate" | "mileage" | "mismatch";
    reason?: string;
    clause_results?: ClauseResult[];
    legacyClauses?: ClauseResult[];
    decidedBy: Kind;
    primaryDecision: CoverageDecision;
  };
export type CheckRequest = {
  reportedDefect: string;
  currentMileage?: number;
  purchaseDate?: string;
  boughtUsed?: boolean;
  inServiceDate?: string;
} & ({ vehicleId: string } | { documentId: string });
export type KindRequest = { warrantyKind: Kind; vin?: string; purchaseDate?: string };
export type UploadRequest = KindRequest & Partial<Model> & { file: File; assetType: Asset; vehicleId?: string };
export type UploadSuccess = {
  documentId: string;
  filename: string;
  vinMismatch?: boolean;
  status: string;
  warrantyKind: Kind;
  vehicleId: string | null;
  warnings: string[];
  message: string;
};
export type UploadResult = UploadSuccess | Conflict;
export type ConflictCode = "already_on_platform" | "already_uploaded_by_you" | "already_rejected";
export type Conflict = {
  code: ConflictCode;
  message: string;
  existing: (Model & { documentId: string | null; warrantyKind: Kind }) | null;
};

export const limits = {
  vinMin: 4,
  vinMax: 32,
  mileage: 5_000_000,
  problemMin: 8,
  problemMax: 4000,
  nickname: 40,
} as const;
export const shortName = (s?: string) => (s?.length > 24 ? s.slice(0, 23).trimEnd() + "…" : s);
export const pinLimit = 10;
export const pinError = "You have 10 pinned. Unpin one first.";
export const examples = {
  "Won't start": "The engine won't start and the starter clicks.",
  "Leaking oil": "The engine oil seal has been leaking since Monday.",
  "Warning light": "A warning light comes on when I accelerate.",
};
export const decisions: Record<CoverageDecision, string> = {
  COVERED: "Covered",
  POSSIBLY_COVERED: "Possibly covered",
  NOT_COVERED: "Not covered",
  INFORMATION_ONLY: "We need more information",
};

export const possibleCoverageHint = "Your dealer can claim it; the maker decides";
export const notListedHeading = "Not in this warranty's coverage list";

export function checkSummary(plans: number, regular: boolean) {
  const extended = plans === 1 ? "your Extended plan" : `your ${plans} Extended plans`;
  const maker = "the maker's warranty";
  if (!plans && !regular) return "";
  return "We'll check " + (plans ? extended + (regular ? " first, then " + maker : "") : maker) + ".";
}

export const label = (m: Partial<Model>) =>
  [m?.make, m?.model, m?.years || m?.year].filter(Boolean).join(" ") || "Vehicle details unavailable";
export const shared = (d: Warranty) =>
  d.warrantyKind === "regular" && d.reviewStatus === "certified" && d.usable && !d.duplicateOf;
export function matches(m: Model, q: string, ...extra: string[]) {
  const haystack = [label(m), ...extra].join(" ").toLowerCase();
  return q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((t) => haystack.includes(t) || (/^\d{4}$/.test(t) && modelYears(m).includes(Number(t))));
}
export const matchesVehicle = (v: Vehicle, q: string) => matches(v, q, v.nickname, v.vin?.slice(-6), v.assetType);

function modelYears(m: Model) {
  const range = m.years?.match(/^(\d{4})(?:\s*[–—-]\s*(\d{4}))?$/);
  const from = range ? Number(range[1]) : m.year;
  if (!from) return [];
  const to = Number(range?.[2]) || m.yearTo || from;
  return Array.from({ length: Math.max(1, Math.min(31, to - from + 1)) }, (_, i) => from + i);
}

export function sameModel(a: Model, b: Model) {
  return (
    a.assetType === b.assetType &&
    modelYears(a).some((year) => modelYears(b).includes(year)) &&
    (a.make || "").trim().toLowerCase() === (b.make || "").trim().toLowerCase() &&
    (a.model || "").trim().toLowerCase() === (b.model || "").trim().toLowerCase()
  );
}
export const today = () => new Date().toLocaleDateString("sv-SE");
export function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(value + "T12:00:00").toLocaleDateString("sv-SE") === value;
}
export function inServiceDateError(value?: string | null, purchaseDate?: string) {
  if (!value) return "";
  if (!validDate(value)) return "Use a valid date in MM/DD/YYYY format.";
  if (value > today()) return "The in-service date cannot be in the future.";
  if (purchaseDate && validDate(purchaseDate) && value > purchaseDate)
    return "The original in-service date must be on or before the date you bought it.";
  return "";
}
export function formatDate(s?: string, short = false) {
  if (!s) return "Not added";
  // Civil dates have no timezone. Only instants should cross a calendar boundary.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + "T12:00:00" : s);
  return Number.isNaN(date.valueOf())
    ? "Not added"
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: short ? undefined : "numeric" });
}
export function ago(iso?: string) {
  if (!iso) return "—";
  const n = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  return n < 1
    ? "just now"
    : n < 60
      ? n + " min ago"
      : n < 1440
        ? Math.floor(n / 60) + " h ago"
        : formatDate(iso, true);
}
export const miles = (n?: number) => (n == null ? "Not added" : n.toLocaleString("en-US") + " mi");
export const vinEnd = (vin?: string) => (vin ? "…" + vin.slice(-6) : "No VIN");
export const fullLabel = (v: Vehicle) => label(v) + (v.nickname ? " (" + v.nickname + ")" : "");
export const needsTypeCheck = (d: Warranty) => d.warrantyKind === "regular" && !!(d.vinDetected || d.looksExtended);
export const flagged = (d: Warranty) =>
  needsTypeCheck(d) || (d.warrantyKind === "regular" && !!d.alsoPending?.some((other) => other.documentId !== d.documentId));
export function termLabel(t?: TermRange | null) {
  if (!t) return "";
  const { minMonths: a, maxMonths: b, minMiles: c, maxMiles: d } = t;
  const yrs = (a == null || a % 12 === 0) && (b == null || b % 12 === 0);
  const factor = yrs ? 12 : 1;
  const time =
    a == null && b == null
      ? ""
      : (a == null
          ? "up to " + b / factor
          : b == null
            ? "from " + a / factor
            : a === b
              ? String(a / factor)
              : a / factor + "–" + b / factor) + (yrs ? (a === b && a === 12 ? " yr" : " yrs") : " months");
  const distance = d != null ? "up to " + miles(d) : c != null ? "from " + miles(c) : "";
  return [time, distance, t.unlimitedMiles && "some parts unlimited"].filter(Boolean).join(" · ");
}
export type CheckFailure = {
  code: "no_usable_warranty" | "description" | "mileage" | "timeout" | "inServiceDate";
  regularStatus?: RegularStatus;
  message: string;
};

export type Page<T> = { data: T[]; total: number; page: number; limit: number };
export type Store = {
  vehicles: Vehicle[];
  documents: Warranty[];
  reports: Report[];
  library: LibraryRow[];
  pinned: LibraryRow[];
  pinIds: string[];
  queue: Warranty[];
  warranties: Record<string, VehicleWarranties>;
  eligible: EligibleWarranty[];
};
export const docTitle = (
  d: Pick<Warranty, "make" | "model" | "year" | "years" | "warrantyKind"> & { originalFilename?: string; title?: string },
) => d?.title || (d?.warrantyKind === "extended" && d.originalFilename ? d.originalFilename.replace(/\.pdf$/i, "") : label(d));
export const staffCanOpen = (d: Warranty) => d.warrantyKind === "regular" && d.reviewStatus !== "private";
export const staffDocument = (db: Store, documentId: string) =>
  db.documents.find((d) => d.documentId === documentId && staffCanOpen(d));
export const pending = (db: Store) => db.queue;
export const duplicate = (db: Store, doc: Warranty) =>
  db.library.find((x) => x.documentId !== doc.documentId && sameModel(doc, x));
export function matchingVehicle(db: Store, doc: Model) {
  // Never borrow a date or odometer reading from an arbitrary unit of the same model.
  const matches = db.vehicles.filter((v) => sameModel(v, doc));
  return matches.length === 1 ? matches[0] : undefined;
}
export const possibleYears = (db: Store, v: Vehicle) =>
  [...new Set(db.library.filter((d) => sameModel({ ...v, year: d.year }, d)).flatMap(modelYears))].sort(
    (a, b) => b - a,
  );
export const reading = (d: { processingStatus: string }) =>
  !!d?.processingStatus && !["processing_complete", "failed"].includes(d.processingStatus);
export const normalizeDocument = (d: Warranty): Warranty => ({
  ...d,
  make: d.make ?? "",
  model: d.model ?? "",
  purchaseDate: d.purchaseDate?.slice(0, 10) ?? null,
  uploadedBy: d.uploaderName?.trim() || (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(d.uploadedBy)
    ? "Account · " + d.uploadedBy.slice(0, 8)
    : d.uploadedBy || "—"),
  ownerConfirmedKind: d.kindConfirmed ? d.warrantyKind : null,
});
export function libraryDocument(d: LibraryRow): Warranty {
  return normalizeDocument({
    ...d,
    vin: null,
    purchaseDate: null,
    vehicleId: null,
    warrantyKind: "regular",
    usable: true,
    processingStatus: "processing_complete",
    reviewStatus: "certified",
    currentRepository: "certified",
    needsKindConfirmation: false,
    duplicateOf: null,
    vinDetected: false,
    rejectionReason: null,
    originalFilename: d.filename,
    uploadedBy: d.uploadedBy,
  });
}
export const isNotListed = (code?: string | null) => code?.toLowerCase() === "not_listed";
export const hasCitation = (quote?: string | null, page?: number | null) =>
  !!quote?.trim() && Number.isInteger(page) && page > 0;

export function isExclusion(clause?: ClauseResult) {
  return clause?.coverage_id?.toLowerCase() === "exclusion" || clause?.coverage_type === "Exclusion" || clause?.excluded === true;
}

// Display a citation once, in the PDF evidence block. Keep any separate reasoning and staff references.
export function answerText(text: string | null | undefined, staff: boolean, ...shown: string[]) {
  const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const seen = shown.filter(Boolean).map(normalize).filter(Boolean);
  return (text || "").split(/\r?\n/).filter((line) => {
    if (/^\s*_For warranty staff\s*—\s*coverage reference:/i.test(line)) return staff;
    const plain = normalize(line);
    if (plain === "possiblycoveredaskyourdealer" || plain === "possiblycoveredneedsreview") return false;
    if (!plain) return true;
    return !seen.some((s) => plain === s || plain === "thewarrantysays" + s ||
      plain === "excludedbythewarranty" + s || s === "excludedbythewarranty" + plain);
  }).join("\n").trim();
}

// GET /defects stores the creation response under contextJson, with the skipped note on the first assistant message.
export function reportFromApi(raw: Report): Report {
  const answer = raw.messages?.find((m) => m.role === "assistant")?.evidenceJson;
  const c = raw.contextJson ?? {};
  const stored =
    raw.checkedWarranties ??
    (c.checked_warranties as Checked[]) ??
    (answer?.checked_warranties as Checked[]) ??
    [];
  const skipped =
    raw.skippedWarranties ??
    (c.skipped_warranties as SkippedWarranty[]) ??
    (answer?.skipped_warranties as SkippedWarranty[]) ??
    [];
  const clauses: ClauseResult[] = raw.clause_results?.length ? raw.clause_results :
    Array.isArray(answer?.clause_results) ? answer.clause_results :
    Array.isArray(c.clause_results) ? c.clause_results : [];
  const first = clauses[0];
  const documentId = raw.documentId || first?.document_id || (stored.length === 1 ? stored[0].documentId : undefined);
  const checked = stored.map((w) => {
    // Only the deciding document owns the top-level evidence. Other cards have their own citations.
    const primary = w.documentId === documentId && (!first?.document_id || first.document_id === w.documentId);
    const exclusion = primary && isExclusion(first);
    const transfer = primary && first?.coverage_id === "transfer";
    if (primary && !exclusion && isNotListed(first?.coverage_id || raw.primaryCoverageId)) {
      return {
        ...w,
        clause: {
          heading: notListedHeading,
          decision: w.decision,
          explanation: first?.explanation ?? w.clause?.explanation ?? null,
          quote: null,
          page: null,
          coverageEndsOn: null,
          mileageLimit: null,
        },
      };
    }
    // Older answers put an unrelated coverage row in the card. Only trust a literal
    // exclusion in the explanation, and never reuse the other row's page or term.
    const quoted = w.clause?.explanation?.match(/^Excluded by the warranty:\s*["“](.+)["”]\s*$/i)?.[1];
    if (!exclusion && !transfer && quoted && w.decision === "NOT_COVERED" && quoted !== w.clause?.quote) {
      const previous = primary && Array.isArray(answer?.exclusions_checked)
        ? answer.exclusions_checked.find((item) => item.quote === quoted)
        : undefined;
      return {
        ...w,
        clause: {
          heading: "Warranty exclusion",
          decision: w.decision,
          quote: quoted,
          page: previous?.page_number ?? null,
          explanation: previous?.explanation ?? null,
          coverageEndsOn: null,
          mileageLimit: null,
        },
      };
    }
    if (!primary || !first || (w.clause && !exclusion && !transfer)) return w;
    const citation = first;
    return {
      ...w,
      clause: {
        heading: citation.warranty_heading || (exclusion ? "Warranty exclusion" : w.clause?.heading),
        decision: transfer ? citation.decision ?? w.decision : w.decision,
        quote: citation.quote || (exclusion || transfer ? null : w.clause?.quote),
        page: citation.page_number ?? (citation.quote === w.clause?.quote ? w.clause?.page : null),
        explanation: citation.explanation ?? w.clause?.explanation,
        coverageEndsOn: citation.asset_eligibility?.warranty_expiration_date ?? null,
        mileageLimit: citation.asset_eligibility?.warranty_mileage_limit ?? null,
      },
    };
  });
  const winner = checked.find((d) => d.documentId === documentId);
  const reason =
    winner?.message ||
    String(
      answer?.user_message ?? answer?.answer ?? raw.messages?.find((m) => m.role === "assistant")?.content ?? "",
    );
  const legacyClauses: ClauseResult[] = !checked.length && first ? [first] : [];
  const primaryDecision =
    raw.primaryDecision ?? (answer?.primary_decision as CoverageDecision) ?? winner?.decision;
  return {
    ...raw,
    documentId,
    legacyClauses,
    years: raw.years || winner?.years,
    primaryDecision,
    primaryCoverageId: first?.coverage_id ?? raw.primaryCoverageId,
    purchaseDate: raw.purchaseDate?.slice(0, 10),
    inServiceDate: raw.inServiceDate?.slice(0, 10) ?? null,
    checkedWarranties: checked,
    skippedWarranties: skipped,
    skippedNote: raw.skippedNote ?? (c.skipped_note as string) ?? (answer?.skipped_note as string) ?? null,
    decidedBy: raw.decidedBy ?? (c.decided_by as Kind) ?? winner?.warrantyKind,
    reason,
    informationCause:
      primaryDecision !== "INFORMATION_ONLY"
        ? undefined
        : raw.informationCause ?? (!raw.purchaseDate && winner?.warrantyKind !== "extended"
          ? "purchaseDate"
          : raw.currentMileage == null && raw.assetType !== "trailer"
            ? "mileage"
            : "mismatch"),
  };
}
