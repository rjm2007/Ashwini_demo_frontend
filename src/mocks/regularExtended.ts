// Browser-only fixtures and response builders for the regular / extended design review.
// Keep the wire shapes separate from the local collection that backs each screen.
import type { CoverageDecision, DocumentItem, Defect } from "@/lib/types";

export const people = {
  user: { name: "Alex Rivera", role: "Driver" },
  reviewer: { name: "Jordan Lee", role: "Reviewer" },
  admin: { name: "Sam Carter", role: "Admin" },
};
export type Role = keyof typeof people;
export type Kind = "regular" | "extended";
export type Asset = "truck" | "trailer";
export type VehicleFields = {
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
export type Model = Pick<VehicleFields, "make" | "model" | "year" | "assetType">;
type YearRange = { year?: number; yearTo?: number | null };
type WarrantyModel = Model & { yearTo: number | null; years: string | null };
export type ReviewStatus =
  "in_review" | "reviewer_approved" | "certified" | "rejected" | "archived" | "private";
export type TermRange = {
  minMonths: number | null;
  maxMonths: number | null;
  minMiles: number | null;
  maxMiles: number | null;
  unlimitedMiles: boolean;
};
export type ReviewHistory = {
  uploadedAt: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  certifiedBy: string | null;
  certifiedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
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
    yearTo: number | null;
    years: string | null;
    warrantyKind: Kind | null;
    repository: string | null;
  } | null;
};
export type Warranty = DocumentItem &
  WarrantyModel & {
    documentId: string;
    warrantyKind: Kind;
    vin: string | null;
    purchaseDate: string | null;
    vehicleId: string | null;
    usable: boolean;
    reviewStatus: ReviewStatus;
    vinDetected: boolean;
    needsKindConfirmation: boolean;
    duplicateOf: string | null;
    uploadedBy: string;
    ownerConfirmedKind?: Kind | null;
    term: TermRange | null;
    history?: ReviewHistory;
    usedInDefects?: number;
    rejectionReason: string | null;
    archivedFrom?: ReviewStatus;
    readyAt?: number;
    detectedRange?: YearRange;
  };
export type LibraryRow = WarrantyModel & {
  documentId: string;
  coverageCount: number;
  pinned: boolean;
  term: TermRange | null;
  certifiedAt: string | null;
  uploadedBy?: string;
};
export type WarrantySummary = WarrantyModel &
  Pick<Warranty, "warrantyKind" | "processingStatus" | "usable"> & {
    documentId: string;
    repository: string;
    reviewed: boolean | null;
    yours: boolean;
  };
export type RegularStatus =
  | "available"
  | "your_upload"
  | "processing"
  | "could_not_be_read"
  | "pending_review"
  | "not_found"
  | "needs_year";
export type VehicleWarranties = {
  extended: WarrantySummary[];
  regular: WarrantySummary | null;
  regularStatus: RegularStatus;
  message: string;
};
export type Checked = {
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
  reason: "still_being_read" | "could_not_be_read";
};
export type Report = Defect &
  Model & {
    vehicleId?: string;
    checkedWarranties: Checked[];
    skippedWarranties: SkippedWarranty[];
    skippedNote: string | null;
    expectedRegular?: boolean;
    informationCause?: "purchaseDate" | "mileage" | "mismatch";
    reason?: string;
    assetType: Asset;
    decidedBy: Kind;
    primaryDecision: CoverageDecision;
  };
export type CheckRequest = { reportedDefect: string; currentMileage?: number } & (
  { vehicleId: string } | { documentId: string; purchaseDate?: string }
);
export type KindRequest = { warrantyKind: Kind; vin?: string; purchaseDate?: string };
export type UploadRequest = KindRequest &
  Partial<Model> &
  YearRange & { file: File; assetType: Asset; vehicleId?: string };
type UploadSuccess = {
  documentId: string;
  filename: string;
  status: string;
  warrantyKind: Kind;
  vehicleId: string | null;
  warnings: string[];
  message: string;
};
export type ConflictCode = "already_on_platform" | "already_uploaded_by_you" | "already_rejected";
type Conflict = {
  code: ConflictCode;
  message: string;
  existing: (WarrantyModel & { documentId: string | null; warrantyKind: Kind }) | null;
};
export type UploadResult = UploadSuccess | Conflict | { message: string };
export type Store = {
  vehicles: Vehicle[];
  documents: Warranty[];
  reports: Report[];
  pins: Record<Role, string[]>;
  tickets: Ticket[];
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
export const exampleDefect =
  "Driver-side power window motor stopped working; switch clicks but the window doesn't move.";
export const examples = {
  "Won't start": "The engine won't start and the starter clicks.",
  "Leaking oil": "The engine oil seal has been leaking since Monday.",
  "Warning light": "A warning light comes on when I accelerate.",
};
export const uploadExamples = {
  success: "successful upload",
  detected: "PDF says model years 2019–2023",
  already_on_platform: "already in library",
  exact: "exact file match",
  unlinked: "match without a link",
  already_uploaded_by_you: "already uploaded",
  already_rejected: "previously rejected",
  bad_request: "invalid file",
  too_large: "too large",
};
export type Example = keyof typeof uploadExamples;
export const regularLabels: Record<RegularStatus, string> = {
  available: "From the platform",
  your_upload: "Your upload (not reviewed yet)",
  processing: "Reading your PDF · about 1–3 minutes",
  could_not_be_read:
    "We could not read your upload of the maker's warranty. Please upload a clear copy (a text PDF, not a photo) or contact support.",
  pending_review: "Waiting for review",
  not_found: "Not on the platform yet",
  needs_year: "There are several model years for this vehicle. Choose yours to find the right warranty.",
};
export const decisions: Record<CoverageDecision, string> = {
  COVERED: "Covered",
  POSSIBLY_COVERED: "Possibly covered",
  NOT_COVERED: "Not covered",
  INFORMATION_ONLY: "We need more information",
};

const vehicles: Vehicle[] = [
  {
    id: "volvo",
    assetType: "truck",
    make: "Volvo",
    model: "VNL 760",
    year: 2024,
    nickname: "Blue Ridge",
    vin: "4V4NC9EH4RN384291",
    purchaseDate: "2024-02-14",
    currentMileage: 82410,
  },
  {
    id: "kenworth",
    assetType: "truck",
    make: "Kenworth",
    model: "T680",
    year: 2023,
    nickname: "Long Haul",
    vin: "1XKYDP9X6PJ205864",
    purchaseDate: "2023-09-20",
    currentMileage: 116240,
  },
  {
    id: "utility",
    assetType: "trailer",
    make: "Utility",
    model: "3000R",
    year: 2025,
    nickname: "Reefer 12",
    vin: "1UYVS2532SU071392",
    purchaseDate: "2025-03-11",
    currentMileage: 34900,
  },
  {
    id: "mack",
    assetType: "truck",
    make: "Mack",
    model: "Anthem",
    year: 2025,
    nickname: "West Coast",
    vin: "1M1AN4GY9SM508172",
    currentMileage: 18210,
  },
  { id: "pete", assetType: "truck", make: "Peterbilt", model: "579", year: 2026, vin: "1XPBDP9X6TD640942" },
  {
    id: "year",
    make: "Volvo",
    model: "VNL 760",
    assetType: "truck",
    nickname: "Harbor",
    currentMileage: 16600,
  },
  {
    id: "no-vin",
    make: "Great Dane",
    model: "Everest",
    assetType: "trailer",
    year: 2024,
    nickname: "Dry Van",
    currentMileage: 10205,
  },
  {
    id: "cascadia",
    make: "Freightliner",
    model: "Cascadia",
    assetType: "truck",
    year: 2025,
    nickname: "Portland regional delivery truck",
    vin: "1FUJGLDR5SL432102",
    purchaseDate: "2025-03-18",
    currentMileage: 54280,
  },
  {
    id: "pinnacle",
    make: "Mack",
    model: "Pinnacle",
    assetType: "truck",
    year: 2024,
    nickname: "Red River",
    vin: "1M1AW07Y5RM620452",
    purchaseDate: "2024-09-12",
    currentMileage: 38720,
  },
  {
    id: "w900",
    make: "Kenworth",
    model: "W900",
    assetType: "truck",
    year: 2022,
    vin: "1XKWD49X7NJ234502",
    purchaseDate: "2022-05-26",
    currentMileage: 141200,
  },
  {
    id: "ridgeline",
    make: "Ridgeline",
    model: "RX500",
    assetType: "truck",
    year: 2021,
    vin: "1RX5KM8D6MT271409",
    purchaseDate: "2024-08-05",
    currentMileage: 67800,
  },
];
const catalog: [string, string, number, Asset, number, string, number?][] = [
  ["Volvo", "VNL 760", 2024, "truck", 38, "Jordan Lee"],
  ["Freightliner", "Cascadia", 2025, "truck", 42, "Taylor Brooks"],
  ["Great Dane", "Everest", 2024, "trailer", 24, "Morgan Cole"],
  ["Volvo", "VNR 660", 2025, "truck", 36, "Sam Carter"],
  ["Kenworth", "T880", 2024, "truck", 31, "Jordan Lee"],
  ["Utility", "4000D-X", 2025, "trailer", 18, "Sam Carter"],
  ["Mack", "Pinnacle", 2024, "truck", 28, "Casey Reed"],
  ["Volvo", "VNL 860", 2026, "truck", 40, "Taylor Brooks"],
  ["Wabash", "Duraplate", 2025, "trailer", 22, "Jordan Lee"],
  ["International", "LT", 2024, "truck", 33, "Morgan Cole"],
  ["Western Star", "49X", 2025, "truck", 30, "Casey Reed"],
  ["Volvo", "VNL 760", 2023, "truck", 32, "Sam Carter"],
  ["Ridgeline", "RX500", 2019, "truck", 34, "Jordan Lee", 2023],
];
export function rangeError(year?: number, yearTo?: number | null) {
  if (yearTo == null) return "";
  if (!year) return "Choose the first model year before adding the last one.";
  if (yearTo < year) return "The last model year can't be before the first one.";
  if (yearTo - year > 30) return "A warranty can cover at most 30 model years.";
  return "";
}
export function modelYears(year?: number, yearTo?: number | null) {
  const end = year && yearTo > year ? yearTo : null;
  return { year, yearTo: end, years: end ? year + "–" + end : year ? String(year) : null };
}
export const modelFields = ({ make, model, year, yearTo, assetType }: Model & YearRange): WarrantyModel => ({
  make,
  model,
  assetType,
  ...modelYears(year, yearTo),
});
export const label = (m: Model & { years?: string }) =>
  [m.make, m.model, m.years || m.year].filter(Boolean).join(" ");
export const mine = (d: Warranty, role: Role) => d.uploadedBy === people[role].name;
export const shared = (d: Warranty) =>
  d.warrantyKind === "regular" && d.reviewStatus === "certified" && d.usable && !d.duplicateOf;
export const matches = (m: Model & YearRange, q: string) =>
  q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every(
      (t) =>
        label(m).toLowerCase().includes(t) ||
        (/^\d{4}$/.test(t) && m.year <= Number(t) && Number(t) <= (m.yearTo ?? m.year)),
    );
function sameProduct(a: Model, b: Model) {
  return (
    a.assetType === b.assetType &&
    a.make.trim().toLowerCase() === b.make.trim().toLowerCase() &&
    a.model.trim().toLowerCase() === b.model.trim().toLowerCase()
  );
}
// Vehicles are single-year intervals. Endpoints are inclusive for both lookup and duplicate checks.
export function sameModel(a: Model & YearRange, b: Model & YearRange) {
  return sameProduct(a, b) && a.year <= (b.yearTo ?? b.year) && b.year <= (a.yearTo ?? a.year);
}
const baseTime = "2026-12-22T12:00:00.000Z";
export const today = () => new Date().toLocaleDateString("sv-SE");
export function formatDate(s?: string, short = false) {
  if (!s) return "Not added";
  const date = new Date(s.slice(0, 10) + "T12:00:00");
  return Number.isNaN(date.valueOf())
    ? "Not added"
    : date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: short ? undefined : "numeric",
      });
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
export const flagged = (d: Warranty) => d.warrantyKind === "regular" && d.vinDetected;
export const docTitle = (
  d: Model & { documentId?: string; warrantyKind?: Kind; originalFilename?: string },
) =>
  d.warrantyKind !== "extended"
    ? label(d)
    : d.documentId === "plus"
      ? "Blue Ridge Extended Care"
      : d.originalFilename?.replace(/\.pdf$/i, "") || label(d) + " Extended";
function documentRow(
  documentId: string,
  m: Model & YearRange,
  originalFilename: string,
  data: Partial<Warranty> = {},
): Warranty {
  const reviewStatus = data.warrantyKind === "extended" ? "private" : (data.reviewStatus ?? "in_review");
  const processingStatus = data.processingStatus ?? "processing_complete";
  const uploadedAt = data.uploadedAt || "2026-12-12T08:20:00Z";
  const certified = reviewStatus === "certified";
  const approved = certified || reviewStatus === "reviewer_approved",
    rejected = reviewStatus === "rejected";
  const history: ReviewHistory = {
    uploadedAt,
    reviewedBy: approved ? people.reviewer.name : null,
    reviewedAt: approved
      ? certified
        ? "2026-12-14T10:00:00Z"
        : new Date(Date.now() - 7200000).toISOString()
      : null,
    certifiedBy: certified ? people.admin.name : null,
    certifiedAt: certified
      ? documentId === "standard"
        ? new Date(Date.now() - 7200000).toISOString()
        : "2026-12-20T10:00:00Z"
      : null,
    rejectedBy: rejected ? people.reviewer.name : null,
    rejectedAt: rejected ? "2026-12-14T14:00:00Z" : null,
  };
  return {
    uploadedAt,
    history,
    rejectionReason: null,
    term:
      documentId === "lib-6"
        ? null
        : documentId === "lib-1"
          ? { minMonths: 12, maxMonths: 60, minMiles: 100000, maxMiles: 750000, unlimitedMiles: true }
          : documentId === "lib-2"
            ? { minMonths: null, maxMonths: null, minMiles: null, maxMiles: 420000, unlimitedMiles: false }
            : documentId === "lib-3"
              ? { minMonths: 24, maxMonths: 48, minMiles: null, maxMiles: null, unlimitedMiles: true }
              : { minMonths: 36, maxMonths: 36, minMiles: 350000, maxMiles: 350000, unlimitedMiles: false },
    ...modelFields({ ...m, yearTo: data.warrantyKind === "extended" ? null : m.yearTo }),
    originalFilename,
    uploadedBy: people.user.name,
    warrantyKind: "regular",
    vehicleId: null,
    vin: null,
    purchaseDate: null,
    vinDetected: false,
    needsKindConfirmation: false,
    duplicateOf: null,
    processingStatus,
    coverageCount: 26,
    currentRepository: reviewStatus === "private" ? "private" : certified ? "certified" : "pending",
    usable: processingStatus === "processing_complete" && !["rejected", "archived"].includes(reviewStatus),
    ...data,
    reviewStatus,
    documentId,
    id: documentId,
  };
}
const [volvo, kenworth, utility, mack, pete, , , cascadia, pinnacle, w900, ridgeline] = vehicles;
const documents = [
  documentRow("flag", kenworth, "T680 Protection Plan.pdf", {
    vehicleId: kenworth.id,
    vin: kenworth.vin,
    vinDetected: true,
    needsKindConfirmation: true,
  }),
  documentRow("plus", volvo, "Blue Ridge Extended Care.pdf", {
    vehicleId: volvo.id,
    warrantyKind: "extended",
    vin: volvo.vin,
    vinDetected: true,
    purchaseDate: volvo.purchaseDate,
  }),
  documentRow("reading-plan", cascadia, "Cascadia Protection Plan.pdf", {
    warrantyKind: "extended",
    vehicleId: cascadia.id,
    vin: cascadia.vin,
    purchaseDate: cascadia.purchaseDate,
    processingStatus: "processing",
    uploadedAt: baseTime,
    coverageCount: 0,
  }),
  documentRow("failed-plan", pinnacle, "Pinnacle Care.pdf", {
    warrantyKind: "extended",
    vehicleId: pinnacle.id,
    vin: pinnacle.vin,
    processingStatus: "failed",
    coverageCount: 0,
    uploadedAt: "2026-12-21T10:00:00Z",
  }),
  documentRow("trailer", utility, "Utility 3000R Warranty.pdf", {
    vehicleId: utility.id,
    processingStatus: "processing",
  }),
  documentRow("standard", { ...volvo, year: 2020, yearTo: 2022 }, "VNL Manufacturer Warranty.pdf", {
    reviewStatus: "certified",
  }),
  documentRow("declined", pete, "Service Invoice.pdf", {
    reviewStatus: "rejected",
    rejectionReason: "Not a warranty",
  }),
  documentRow("failed", w900, "W900 Warranty Scan.pdf", {
    vehicleId: w900.id,
    processingStatus: "failed",
    coverageCount: 0,
  }),
  documentRow("copy", volvo, "Volvo VNL Warranty.pdf", {
    duplicateOf: "lib-1",
    vehicleId: volvo.id,
    reviewStatus: "certified",
  }),
  documentRow("pending", mack, "Anthem Warranty.pdf", {
    uploadedBy: "Taylor Brooks",
    reviewStatus: "reviewer_approved",
  }),
  documentRow(
    "flatbed",
    { make: "Fontaine", model: "Revolution", year: 2025, assetType: "trailer" },
    "Revolution 2025.pdf",
    { uploadedBy: "Morgan Cole" },
  ),
  documentRow("conflict", { ...volvo, year: 2019, yearTo: 2020 }, "VNL Coverage.pdf", {
    uploadedBy: "Taylor Brooks",
  }),
  documentRow("overlap", { ...ridgeline, year: 2023, yearTo: 2025 }, "RX500 Warranty.pdf", {
    uploadedBy: "Morgan Cole",
    reviewStatus: "reviewer_approved",
  }),
  documentRow("archived", { ...mack, year: 2021 }, "Mack 2021.pdf", {
    uploadedBy: "Jordan Lee",
    reviewStatus: "archived",
    archivedFrom: "certified",
  }),
  documentRow("private", { ...pete, year: 2023 }, "Peterbilt Extra Care.pdf", {
    uploadedBy: "Casey Reed",
    warrantyKind: "extended",
    vinDetected: true,
    vin: "1XPBDP9X6PD869451",
  }),
  ...catalog.map(([make, model, year, assetType, coverageCount, uploadedBy, yearTo], i) =>
    documentRow(
      "lib-" + (i + 1),
      { make, model, year, yearTo, assetType },
      make + " " + model + " " + modelYears(year, yearTo).years + ".pdf",
      {
        coverageCount,
        // Other drivers' checks, before adding the two Volvo checks in this tab.
        usedInDefects: i === 0 ? 10 : 0,
        uploadedBy,
        reviewStatus: "certified",
      },
    ),
  ),
];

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
// Only staff responses contain a history and the defect usage count.
export const staffCanOpen = (d: Warranty) => d.warrantyKind === "regular" && d.reviewStatus !== "private";
export function staffDocument(db: Store, documentId: string) {
  return db.documents.find((d) => d.documentId === documentId && staffCanOpen(d));
}
// Private plans must not become accessible through a saved defect, even after a type change.
export function visibleReports(db: Store, role: Role) {
  if (role === "user") return db.reports.filter((r) => r.createdBy === people.user.name);
  const allowed = new Set(db.documents.filter(staffCanOpen).map((d) => d.documentId));
  return db.reports.filter(
    (r) =>
      allowed.has(r.documentId) &&
      r.decidedBy === "regular" &&
      [...r.checkedWarranties, ...r.skippedWarranties].every(
        (w) => w.warrantyKind === "regular" && allowed.has(w.documentId),
      ),
  );
}
export function listDocuments(db: Store, role: Role): Warranty[] {
  return db.documents
    .filter((d) =>
      role === "user"
        ? mine(d, role) && d.reviewStatus !== "archived"
        : staffCanOpen(d) || d.processingStatus === "failed",
    )
    .map((d) => {
      const { history, usedInDefects, ...rest } = d;
      if (role === "user") return rest;
      if (!staffCanOpen(d))
        return {
          ...rest,
          originalFilename: null,
          vin: null,
          vinDetected: false,
          vehicleId: null,
          purchaseDate: null,
          history,
          usedInDefects: 0,
        };
      return {
        ...rest,
        history,
        usedInDefects:
          (usedInDefects ?? 0) +
          db.reports.filter(
            (r) =>
              r.documentId === d.documentId || r.checkedWarranties.some((w) => w.documentId === d.documentId),
          ).length,
      };
    });
}
export const matchingVehicle = (db: Store, m: Model) => db.vehicles.find((v) => sameModel(v, m));
export function library(
  db: Store,
  role: Role,
  { q = "", assetType = "", page = 1, limit = 6, archived = false } = {},
) {
  const rows: LibraryRow[] = db.documents
    .filter(
      (d) =>
        (archived && role !== "user"
          ? d.reviewStatus === "archived" &&
            d.archivedFrom === "certified" &&
            d.warrantyKind === "regular" &&
            !d.duplicateOf
          : shared(d)) &&
        matches(d, q) &&
        (!assetType || d.assetType === assetType),
    )
    .sort(
      (a, b) =>
        (role === "user" ? Number(!!matchingVehicle(db, b)) - Number(!!matchingVehicle(db, a)) : 0) ||
        a.make.localeCompare(b.make) ||
        a.model.localeCompare(b.model) ||
        b.year - a.year,
    )
    .map((d) => ({
      ...modelFields(d),
      documentId: d.documentId,
      coverageCount: d.coverageCount,
      pinned: db.pins[role].includes(d.documentId),
      term: d.term,
      certifiedAt: d.history?.certifiedAt ?? null,
      ...(role !== "user" && { uploadedBy: d.uploadedBy }),
    }));
  return { data: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit };
}
export function pins(db: Store, role: Role) {
  const { data } = library(db, role, { limit: db.documents.length });
  return db.pins[role].flatMap((id) => data.filter((row) => row.documentId === id));
}
export function pending(db: Store) {
  return db.documents
    .filter(
      (d) =>
        staffCanOpen(d) &&
        ["in_review", "reviewer_approved"].includes(d.reviewStatus) &&
        d.processingStatus !== "failed",
    )
    .sort((a, b) => Number(flagged(b)) - Number(flagged(a)))
    .map((d) => ({
      ...d,
      documentId: d.documentId,
      vinFoundButRegular: flagged(d),
      usableByOwner: d.usable,
    }));
}
function summary(d: Warranty, role: Role): WarrantySummary {
  return {
    ...modelFields(d),
    documentId: d.documentId,
    warrantyKind: d.warrantyKind,
    repository: d.currentRepository,
    processingStatus: d.processingStatus,
    usable: d.usable,
    reviewed: d.warrantyKind === "extended" ? null : d.reviewStatus === "certified",
    yours: mine(d, role),
  };
}
export function eligible(db: Store, role: Role) {
  return db.documents
    .filter(
      (d) =>
        shared(d) || ((role === "user" || staffCanOpen(d)) && mine(d, role) && d.usable && !d.duplicateOf),
    )
    .map((d) => summary(d, role));
}
// Availability is a model lookup. Never return another driver's pending file or private plan.
export function availability(db: Store, role: Role, model: Model) {
  const rows = db.documents.filter(
    (d) =>
      !d.duplicateOf &&
      !["rejected", "archived"].includes(d.reviewStatus) &&
      sameModel(d, model) &&
      (staffCanOpen(d) || (role === "user" && mine(d, role))),
  );
  const certified = rows.filter(shared);
  const own = rows.filter((d) => mine(d, role));
  const ready = certified.length ? certified : own.filter((d) => d.usable);
  const reading = own.filter((d) => d.processingStatus === "processing");
  const pending = rows.filter((d) => d.processingStatus !== "failed");
  const status = ready.length
    ? "available"
    : reading.length
      ? "processing"
      : pending.length
        ? "pending_review"
        : "not_found";
  const documents = (ready.length ? ready : reading.length ? reading : pending).map((d) => ({
    ...modelFields(d),
    ...(shared(d) || mine(d, role) || role !== "user" ? { documentId: d.documentId } : {}),
    ...(mine(d, role) || role !== "user" ? { filename: d.originalFilename } : {}),
    ...(!shared(d) && mine(d, role) && { usable: d.usable }),
    ...(!shared(d) && {
      status: !mine(d, role)
        ? "waiting for review"
        : !d.usable
          ? "being read"
          : d.warrantyKind === "extended"
            ? "private"
            : "waiting for review",
    }),
  }));
  return {
    status,
    documents,
    message: status === "available" ? "You can check coverage now." : regularLabels[status],
  };
}
// Keep the legacy vehicle group shape and expose only a VIN suffix for the owner's choices.
export function eligibleDocuments(db: Store, role: Role) {
  type Option = Pick<WarrantySummary, "documentId" | "warrantyKind" | "assetType" | "yours" | "reviewed"> & {
    originalFilename: string | null;
    vinSuffix: string | null;
  };
  const groups = new Map<string, Omit<WarrantyModel, "assetType"> & { vehicles: Option[] }>();
  const byId = new Map(db.documents.map((d) => [d.documentId, d]));
  for (const row of eligible(db, role)) {
    const { make, model, year, yearTo, years, documentId, assetType, warrantyKind, yours, reviewed } = row;
    const key = JSON.stringify([make, model, year, yearTo, assetType]);
    const doc = byId.get(documentId);
    if (!groups.has(key)) groups.set(key, { make, model, year, yearTo, years, vehicles: [] });
    groups.get(key).vehicles.push({
      documentId,
      assetType,
      warrantyKind,
      yours,
      reviewed,
      originalFilename: yours || role !== "user" ? doc.originalFilename : null,
      vinSuffix: yours ? doc.vin?.slice(-6) || null : null,
    });
  }
  return [...groups.values()];
}
export function coverage(db: Store, v: Vehicle, role: Role): VehicleWarranties {
  if (!v.year && possibleYears(db, v).length > 1)
    return { regular: null, extended: [], regularStatus: "needs_year", message: regularLabels.needs_year };
  const rows = db.documents.filter(
    (d) =>
      !["rejected", "archived"].includes(d.reviewStatus) &&
      !d.duplicateOf &&
      (v.year ? sameModel(v, d) : sameProduct(v, d)),
  );
  const extended = rows
    .filter(
      (d) =>
        role === "user" &&
        d.warrantyKind === "extended" &&
        mine(d, role) &&
        (d.vin ? d.vin === v.vin : d.vehicleId === v.id),
    )
    .map((d) => summary(d, role));
  const regulars = rows.filter((d) => d.warrantyKind === "regular");
  const own = regulars.filter((d) => mine(d, role));
  // A readable copy takes priority over a processing or failed upload.
  const best =
    regulars.find(shared) ||
    own.find((d) => d.usable) ||
    own.find((d) => d.processingStatus !== "failed") ||
    own[0];
  let regularStatus: RegularStatus;
  if (best && shared(best)) regularStatus = "available";
  else if (best?.usable) regularStatus = "your_upload";
  else if (best?.processingStatus === "failed") regularStatus = "could_not_be_read";
  else if (best) regularStatus = "processing";
  else regularStatus = regulars.some((d) => d.processingStatus !== "failed") ? "pending_review" : "not_found";
  return {
    extended,
    regular: best ? summary(best, role) : null,
    regularStatus,
    message: regularLabels[regularStatus],
  };
}
export function possibleYears(db: Store, m: Model) {
  const years = new Set<number>();
  for (const d of db.documents) {
    if (!shared(d) || !sameProduct(d, m) || !d.year) continue;
    for (let year = d.year; year <= (d.yearTo ?? d.year); year++) years.add(year);
  }
  return [...years].sort((a, b) => b - a);
}
export function confirmKind(
  doc: Warranty,
  input: KindRequest,
  byOwner = true,
  vehicleYear?: number,
): Warranty {
  if (doc.reviewStatus !== "in_review" && !(byOwner && doc.reviewStatus === "private")) return doc;
  return {
    ...doc,
    ...(input.warrantyKind === "extended" && modelYears(vehicleYear ?? doc.year)),
    warrantyKind: input.warrantyKind,
    reviewStatus: input.warrantyKind === "extended" ? "private" : "in_review",
    currentRepository: input.warrantyKind === "extended" ? "private" : "pending",
    vin: input.vin || doc.vin,
    purchaseDate: input.warrantyKind === "extended" ? input.purchaseDate || null : null,
    needsKindConfirmation: false,
    ownerConfirmedKind: byOwner ? input.warrantyKind : doc.ownerConfirmedKind,
  };
}
export function markPrivate(
  db: Store,
  role: Role,
  documentId: string,
  body: { warrantyKind: "extended" },
  save: (d: Warranty) => void,
) {
  const doc = staffDocument(db, documentId);
  if (role === "user" || !doc || doc.reviewStatus !== "in_review" || !flagged(doc)) return null;
  save(confirmKind(doc, body, false, db.vehicles.find((v) => v.id === doc.vehicleId)?.year));
  return {
    documentId,
    warrantyKind: body.warrantyKind,
    message: "Marked as Extended. The warranty is now private.",
  };
}
export function review(doc: Warranty, reviewStatus: ReviewStatus, role: Role, reason?: string): Warranty {
  if (
    !staffCanOpen(doc) ||
    role === "user" ||
    reviewStatus === "private" ||
    (role !== "admin" && (reviewStatus === "certified" || doc.reviewStatus === "archived"))
  )
    return doc;
  const at = new Date().toISOString(),
    by = people[role].name;
  const archive = reviewStatus === "archived",
    restore = doc.reviewStatus === "archived";
  const event = archive
    ? "Archived"
    : restore
      ? "Restored"
      : reviewStatus === "certified"
        ? "Certified"
        : reviewStatus === "rejected"
          ? "Rejected"
          : "Approved";
  return {
    ...doc,
    reviewStatus,
    archivedFrom: archive ? doc.reviewStatus : undefined,
    currentRepository: archive ? "archived" : reviewStatus === "certified" ? "certified" : "pending",
    usable:
      !["archived", "rejected"].includes(reviewStatus) && doc.processingStatus === "processing_complete",
    needsKindConfirmation: false,
    rejectionReason:
      reviewStatus === "rejected"
        ? reason || doc.rejectionReason || null
        : archive
          ? doc.rejectionReason
          : null,
    history: {
      ...doc.history,
      ...(event === "Approved"
        ? { reviewedBy: by, reviewedAt: at }
        : event === "Certified"
          ? { certifiedBy: by, certifiedAt: at }
          : event === "Rejected"
            ? { rejectedBy: by, rejectedAt: at }
            : {}),
    },
  };
}
export function duplicate(db: Store, d: Warranty) {
  return (
    d.warrantyKind === "regular" &&
    db.documents.find((row) => row.documentId !== d.documentId && shared(row) && sameModel(row, d))
  );
}
export function reviewConflict(db: Store, doc: Warranty) {
  const existing = duplicate(db, doc);
  if (!existing) return null;
  return {
    message:
      "A certified warranty for " +
      label(existing) +
      " already exists, and its model years overlap this one.",
    duplicateOf: { documentId: existing.documentId, ...modelFields(existing) },
  };
}
export function updateModelYears(doc: Warranty, role: Role, body: { year: number; yearTo: number | null }) {
  if (
    role === "user" ||
    !staffCanOpen(doc) ||
    !["in_review", "reviewer_approved"].includes(doc.reviewStatus) ||
    !body.year ||
    rangeError(body.year, body.yearTo)
  )
    return doc;
  return { ...doc, ...modelYears(body.year, body.yearTo) };
}
export function upload(db: Store, role: Role, input: UploadRequest, example?: Example): UploadResult {
  if (role !== "user" && input.warrantyKind === "extended") return { message: "Choose a maker's warranty." };
  const file = input.file;
  if (example === "too_large" || file.size > 50 * 1024 * 1024)
    return { message: "This file is too large. Choose a PDF up to 50 MB." };
  if (example === "bad_request" || !file.size || !file.name.toLowerCase().endsWith(".pdf"))
    return { message: "Choose a valid, non-empty PDF file." };
  const owned = db.documents.filter((d) => mine(d, role));
  const saved = db.vehicles.find((v) => v.id === input.vehicleId);
  const year = input.year ?? saved?.year;
  const yearTo = input.warrantyKind === "regular" ? input.yearTo : null;
  const invalidRange = rangeError(year, yearTo);
  if (invalidRange) return { message: invalidRange };
  const model = {
    make: saved?.make ?? input.make,
    model: saved?.model ?? input.model,
    year,
    yearTo,
    assetType: input.assetType,
  };
  // Fixture filenames stand in for file identity. A rejected copy stays blocked after archival.
  const rejected = db.documents.find(
    (d) =>
      d.originalFilename === file.name &&
      (d.reviewStatus === "rejected" || (d.reviewStatus === "archived" && d.archivedFrom === "rejected")),
  );
  const local = owned.find((d) => d.originalFilename === file.name && d.reviewStatus !== "archived");
  const platform = db.documents.find((d) => shared(d) && sameModel(d, model));
  const code = rejected
    ? "already_rejected"
    : (example === "exact" || example === "unlinked" ? "already_on_platform" : example) ||
      (local
        ? "already_uploaded_by_you"
        : input.warrantyKind === "regular" && platform
          ? "already_on_platform"
          : "success");
  if (code === "already_rejected")
    return {
      code,
      message: "Our team already rejected this file, so it can't be uploaded again.",
      existing:
        local?.reviewStatus === "rejected"
          ? {
              documentId: local.documentId,
              ...modelFields(local),
              warrantyKind: local.warrantyKind,
            }
          : null,
    };
  if (code === "already_on_platform" || code === "already_uploaded_by_you") {
    const exact = db.documents.find((d) => d.documentId === "standard" && shared(d));
    const existing =
      code === "already_on_platform" ? (example === "exact" ? exact : platform || exact) : local;
    return {
      code,
      message:
        code === "already_on_platform"
          ? "This warranty is already on the platform."
          : "You already uploaded this file.",
      existing: existing
        ? {
            documentId: example === "unlinked" ? null : existing.documentId,
            ...modelFields(existing),
            warrantyKind: existing.warrantyKind,
          }
        : null,
    };
  }
  return {
    documentId: "upload-" + Date.now(),
    filename: file.name,
    status: "processing",
    warrantyKind: input.warrantyKind,
    vehicleId: input.vehicleId || "vehicle-" + Date.now(),
    warnings: input.warrantyKind === "extended" && !input.vin ? ["no_vin"] : [],
    message:
      input.warrantyKind === "extended"
        ? "Uploaded. You can use it for your defects as soon as it has been read (about 1–3 minutes). It stays private to you."
        : "Uploaded. You can use it for your defects as soon as it has been read (about 1–3 minutes). Our team will also review it.",
  };
}
export function saveUpload(
  db: Store,
  role: Role,
  input: UploadRequest,
  out: UploadSuccess,
  example?: Example,
): Store {
  const v = db.vehicles.find((row) => row.id === out.vehicleId);
  const vehicle: Vehicle = v || {
    id: out.vehicleId,
    assetType: input.assetType,
    make: input.make,
    model: input.model,
    year: input.year,
    vin: input.vin,
    purchaseDate: input.purchaseDate,
  };
  const model = { ...vehicle, year: input.year ?? vehicle.year, yearTo: input.yearTo };
  const doc = documentRow(out.documentId, model, out.filename, {
    ...(example === "detected" &&
      input.warrantyKind === "regular" && { detectedRange: { year: 2019, yearTo: 2023 } }),
    warrantyKind: out.warrantyKind,
    vehicleId: out.vehicleId,
    vin: input.vin || null,
    purchaseDate: input.purchaseDate || null,
    uploadedBy: people[role].name,
    processingStatus: out.status,
    uploadedAt: new Date().toISOString(),
    readyAt: Date.now() + 2600,
    coverageCount: 0,
  });
  return {
    ...db,
    documents: [doc, ...db.documents],
    vehicles:
      role !== "user"
        ? db.vehicles
        : !v
          ? [vehicle, ...db.vehicles]
          : db.vehicles.map((row) =>
              row.id === v.id && !row.vin && input.vin ? { ...row, vin: input.vin } : row,
            ),
  };
}
export function finishReading(db: Store, documentId: string): Store {
  return {
    ...db,
    documents: db.documents.map((d) =>
      d.documentId === documentId && d.processingStatus === "processing"
        ? {
            ...d,
            ...(d.detectedRange &&
              d.warrantyKind === "regular" &&
              modelYears(d.detectedRange.year, d.detectedRange.yearTo)),
            detectedRange: undefined,
            processingStatus: "processing_complete",
            usable: !["rejected", "archived"].includes(d.reviewStatus),
            coverageCount: 22,
            readyAt: null,
          }
        : d,
    ),
  };
}

// This is a handful of example outcomes, not a coverage engine.
const terms = {
  window: [
    "Cab electrical equipment",
    "Power window motors are covered for electrical and mechanical failure.",
  ],
  base: ["Cab exclusions", "Power window motors are excluded from the original equipment warranty."],
  drive: ["Powertrain", "Engine oil seals and drive axle repairs are covered for defects in materials."],
  wear: ["Wear items", "Normal wear of brake pads, tires and wiper blades is excluded."],
  lights: ["Lighting", "Failures in the original light assemblies are covered."],
  corrosion: ["Corrosion", "Perforation caused by corrosion is covered without a mileage limit."],
  frame: ["Trailer structure", "The frame and crossmembers are covered for defects in workmanship."],
  inspect: ["Inspection", "An inspection must confirm the cause of failure before a repair is approved."],
};
type Term = keyof typeof terms;
function sections(d: Model & { warrantyKind: Kind; term?: TermRange }): Term[] {
  const list: Term[] =
    d.assetType === "trailer"
      ? ["frame", "wear", "inspect"]
      : [d.warrantyKind === "extended" ? "window" : "base", "drive", "wear", "inspect"];
  if (d.term?.unlimitedMiles) {
    if (d.term.minMiles != null) list.push("lights");
    list.push("corrosion");
  }
  return list;
}
function periodFor(doc: Warranty, key: Term) {
  const term = doc.term;
  const unlimited = term?.unlimitedMiles && (key === "corrosion" || term.maxMiles == null);
  const duration = key === "corrosion" ? term?.minMonths : term?.maxMonths;
  return {
    duration_months: doc.warrantyKind === "extended" ? 48 : (duration ?? null),
    mileage_limit: unlimited ? null : ((key === "lights" ? term?.minMiles : term?.maxMiles) ?? null),
    mileage_unit: unlimited ? "unlimited" : "miles",
  };
}
function evaluate(doc: Warranty, issue: string) {
  const list = sections(doc);
  const topic: Term =
    list.includes("corrosion") && /corrosion|rust perforation/i.test(issue)
      ? "corrosion"
      : list.includes("lights") && /light assembl/i.test(issue)
        ? "lights"
        : /worn|wear|brake pads?|tires?|wiper/i.test(issue)
          ? "wear"
          : doc.assetType === "trailer"
            ? /frame|crossmember/i.test(issue)
              ? "frame"
              : "inspect"
            : /power window|window motor/i.test(issue)
              ? doc.warrantyKind === "extended"
                ? "window"
                : "base"
              : /oil seal|drive axle/i.test(issue)
                ? "drive"
                : "inspect";
  const decision: Checked["decision"] =
    topic === "inspect" ? "POSSIBLY_COVERED" : ["wear", "base"].includes(topic) ? "NOT_COVERED" : "COVERED";
  const [heading, quote] = terms[topic];
  const explanation =
    decision === "COVERED"
      ? "This part is listed in the warranty. The provider must still approve the repair."
      : decision === "NOT_COVERED"
        ? "The policy excludes this repair."
        : "Covered only if an inspection confirms the cause.";
  return {
    decision,
    section: "Section " + (list.indexOf(topic) + 1),
    heading,
    quote,
    explanation,
    period: periodFor(doc, topic),
  };
}
function skippedMessage(rows: SkippedWarranty[]) {
  if (!rows.length) return null;
  return rows
    .map(({ warrantyKind, reason }) => {
      const kind = warrantyKind === "extended" ? "Extended" : "Regular";
      return reason === "still_being_read"
        ? "Your " +
            kind +
            " warranty is still being read, so we did not check it yet. Check again in a few minutes."
        : "Your " + kind + " warranty could not be read, so we did not check it. Upload a clearer copy.";
    })
    .join(" ");
}
export type CheckFailure = {
  code: "no_usable_warranty" | "description" | "mileage" | "timeout";
  regularStatus?: RegularStatus;
  message: string;
};
export function checkDefect(
  db: Store,
  role: Role,
  body: CheckRequest,
  id = "check-" + Date.now(),
  simulate?: Report["informationCause"] | "timeout",
): Report | CheckFailure {
  if (
    body.currentMileage != null &&
    (!Number.isInteger(body.currentMileage) ||
      body.currentMileage < 0 ||
      body.currentMileage > limits.mileage)
  )
    return { code: "mileage", message: "Enter 0 to 5,000,000 mi." };
  if (body.reportedDefect.length > limits.problemMax)
    return { code: "description", message: "Use up to 4,000 characters." };
  if (body.reportedDefect.trim().length < limits.problemMin)
    return { code: "description", message: "Say which part and what it's doing" };
  const vehicle =
    "vehicleId" in body && role === "user" ? db.vehicles.find((v) => v.id === body.vehicleId) : null;
  const source = vehicle && coverage(db, vehicle, role);
  const candidates = source ? [...source.extended, source.regular].filter(Boolean) : [];
  const skippedWarranties: SkippedWarranty[] = candidates
    .filter((d) => !d.usable)
    .map((d) => ({
      documentId: d.documentId,
      warrantyKind: d.warrantyKind,
      reason: d.processingStatus === "failed" ? "could_not_be_read" : "still_being_read",
    }));
  const list = source
    ? candidates.filter((d) => d.usable)
    : eligible(db, role).filter((d) => "documentId" in body && d.documentId === body.documentId);
  if (!list.length)
    return {
      code: "no_usable_warranty",
      regularStatus: source?.regularStatus || "not_found",
      message: source?.message || "Choose an available warranty.",
    };
  // The service has already retried once. Only an explicit user action starts another check.
  if (simulate === "timeout") {
    return { code: "timeout", message: "The coverage check timed out. Your details are saved." };
  }
  const purchaseDate = vehicle?.purchaseDate || ("purchaseDate" in body ? body.purchaseDate : undefined);
  const mismatch =
    list[0].assetType === "truck"
      ? /laptop|keyboard|aircraft|boat engine|trailer hitch/i.test(body.reportedDefect)
      : /engine|power window|spark plug/i.test(body.reportedDefect);
  const checkedWarranties: Checked[] = [];
  const priority = { COVERED: 3, POSSIBLY_COVERED: 2, NOT_COVERED: 0, INFORMATION_ONLY: 1 };
  let winner: Checked;
  let primaryCoverageId: string;
  let cause: Report["informationCause"];
  for (const doc of list) {
    const original = db.documents.find((d) => d.documentId === doc.documentId);
    const start = doc.warrantyKind === "extended" ? original?.purchaseDate || purchaseDate : purchaseDate;
    const info =
      simulate ||
      (mismatch ? "mismatch" : body.currentMileage == null ? "mileage" : !start ? "purchaseDate" : null);
    const match = evaluate(original, body.reportedDefect);
    if (info) cause = info;
    const { mileage_limit: mileageLimit, duration_months: months } = match.period;
    let coverageEndsOn: string | null = null;
    if (start && !info && months != null) {
      const date = new Date(start);
      date.setUTCMonth(date.getUTCMonth() + months);
      coverageEndsOn = date.toISOString().slice(0, 10);
    }
    const expired = coverageEndsOn && today() > coverageEndsOn;
    const overLimit = mileageLimit != null && body.currentMileage > mileageLimit;
    const decision = info ? "INFORMATION_ONLY" : expired || overLimit ? "NOT_COVERED" : match.decision;
    const explanation = expired
      ? "The coverage period has ended."
      : overLimit
        ? "The current mileage is above this part's limit."
        : match.explanation;
    const message = info
      ? info === "mismatch"
        ? "This problem doesn't seem to match this vehicle."
        : "Add the purchase date and mileage to check this."
      : explanation;
    const check: Checked = {
      documentId: doc.documentId,
      warrantyKind: doc.warrantyKind,
      reviewed: doc.reviewed,
      decision,
      message,
      clause: info
        ? null
        : {
            heading: match.heading,
            decision,
            quote: match.quote,
            page: 1,
            explanation,
            coverageEndsOn,
            mileageLimit,
          },
    };
    checkedWarranties.push(check);
    if (!winner || priority[decision] > priority[winner.decision]) {
      winner = check;
      primaryCoverageId = info ? undefined : match.section;
    }
    if (decision === "COVERED") break;
  }
  const primaryDecision = winner.decision;
  return {
    id,
    ...body,
    purchaseDate,
    createdAt: new Date().toISOString(),
    ...modelFields(vehicle || list[0]),
    createdBy: people[role].name,
    documentId: winner.documentId,
    primaryDecision,
    checkedWarranties,
    primaryCoverageId,
    skippedWarranties,
    skippedNote: skippedMessage(skippedWarranties),
    expectedRegular: list.some((d) => d.warrantyKind === "regular"),
    decidedBy: winner.warrantyKind,
    informationCause: primaryDecision === "INFORMATION_ONLY" ? cause : undefined,
    reason: winner.message,
  };
}
export function initialStore(): Store {
  const db: Store = {
    vehicles,
    documents,
    reports: [],
    pins: { user: ["lib-1", "lib-13", "lib-2", "lib-3"], reviewer: [], admin: [] },
    tickets: [],
  };
  const seeds: [string, Vehicle, string][] = [
    ["skipped", cascadia, exampleDefect],
    ["window", volvo, exampleDefect],
    ["brakes", volvo, "Brake pads are worn down on both sides."],
    ["warning", volvo, "An engine warning light comes on under load."],
    ["failed-check", pinnacle, "Oil seal is leaking after long journeys."],
    ["own-upload", kenworth, "Drive axle is leaking oil near the hub."],
  ];
  for (const [id, vehicle, reportedDefect] of seeds) {
    const result = checkDefect(
      db,
      "user",
      { vehicleId: vehicle.id, reportedDefect, currentMileage: vehicle.currentMileage },
      id,
    );
    if ("id" in result) db.reports.push({ ...result, createdAt: baseTime });
  }
  db.tickets = [
    ticket(
      db,
      "user",
      "The invoice was rejected. Which page should I upload instead?",
      "declined",
      "help-file",
    ),
    ticket(db, "user", "I can't find the model year for my trailer.", undefined, "help-year"),
    {
      ...ticket(db, "user", "Thank you for explaining my plan.", "plus", "help-plan"),
      status: "resolved",
      question: "When does my extended plan end?",
      sessionId: "session-1",
    },
  ];
  return db;
}
export function mockSummary(d: Warranty) {
  const list = sections(d);
  return {
    coverage_components: list
      .filter((key) => !["inspect", "base", "wear"].includes(key))
      .map((key) => ({
        coverage_id: key,
        coverage_name: terms[key][0],
        coverage_period: periodFor(d, key),
      })),
    general_exclusions: list
      .filter((key) => ["base", "wear"].includes(key))
      .map((key) => ({ description: terms[key][1] })),
  };
}
export function ticket(db: Store, role: Role, note: string, id?: string, seed?: string): Ticket {
  const d = id && db.documents.find((o) => o.documentId === id);
  const allowed =
    d &&
    (role !== "user"
      ? staffCanOpen(d)
      : mine(d, role) ||
        shared(d) ||
        db.reports.some(
          (r) => r.createdBy === people[role].name && r.checkedWarranties.some((w) => w.documentId === id),
        ));
  return {
    ticketId: seed || "ticket-" + Date.now(),
    status: "open",
    note,
    question: null,
    createdAt: seed
      ? "2026-12-1" + (seed === "help-file" ? "9" : "8") + "T11:00:00Z"
      : new Date().toISOString(),
    raisedBy: {
      name: people[role].name,
      email: people[role].name.toLowerCase().replace(" ", ".") + "@example.com",
    },
    sessionId: null,
    document: allowed
      ? {
          documentId: d.documentId,
          filename: d.warrantyKind === "extended" ? null : d.originalFilename,
          make: d.make,
          model: d.model,
          year: d.year ?? null,
          yearTo: d.yearTo,
          years: d.years,
          warrantyKind: d.warrantyKind,
          repository: d.currentRepository ?? null,
        }
      : null,
  };
}
// Keep the response separate from the staff-only record saved by this mock.
export function postTicket(
  db: Store,
  role: Role,
  body: { documentId?: string; note: string },
  save: (t: Ticket) => void,
) {
  const record = ticket(db, role, body.note, body.documentId);
  if (body.documentId && !record.document) return null;
  save(record);
  return { ticketId: record.ticketId, status: record.status };
}
export function supportInbox(
  db: Store,
  role: Role,
  { status = "", page = 1, limit = 10 }: { status?: TicketStatus | ""; page?: number; limit?: number } = {},
) {
  const rows = db.tickets
    .filter((t) => role !== "user" && (!status || t.status === status))
    .map((t) => {
      if (!t.document) return t;
      const doc = db.documents.find((d) => d.documentId === t.document.documentId);
      if (!doc) return { ...t, document: null };
      const hide = doc.warrantyKind === "extended";
      const redact = (text: string | null) =>
        hide && text
          ? text
              .replaceAll(doc.originalFilename, "private plan")
              .replaceAll(doc.vin || doc.originalFilename, "private plan")
          : text;
      return {
        ...t,
        note: redact(t.note),
        question: redact(t.question),
        document: {
          ...t.document,
          ...modelYears(doc.year, doc.yearTo),
          filename: hide ? null : doc.originalFilename,
          warrantyKind: doc.warrantyKind,
          repository: doc.currentRepository,
        },
      };
    })
    .sort(
      (a, b) =>
        Number(a.status === "resolved") - Number(b.status === "resolved") ||
        b.createdAt.localeCompare(a.createdAt),
    );
  return { data: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit };
}
export function patchTicket(db: Store, role: Role, ticketId: string, { status }: { status: TicketStatus }) {
  if (role === "user" || !db.tickets.some((t) => t.ticketId === ticketId)) return null;
  return { ticketId, status };
}
// One local PDF per specimen. Keeping the text layer lets the existing PDF.js viewer
// locate the exact quote. No upload bytes, filenames or owner names are embedded.
export function samplePdf(
  d: Model & {
    warrantyKind: Kind;
    term?: TermRange;
    vin?: string;
    vinDetected?: boolean;
    reviewStatus?: ReviewStatus;
  },
): ArrayBuffer {
  const line = (value: string, y: number, size: number, bold = false, color = "0.10 0.16 0.25") =>
    "BT " +
    color +
    " rg /" +
    (bold ? "B" : "F") +
    " " +
    size +
    " Tf 46 " +
    y +
    " Td (" +
    value
      .replaceAll("–", "-")
      .replace(/[^ -~]/g, " ")
      .replace(/[()\\]/g, "\\$&") +
    ") Tj ET\n";
  const rows = sections(d)
    .map(
      (key, i) =>
        line(i + 1 + ".  " + terms[key][0], 564 - 87 * i, 15, true) + line(terms[key][1], 540 - 87 * i, 12),
    )
    .join("");
  const stream =
    "0.08 0.15 0.24 rg 0 710 612 82 re f\n0.93 0.30 0.13 rg 0 705 612 5 re f\n" +
    line(
      d.warrantyKind === "extended"
        ? docTitle(d).slice(0, 38)
        : d.make.slice(0, 26) + (d.assetType === "truck" ? " Trucks" : " Trailers") + "  -  Limited Warranty",
      743,
      20,
      true,
      "1 1 1",
    ) +
    line(label(d).slice(0, 38), 657, 22, true) +
    line(
      d.warrantyKind === "regular"
        ? "Regular warranty    /    Coverage summary"
        : "Extended warranty    /    Private coverage summary",
      630,
      14,
    ) +
    (d.vinDetected && d.vin && d.reviewStatus !== "certified"
      ? line("Vehicle identification number: " + d.vin, 602, 11)
      : "") +
    rows +
    line("WARRANTY TERMS    /    Coverage summary                                       01", 57, 10, true);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
  ];
  let pdf = "%PDF-1.4\n",
    xref = "xref\n0 7\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  return new TextEncoder().encode(
    pdf + xref + "trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n" + pdf.length + "\n%%EOF",
  ).buffer;
}

export function priorUpload(role: Role, input: UploadRequest, vehicle: VehicleFields) {
  return documentRow(
    "prior-" + Date.now(),
    { ...vehicle, year: input.year ?? vehicle.year, yearTo: input.yearTo },
    input.file.name,
    {
      uploadedBy: people[role].name,
      vehicleId: input.vehicleId || null,
      warrantyKind: input.warrantyKind,
      vin: input.vin || null,
      purchaseDate: input.purchaseDate || null,
    },
  );
}
export function sampleUploadFile() {
  return new File(["Sample"], "New warranty.pdf", { type: "application/pdf" });
}
