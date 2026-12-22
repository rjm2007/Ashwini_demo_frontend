import { warrantiesApi as api } from "@/lib/api";
import {
  flagged,
  libraryDocument,
  normalizeDocument,
  reportFromApi,
  staffCanOpen,
  type Store,
  type Warranty,
  type Role,
  type Vehicle,
} from "@/lib/warranty";

type Workspace = Store & {
  libraryPage?: Awaited<ReturnType<typeof api.libraryPage>>;
  ticketPage?: Awaited<ReturnType<typeof api.tickets>>;
};

export function emptyStore(): Workspace {
  return {
    vehicles: [],
    documents: [],
    reports: [],
    queue: [],
    library: [],
    pinned: [],
    pinIds: [],
    warranties: {},
    eligible: [],
  };
}
async function coverages(vehicles: Vehicle[], store: Store) {
  // Limit concurrent reads on accounts with large fleets.
  const queue = vehicles.slice();
  await Promise.all(
    Array.from({ length: Math.min(queue.length, 5) }, async () => {
      while (queue.length) {
        const v = queue.shift();
        store.warranties[v.id] = await api.coverage(v.id);
      }
    }),
  );
}

export async function loadWorkspace(role: Role, screen: string, id?: string, edit?: string): Promise<Workspace> {
  const db = emptyStore(),
    staff = role !== "user",
    newReport = screen === "defects" && id === "new";
  const needsVehicles =
    !staff &&
    (["home", "vehicles", "library", "upload", "warranties"].includes(screen) || (screen === "defects" && !!id));
  const needsLibrary =
    (screen === "library" && (staff || !!id)) ||
    ["review", "dashboard", "vehicles", "upload"].includes(screen) ||
    (staff && screen === "documents");
  const staffList =
    staff && (["dashboard", "review"].includes(screen) || (!id && ["documents", "library"].includes(screen)));
  const getOne =
    id && (screen === "review" || screen === "warranties" || (staff && ["documents", "library"].includes(screen)));
  const [vehicles, library, pinned, active, archived, detail, queue, reports, groups, libraryPage, ticketPage] =
    await Promise.all([
      needsVehicles ? api.vehicles() : [],
      needsLibrary ? api.library() : [],
      ["home", "library", "documents", "upload"].includes(screen) ? api.pins() : [],
      staffList || (screen === "warranties" && !id) ? api.documents() : [],
      staffList && !id && ["documents", "library"].includes(screen) ? api.documents("archived") : [],
      getOne ? api.document(id) : null,
      staff ? api.queue() : [],
      screen === "home" || (screen === "defects" && !id)
        ? api.reports()
        : screen === "defects" && id && (!newReport || edit)
          ? api.report(newReport ? edit : id).then((r) => [r])
          : [],
      newReport ? api.eligible() : [],
      !staff && screen === "library" && !id ? api.libraryPage("", "", 1) : undefined,
      staff && screen === "support" && !id ? api.tickets("", 1, 6) : undefined,
    ]);
  db.libraryPage = libraryPage;
  db.ticketPage = ticketPage;
  db.vehicles = vehicles;
  db.library = library.map((row) => ({
    ...row,
    make: row.make || "",
    model: row.model || "",
  }));
  db.pinned = pinned;
  db.pinIds = pinned.map((d) => d.documentId);
  const sharedById = new Map(db.library.map((l) => [l.documentId, l]));
  const byId = new Map<string, Warranty>();
  if (!staff && screen === "library") for (const row of db.library) byId.set(row.documentId, libraryDocument(row));
  for (const src of [...active, ...archived, ...(detail ? [detail] : [])]) {
    // Public library summaries returned by ID do not belong in My Warranties.
    if (!staff && !src.yours) continue;
    if (staff && !staffCanOpen(src) && !(screen === "documents" && !id && src.processingStatus === "failed"))
      continue;
    const row = sharedById.get(src.documentId);
    const doc = normalizeDocument(src);
    if (row) {
      doc.term = row.term;
      doc.coverageCount = row.coverageCount;
      doc.years ||= row.years;
      doc.uploadedBy = doc.uploaderName?.trim() || row.uploaderName?.trim() || row.uploadedBy || doc.uploadedBy;
    }
    byId.set(src.documentId, doc);
  }
  db.documents = Array.from(byId.values());
  // Some past defects have no asset type. A saved vehicle or exact document
  // can supply it for the follow-up form without relying on missing mileage.
  const past = reports[0];
  if (past && id && !newReport && !past.assetType && past.primaryDecision === "INFORMATION_ONLY") {
    const vehicle = vehicles.find((v) => v.id === past.vehicleId);
    if (vehicle) past.assetType = vehicle.assetType;
    else {
      const options = await api.eligible().catch(() => []);
      const match = options.flatMap((group) => group.vehicles).find((w) => w.documentId === past.documentId);
      if (match) past.assetType = match.assetType;
    }
  }
  db.reports = reports
    .map(reportFromApi)
    .filter(
      (r) =>
        !staff ||
        (r.decidedBy !== "extended" &&
          ![...r.checkedWarranties, ...r.skippedWarranties].some((w) => w.warrantyKind === "extended")),
    );
  db.queue = queue
    .filter((r) => r.warrantyKind === "regular" && r.processingStatus !== "failed")
    .map((r) => {
      const d = byId.get(r.documentId);
      const item = normalizeDocument({
        ...d,
        ...r,
        uploaderName: r.uploaderName || d?.uploaderName,
        warrantyType: r.warrantyType ?? d?.warrantyType,
        reviewStatus: r.finalStatus,
        usable: r.usableByOwner,
        vinDetected: !!(r.vinFoundButRegular || (r.vinDetected ?? d?.vinDetected)),
        looksExtended: r.looksExtended ?? d?.looksExtended,
        ownerConfirmedKind: null,
      } as Warranty);
      item.ownerConfirmedKind = r.ownerConfirmedKind ? "regular" : null;
      if (d) Object.assign(d, item);
      return item;
    })
    .sort((a, b) => Number(flagged(b)) - Number(flagged(a)));
  const target =
    screen === "home"
      ? vehicles.slice(0, 3)
      : screen === "vehicles" && id
        ? vehicles.filter((v) => v.id === id)
        : screen === "vehicles" || screen === "upload" || newReport
          ? vehicles
          : [];
  await coverages(target, db);
  // The eligible list may omit the start date. Join by document ID, never by model.
  const planDates = new Map<string, string>();
  for (const coverage of Object.values(db.warranties)) {
    for (const doc of coverage.extended) {
      const start = doc.purchaseDate || doc.ownerPurchaseDate;
      if (start) planDates.set(doc.documentId, start.slice(0, 10));
    }
  }
  for (const group of groups)
    for (const choice of group.vehicles) {
      if (staff && choice.warrantyKind !== "regular") continue;
      db.eligible.push({
        ...choice,
        make: group.make || "",
        model: group.model || "",
        year: group.year,
        yearTo: choice.yearTo ?? group.yearTo,
        years: choice.years || group.years,
        purchaseDate: choice.purchaseDate?.slice(0, 10) || planDates.get(choice.documentId),
      });
    }
  if (!staff && db.eligible.some((d) => d.warrantyKind === "extended" && d.yours && !d.purchaseDate)) {
    // Unlinked plans do not appear under any vehicle. A failed prefill must not block the form.
    const own = await api.documents().catch(() => [] as Warranty[]);
    for (const doc of db.eligible) {
      if (doc.warrantyKind === "extended" && doc.yours && !doc.purchaseDate)
        doc.purchaseDate = own.find((d) => d.documentId === doc.documentId)?.purchaseDate?.slice(0, 10);
    }
  }
  return db;
}
