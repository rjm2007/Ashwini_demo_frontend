"use client";
import { ViewPdf } from "./Pdf";
import { useState } from "react";
import {
  ArrowRight,
  Ellipsis,
  Flag,
  ShieldCheck,
  Eye,
  TriangleAlert,
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  Info,
} from "lucide-react";
import {
  AssetLabel,
  To,
  Head,
  Back,
  Missing,
  Modal,
  Busy,
  KindBadge,
  Status,
  StatusChip,
  SearchBox,
  PinButton,
  Pages,
  AssetTabs,
} from "./ui";
import { Sheet } from "./Pdf";
import { ModelYears, type YearDraft } from "./Fields";
import { usePreview, useTask } from "./store";
import {
  listDocuments,
  supportInbox,
  patchTicket,
  type TicketStatus,
  type Ticket,
  termLabel,
  label,
  formatDate,
  people,
  pending,
  vinEnd,
  flagged,
  review,
  shared,
  staffCanOpen,
  staffDocument,
  markPrivate,
  duplicate,
  reviewConflict,
  updateModelYears,
  rangeError,
  ago,
  matches,
  pinError,
  pinLimit,
  type Warranty,
  type Asset,
  type ReviewStatus,
} from "@/mocks/regularExtended";

function Analytics() {
  const { db } = usePreview();
  const docs = db.documents.filter((d) => staffCanOpen(d) && d.reviewStatus !== "archived" && !d.duplicateOf);
  const counts = [
    ["In library", docs.filter(shared).length],
    ["In review", pending(db).length],
    ["Rejected", docs.filter((d) => d.reviewStatus === "rejected").length],
    ["Could not be read", docs.filter((d) => d.processingStatus === "failed").length],
  ] as const;
  return (
    <>
      <Head title="Analytics" hint="Regular warranties across the review queue and library." />
      <section className="wa-metrics">
        {counts.map(([name, n]) => (
          <div key={name}>
            {name}
            <h2>{n}</h2>
          </div>
        ))}
      </section>
      <div className="wa-section">
        <h2>Library by asset type</h2>
        <To className="wa-link" to="library">
          Warranty Library <ArrowRight size={16} />
        </To>
      </div>
      <section className="wa-panel wa-stack">
        {(["truck", "trailer"] as const).map((asset) => {
          const count = docs.filter((d) => shared(d) && d.assetType === asset).length;
          return (
            <div key={asset}>
              <div className="wa-row">
                <AssetLabel asset={asset} />
                <strong>
                  {count} of {counts[0][1]}
                </strong>
              </div>
              <progress
                className="w-full"
                aria-label={asset + " warranties in library"}
                max={counts[0][1] || 1}
                value={count}
              />
            </div>
          );
        })}
      </section>
    </>
  );
}
export function Staff() {
  const { screen, id, db, role, person } = usePreview();
  if (screen === "analytics") return <Analytics />;
  if (screen === "api-keys")
    return (
      <section className="wa-narrow">
        <Head title="API keys" hint="Preview only. No credentials are stored or tested." />
        <div className="wa-panel wa-stack">
          <div className="wa-row">
            <h2>OpenAI</h2>
            <StatusChip state="certified">Sample key</StatusChip>
          </div>
          <p>Document extraction, embeddings and answers</p>
          <code>•••• •••• •••• demo</code>
        </div>
      </section>
    );
  if (screen === "support") return <Inbox />;
  if (screen === "documents") return <StaffDocuments />;
  if (id) {
    const doc = staffDocument(db, id);
    return doc ? <Review doc={doc} /> : <Missing />;
  }
  const rows = pending(db),
    admin = role === "admin",
    count = rows.filter((d) => d.reviewStatus === "in_review").length,
    flags = rows.filter(flagged).length,
    reading = rows.filter((d) => !d.usable).length;
  const metrics = admin
    ? [
        ["To certify", rows.length - count],
        ["Flagged", flags],
        [
          "Could not be read",
          db.documents.filter(
            (d) => staffCanOpen(d) && d.processingStatus === "failed" && d.reviewStatus !== "archived",
          ).length,
        ],
        ["In library", db.documents.filter(shared).length],
      ]
    : [
        ["Needs your review", count],
        ["Flagged", flags],
        ["Waiting for admin", rows.length - count],
      ];
  const home = screen === "dashboard";
  return (
    <>
      <Head
        title={home ? "Good morning, " + person.name.split(" ")[0] : "Review queue"}
        hint={
          home
            ? count + " to review · " + flags + " flagged"
            : admin
              ? "Review and certify warranties"
              : "Check new uploads before admin certification."
        }
      />
      {home && (
        <>
          <section className="wa-metrics">
            {metrics.map(([name, n], i) => (
              <div key={name} className={i === 1 ? "wa-delete" : ""}>
                <div className="wa-line">
                  {i === 1 && <Flag size={16} />}
                  {name}
                </div>
                <h2>{n}</h2>
              </div>
            ))}
          </section>
          <div className="wa-section">
            <h2>{admin ? "Review and certify" : "Needs your review"}</h2>
            <To className="wa-link" to="review">
              Review queue <ArrowRight size={16} />
            </To>
          </div>
        </>
      )}
      <p className="mb-4">
        {count - reading} pending review · {reading} reading
        {(!home || admin) && " · " + (rows.length - count) + " waiting for admin"}
      </p>
      <div className="wa-list wa-queue">
        <div className="wa-columns">
          <span>Warranty</span>
          <span>Kind &amp; asset type</span>
          <span>Uploaded</span>
          <span>Uploader</span>
          <span>Owner access</span>
          <span>Status</span>
          <span>Action</span>
        </div>
        {rows
          .filter((d) => !home || admin || d.reviewStatus === "in_review")
          .map((d) => {
            const approved = d.reviewStatus === "reviewer_approved";
            return (
              <div className={"wa-columns" + (flagged(d) ? " wa-flagged" : "")} key={d.documentId}>
                <div className="wa-stack tight">
                  <To className="wa-name" to={"review/" + d.documentId}>
                    {d.originalFilename}
                  </To>
                  <small>{label(d)}</small>
                  {flagged(d) && <StatusChip state="flag" />}
                  {d.ownerConfirmedKind && <small>Owner said: Regular</small>}
                  {duplicate(db, d) && (
                    <small className="wa-flag">
                      <TriangleAlert size={14} />
                      Overlapping model years
                    </small>
                  )}
                </div>
                <div className="wa-stack tight">
                  <KindBadge kind={d.warrantyKind} />
                  <AssetLabel asset={d.assetType} />
                </div>
                <span>
                  <span className="wa-mobile">Uploaded </span>
                  {ago(d.uploadedAt)}
                </span>
                <span>{d.uploadedBy}</span>
                <span>
                  {d.usableByOwner ? (
                    <small className="wa-line">
                      <Eye size={17} />
                      Owner already using it
                    </small>
                  ) : (
                    "—"
                  )}
                </span>
                <Status doc={d} />
                <To className="wa-btn" to={"review/" + d.documentId}>
                  {!d.usable ? "View" : approved ? (admin ? "Certify" : "View") : "Review"}
                </To>
              </div>
            );
          })}
      </div>
      {!rows.length && <p className="wa-panel">The queue is empty.</p>}
    </>
  );
}
function useDecision(doc: Warranty) {
  const { role, setDb } = usePreview();
  return (state: ReviewStatus, reason?: string) =>
    setDb((prev) => ({
      ...prev,
      documents: prev.documents.map((o) =>
        o.documentId === doc.documentId ? review(o, state, role, reason) : o,
      ),
      ...(state === "archived"
        ? {
            pins: {
              user: prev.pins.user.filter((i) => i !== doc.documentId),
              reviewer: prev.pins.reviewer.filter((i) => i !== doc.documentId),
              admin: prev.pins.admin.filter((i) => i !== doc.documentId),
            },
          }
        : {}),
    }));
}
function Reject({ doc, close }: { doc: Warranty; close: () => void }) {
  const { busy, run } = useTask(),
    decide = useDecision(doc),
    [reason, set] = useState(""),
    [note, type] = useState("");
  return (
    <Modal title="Reject warranty?" close={close}>
      <p>
        {doc.uploadedBy.split(" ")[0]} will see 'Rejected by our team', can't upload this file again, and it
        stops being used for their defects.
      </p>
      <label>
        Reason *
        <select value={reason} onChange={(e) => set(e.target.value)}>
          <option value="">Choose a reason</option>
          {["Not a warranty", "Unreadable scan", "Wrong vehicle details", "Duplicate", "Other"].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label>
        Note (optional)
        <textarea rows={3} value={note} onChange={(e) => type(e.target.value)} />
      </label>
      <div className="wa-footer">
        <button className="wa-btn" disabled={busy} onClick={close}>
          Cancel
        </button>
        <button
          className="wa-btn danger"
          disabled={!reason || busy}
          onClick={() =>
            run(() => {
              decide("rejected", [reason, note.trim()].filter(Boolean).join(" — "));
              close();
            })
          }
        >
          {busy && <Busy />}Reject warranty
        </button>
      </div>
    </Modal>
  );
}
function useNextInQueue(doc: Warranty) {
  const { db, role } = usePreview();
  const next = pending(db).find(
    (d) =>
      d.documentId !== doc.documentId && d.usable && (role === "admin" || d.reviewStatus === "in_review"),
  );
  return next ? "review/" + next.documentId : "review";
}
function Next({ doc }: { doc: Warranty }) {
  const next = useNextInQueue(doc);
  return (
    <To to={next} className="wa-link">
      {next !== "review" ? "Next in queue →" : "Return to queue"}
    </To>
  );
}
function Review({ doc }: { doc: Warranty }) {
  const next = useNextInQueue(doc);
  const { role, db, setDb, person, go, notify } = usePreview(),
    admin = role === "admin",
    decide = useDecision(doc);
  const approved = doc.reviewStatus === "reviewer_approved",
    certified = doc.reviewStatus === "certified";
  const [checked, tick] = useState(false),
    [modal, show] = useState(""),
    [conflict, conflicted] = useState<ReturnType<typeof reviewConflict>>(null);
  const [years, editYears] = useState<YearDraft>({ year: doc.year, yearTo: doc.yearTo });
  const dirty = years.year !== doc.year || years.yearTo !== doc.yearTo;
  const invalid = rangeError(years.year, years.yearTo) || (!years.year ? "Choose the first model year." : "");
  const { busy, run } = useTask();
  const reviewable = doc.usable && (doc.reviewStatus === "in_review" || (approved && admin)),
    flag = flagged(doc);
  const match = doc.uploadedBy === people.user.name && db.vehicles.find((v) => v.vin && v.vin === doc.vin);
  const existing = duplicate(db, doc);
  const consequence = "Certifying makes it visible to all drivers in the library.";
  function saveYears() {
    if (invalid || !dirty) return;
    const body = { year: years.year, yearTo: years.yearTo ?? null };
    run(() => {
      const updated = updateModelYears(doc, role, body);
      setDb((prev) => ({
        ...prev,
        documents: prev.documents.map((row) => (row.documentId === doc.documentId ? updated : row)),
      }));
      editYears({ year: updated.year, yearTo: updated.yearTo });
      conflicted(null);
      tick(false);
      notify("Model years saved");
    });
  }
  function approve(state: "reviewer_approved" | "certified") {
    run(() => {
      const error = reviewConflict(db, doc);
      if (error) conflicted(error);
      else {
        decide(state);
        tick(false);
      }
      close();
    });
  }
  const action = approved ? "Certify" : flag ? "Approve as Regular" : "Approve review";
  const title = approved
    ? admin
      ? "Certify this warranty"
      : "Waiting for an admin to certify"
    : certified
      ? "Warranty certified"
      : reviewable
        ? "Review warranty"
        : doc.reviewStatus === "rejected"
          ? "Warranty rejected"
          : "Warranty details";
  const close = () => show("");
  return (
    <>
      <Back to="review">Review queue</Back>
      <Head title={title} hint={label(doc)}>
        <ViewPdf doc={doc} />
      </Head>
      <div className="wa-review">
        <div className="wa-panel wa-stack">
          <div className="wa-stack tight">
            <h2>{doc.originalFilename}</h2>
            <div className="wa-actions">
              <KindBadge kind={doc.warrantyKind} />
              <AssetLabel asset={doc.assetType} />
            </div>
            <small>
              Uploaded by {doc.uploadedBy} · {formatDate(doc.uploadedAt)}
            </small>
          </div>
          {approved && doc.history?.reviewedBy && (
            <div className="wa-line">
              <ShieldCheck size={18} />
              {!admin && doc.history.reviewedBy === person.name
                ? "Approved by you"
                : "Review approved by " + doc.history.reviewedBy}
              {doc.history.reviewedAt && " · " + ago(doc.history.reviewedAt)}
            </div>
          )}
          {certified && (
            <>
              <StatusChip state="certified" />
              <p>
                {doc.history?.certifiedBy &&
                  "Certified by " +
                    doc.history.certifiedBy +
                    (doc.history.certifiedAt ? " · " + ago(doc.history.certifiedAt) : "") +
                    ". "}
                Now visible to all drivers in the library.
              </p>
              <To className="wa-link" to={"library/" + doc.documentId}>
                View in library
              </To>
            </>
          )}
          {doc.reviewStatus === "rejected" && <p>{doc.rejectionReason}</p>}
          {(reviewable || approved) && (
            <fieldset className="wa-stack tight" disabled={busy}>
              <ModelYears value={years} change={editYears} error={invalid} />
              {dirty && (
                <div className="wa-actions">
                  <button className="wa-btn primary" disabled={!!invalid} onClick={saveYears}>
                    {busy && <Busy />}Save model years
                  </button>
                  <button
                    className="wa-link"
                    onClick={() => editYears({ year: doc.year, yearTo: doc.yearTo })}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </fieldset>
          )}
          {reviewable ? (
            <>
              {!approved && (
                <div className="wa-stack tight">
                  <h3>Review checklist</h3>
                  {[
                    "Correct make, model and model years",
                    "Correct warranty type",
                    "Readable and complete",
                    "Not a duplicate",
                  ].map((t) => (
                    <label className="wa-tick" key={t}>
                      <input type="checkbox" />
                      {t}
                    </label>
                  ))}
                </div>
              )}
              {flag && (
                <section className="wa-alert wa-stack tight">
                  <strong>
                    <Flag className="inline" size={17} /> VIN found but marked Regular ({vinEnd(doc.vin)})
                  </strong>
                  <div>
                    If it is approved and certified as Regular, every driver will see it. If it is really one
                    truck's Extended plan, that would expose a private contract.
                  </div>
                  {match && <strong>VIN matches the owner's {label(match)}</strong>}
                  {doc.ownerConfirmedKind && <strong>Owner said: Regular</strong>}
                  {!approved && (
                    <button
                      className="wa-btn"
                      disabled={busy}
                      onClick={() =>
                        run(() => {
                          const response = markPrivate(
                            db,
                            role,
                            doc.documentId,
                            { warrantyKind: "extended" },
                            (updated) =>
                              setDb((prev) => ({
                                ...prev,
                                documents: prev.documents.map((row) =>
                                  row.documentId === updated.documentId ? updated : row,
                                ),
                              })),
                          );
                          if (response) go(next, response.message);
                        })
                      }
                    >
                      {busy && <Busy />}Mark as Extended (private)
                    </button>
                  )}
                  <label className="wa-tick">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={checked}
                      onChange={(e) => tick(e.target.checked)}
                    />
                    I checked: this is the maker's warranty for every truck of this model, not a plan for one
                    truck.
                  </label>
                </section>
              )}
              {existing && !conflict && !dirty && (
                <div className="wa-warning">
                  <TriangleAlert size={17} />
                  <div>
                    Model years overlap with{" "}
                    <To className="wa-link" to={"library/" + existing.documentId}>
                      {label(existing)}
                    </To>
                    .
                  </div>
                </div>
              )}
              {conflict && !dirty && (
                <div role="alert" className="wa-question">
                  {conflict.message}{" "}
                  <To to={"library/" + conflict.duplicateOf.documentId} className="wa-link">
                    View it
                  </To>
                </div>
              )}
              <div className="wa-footer wa-sticky">
                <button className="wa-btn wa-delete" disabled={busy} onClick={() => show("reject")}>
                  Reject
                </button>
                <button
                  className="wa-btn primary"
                  disabled={busy || dirty || (flag && !checked) || !!conflict}
                  onClick={() => (approved ? show("certify") : approve("reviewer_approved"))}
                >
                  {busy && <Busy />}
                  {action}
                </button>
              </div>
              {approved && (
                <small className="wa-line">
                  <Info size={16} />
                  {consequence}
                </small>
              )}
            </>
          ) : (
            <>
              {!doc.usable && <Status doc={doc} />}
              <Next doc={doc} />
            </>
          )}
        </div>
        <aside className="wa-scan">
          <Sheet doc={doc} />
        </aside>
      </div>
      {modal === "reject" && <Reject doc={doc} close={close} />}
      {modal === "certify" && (
        <Modal title={"Certify " + label(doc) + "?"} close={close}>
          <p>{consequence}</p>
          <div className="wa-footer">
            <button className="wa-btn" onClick={close} disabled={busy}>
              Cancel
            </button>
            <button disabled={busy} className="wa-btn primary" onClick={() => approve("certified")}>
              {busy && <Busy />}Certify
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function ArchiveAction({ doc, menu = false }: { doc: Warranty; menu?: boolean }) {
  const { role } = usePreview(),
    archived = doc.reviewStatus === "archived",
    { busy, run } = useTask(),
    decide = useDecision(doc);
  const [open, toggle] = useState(false),
    [confirm, show] = useState(false);
  if (archived && role !== "admin") return null;
  const Icon = archived ? ArchiveRestore : Archive,
    text = archived ? "Restore" : "Archive";
  const action = (
    <button
      className="wa-btn"
      onClick={() => {
        toggle(false);
        show(true);
      }}
    >
      <Icon size={16} />
      {text}
    </button>
  );
  return (
    <>
      {menu ? (
        <div
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") toggle(false);
          }}
        >
          <button
            aria-label={"Actions for " + doc.originalFilename}
            aria-expanded={open}
            className="wa-btn mini"
            onClick={() => toggle(!open)}
          >
            <Ellipsis size={17} />
          </button>
          {open && <div className="wa-pop wa-overflow">{action}</div>}
        </div>
      ) : (
        action
      )}
      {confirm && (
        <Modal title={text + " warranty?"} close={() => show(false)}>
          <p>
            {doc.originalFilename}{" "}
            {archived
              ? "will be returned to its previous status."
              : "will be removed from active warranties and defect checks."}
          </p>
          {(archived ? doc.archivedFrom === "certified" : shared(doc)) && (
            <p>
              {archived
                ? "Drivers can pin this warranty again after it returns to the library."
                : "Drivers who pinned it will lose the pin."}
            </p>
          )}
          <div className="wa-footer">
            <button className="wa-btn" disabled={busy} onClick={() => show(false)}>
              Cancel
            </button>
            <button
              disabled={busy}
              className={"wa-btn " + (archived ? "primary" : "danger")}
              onClick={() =>
                run(() => {
                  decide(archived ? doc.archivedFrom || "in_review" : "archived");
                  show(false);
                })
              }
            >
              {busy && <Busy />}
              {text}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function DocDetail({ doc, lib }: { doc: Warranty; lib: boolean }) {
  return (
    <div className="wa-narrow">
      <Back to={lib ? "library" : "documents"}>{lib ? "Warranty Library" : "Documents"}</Back>
      <Head title={doc.originalFilename} hint={label(doc)}>
        <ArchiveAction doc={doc} />
      </Head>
      <div className="wa-panel wa-stack">
        <div className="wa-actions">
          <Status doc={doc} />
          {doc.rejectionReason !== "Not a warranty" && <KindBadge kind={doc.warrantyKind} />}
          <AssetLabel asset={doc.assetType} />
        </div>
        <dl className="wa-facts">
          <dt>Uploader</dt>
          <dd>{doc.uploadedBy}</dd>
          <dt>Uploaded</dt>
          <dd>{formatDate(doc.uploadedAt)}</dd>
          {doc.vin && (
            <>
              <dt>VIN</dt>
              <dd>{doc.vin}</dd>
            </>
          )}
          {lib && termLabel(doc.term) && (
            <>
              <dt>Term</dt>
              <dd>{termLabel(doc.term)}</dd>
            </>
          )}
          {doc.usedInDefects != null && (
            <>
              <dt>Usage</dt>
              <dd>Used in {doc.usedInDefects} defects</dd>
            </>
          )}
          {doc.rejectionReason && (
            <>
              <dt>Reason</dt>
              <dd>{doc.rejectionReason}</dd>
            </>
          )}
        </dl>
        {doc.history?.certifiedBy && (
          <p>
            Certified by {doc.history.certifiedBy}
            {doc.history.certifiedAt && " · " + ago(doc.history.certifiedAt)}
          </p>
        )}
        {doc.history && (
          <div className="wa-stack tight">
            <h3>Document history</h3>
            <ol className="wa-timeline">
              {[
                ["Uploaded", doc.uploadedBy, doc.history.uploadedAt],
                ["Read", null, doc.processingStatus === "processing_complete" ? "complete" : null],
                ["Approved", doc.history.reviewedBy, doc.history.reviewedAt],
                ["Certified", doc.history.certifiedBy, doc.history.certifiedAt],
                ["Rejected", doc.history.rejectedBy, doc.history.rejectedAt],
              ].map(([event, by, at]) =>
                at || by ? (
                  <li key={event}>
                    <strong>{event}</strong>
                    <small>
                      {[by, at && at !== "complete" ? formatDate(at) : null].filter(Boolean).join(" · ")}
                    </small>
                  </li>
                ) : null,
              )}
            </ol>
          </div>
        )}
        <div className="wa-actions">
          <ViewPdf doc={doc} />
          {shared(doc) && (
            <>
              <PinButton id={doc.documentId} />
              <To className="wa-btn primary" to={"defects/new?step=2&documentId=" + doc.documentId}>
                Use for a defect
              </To>
            </>
          )}
          {["in_review", "reviewer_approved"].includes(doc.reviewStatus) && doc.usable && (
            <To className="wa-btn primary" to={"review/" + doc.documentId}>
              Open in queue
            </To>
          )}
        </div>
      </div>
    </div>
  );
}
export function StaffDocuments({ libraryOnly: lib = false }: { libraryOnly?: boolean }) {
  const { db, id, role } = usePreview(),
    [q, search] = useState(""),
    [type, choose] = useState(""),
    [state, filter] = useState(""),
    [asset, pick] = useState<Asset | "">(""),
    [page, move] = useState(1);
  const [order, sort] = useState("uploadedAt"),
    [desc, reverse] = useState(true);
  const limit = 10,
    title = lib ? "Warranty Library" : "Documents",
    section = lib ? "library/" : "documents/";
  if (id) {
    const d = listDocuments(db, role).find(
      (d) =>
        staffCanOpen(d) &&
        d.documentId === id &&
        (!lib ||
          shared(d) ||
          (d.reviewStatus === "archived" && d.archivedFrom === "certified" && d.warrantyKind === "regular")),
    );
    return d ? <DocDetail doc={d} lib={lib} /> : <Missing />;
  }
  const rows = listDocuments(db, role)
    .filter(
      (d) =>
        (!lib ||
          shared(d) ||
          (d.reviewStatus === "archived" &&
            d.archivedFrom === "certified" &&
            d.warrantyKind === "regular" &&
            !d.duplicateOf)) &&
        (state === "archived"
          ? d.reviewStatus === "archived"
          : d.reviewStatus !== "archived" &&
            (!state || state === d.reviewStatus || state === d.processingStatus)) &&
        (!type || d.warrantyKind === type) &&
        (!asset || d.assetType === asset) &&
        (staffCanOpen(d)
          ? matches(d, q) ||
            [d.originalFilename, d.uploadedBy].join(" ").toLowerCase().includes(q.toLowerCase())
          : "extended · could not be read".includes(q.toLowerCase())),
    )
    .sort(
      (a, b) =>
        (desc ? -1 : 1) *
        String(order === "certifiedAt" ? a.history?.certifiedAt || "" : a[order] || "").localeCompare(
          String(order === "certifiedAt" ? b.history?.certifiedAt || "" : b[order] || ""),
        ),
    );
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / limit)));
  function heading(key: string, text: string) {
    return (
      <button
        className="wa-line"
        onClick={() => {
          sort(key);
          reverse(order === key ? !desc : true);
          move(1);
        }}
      >
        {text}
        {order === key ? desc ? " ↓" : " ↑" : <ArrowUpDown size={13} />}
      </button>
    );
  }
  return (
    <>
      <Head title={title} />
      <div className="wa-filters">
        <SearchBox
          value={q}
          onChange={(v) => {
            search(v);
            move(1);
          }}
          placeholder="Search model, file or uploader"
        />
        <AssetTabs
          all
          value={asset}
          onChange={(s) => {
            pick(s);
            move(1);
          }}
        />
        {!lib && (
          <select
            aria-label="Kind"
            value={type}
            onChange={(e) => {
              choose(e.target.value);
              move(1);
            }}
          >
            <option value="">All kinds</option>
            <option value="regular">Regular</option>
            <option value="extended">Extended · failed only</option>
          </select>
        )}
        <select
          aria-label="Status"
          value={state}
          onChange={(e) => {
            filter(e.target.value);
            move(1);
          }}
        >
          <option value="">{lib ? "In library" : "Active"}</option>
          {!lib && (
            <>
              <option value="in_review">Pending review</option>
              <option value="reviewer_approved">Waiting for admin</option>
              <option value="certified">Certified</option>
              <option value="rejected">Rejected</option>
              <option value="failed">Could not be read</option>
            </>
          )}
          <option value="archived">Archived</option>
        </select>
      </div>
      <div className="wa-row mb-4">
        <strong>
          {rows.length} {rows.length === 1 ? "result" : "results"}
        </strong>
        {lib && db.pins[role].length >= pinLimit && <small className="wa-limit">{pinError}</small>}
        <button
          className="wa-link"
          onClick={() => {
            filter("");
            search("");
            choose("");
            pick("");
            move(1);
          }}
        >
          Clear filters
        </button>
      </div>
      <section className={"wa-list wa-records" + (lib ? " collection" : "")}>
        <div className="wa-columns">
          <span>{lib ? "Warranty" : "Document"}</span>
          {!lib && <span>Kind</span>}
          <span>Asset type</span>
          {!lib && heading("uploadedAt", "Uploaded")}
          {heading("uploadedBy", "Uploaded by")}
          {lib ? heading("certifiedAt", "Certified on") : <span>Status</span>}
          <span>Actions</span>
        </div>
        {rows.slice((current - 1) * limit, current * limit).map((d) =>
          !staffCanOpen(d) ? (
            <div className="wa-columns" key={d.documentId}>
              <div>
                <span className="wa-muted">Private file</span>
              </div>
              <KindBadge kind="extended" />
              <AssetLabel asset={d.assetType} />
              <span>{formatDate(d.uploadedAt)}</span>
              <span>{d.uploadedBy}</span>
              <Status doc={d} />
              <span>—</span>
            </div>
          ) : (
            <div className="wa-columns" key={d.documentId}>
              <div>
                <To className="wa-name" to={section + d.documentId}>
                  {lib ? label(d) : d.originalFilename}
                </To>
                <small>{lib ? d.coverageCount + " parts covered" : label(d)}</small>
                {lib && termLabel(d.term) && <small>{termLabel(d.term)}</small>}
              </div>
              {!lib && <KindBadge kind={d.warrantyKind} />}
              <AssetLabel asset={d.assetType} />
              {!lib && (
                <span>
                  <span className="wa-mobile">Uploaded </span>
                  {formatDate(d.uploadedAt)}
                </span>
              )}
              <span>
                <span className="wa-mobile">Uploaded by </span>
                {d.uploadedBy}
              </span>
              {lib && d.reviewStatus !== "archived" ? (
                <span>
                  <span className="wa-mobile">Certified on </span>
                  {d.history?.certifiedAt ? formatDate(d.history.certifiedAt) : "—"}
                </span>
              ) : (
                <Status doc={d} />
              )}
              <div className="wa-actions">
                {lib && shared(d) ? (
                  <>
                    <ViewPdf doc={d} />
                    <PinButton id={d.documentId} />
                    <To className="wa-btn" to={"defects/new?step=2&documentId=" + d.documentId}>
                      Use for a defect
                    </To>
                  </>
                ) : (
                  <To className="wa-btn" to={section + d.documentId}>
                    Open
                  </To>
                )}
                <ArchiveAction doc={d} menu />
              </div>
            </div>
          ),
        )}
      </section>
      {!rows.length && (
        <div className="wa-panel">
          {lib && !state ? (
            <>
              Not on the platform yet.{" "}
              <To className="wa-link" to="upload">
                Upload it
              </To>{" "}
              and you can use it right away.
            </>
          ) : (
            "No results found."
          )}
        </div>
      )}
      <Pages limit={limit} page={current} total={rows.length} set={move} />
    </>
  );
}
function Inbox() {
  const { db, role, id } = usePreview(),
    [status, set] = useState<TicketStatus | "">(""),
    [page, move] = useState(1);
  const { data, total, limit } = supportInbox(db, role, { status, page, limit: 6 });
  if (id) return <Missing page />;
  return (
    <section className="wa-narrow">
      <Head title="Support" hint="View driver questions and track follow-up." />
      <div className="wa-filters">
        <div className="wa-tabs">
          {(["", "open", "resolved"] as const).map((s) => (
            <button
              key={s}
              aria-pressed={status === s}
              onClick={() => {
                move(1);
                set(s);
              }}
            >
              {s === "open" ? "Open" : s ? "Resolved" : "All"}
            </button>
          ))}
        </div>
        <strong>
          {total} {total === 1 ? "ticket" : "tickets"}
        </strong>
      </div>
      <div className="wa-stack tight">
        {data.map((t) => (
          <TicketRow
            key={t.ticketId}
            t={t}
            onUpdate={() => {
              if (status && page > 1 && data.length === 1) move(page - 1);
            }}
          />
        ))}
        {!total && <div className="wa-panel wa-empty">No {status} tickets</div>}
      </div>
      <Pages total={total} limit={limit} page={page} set={move} />
    </section>
  );
}
function TicketRow({ t, onUpdate }: { t: Ticket; onUpdate: () => void }) {
  const { role, setDb } = usePreview(),
    open = t.status === "open";
  function changeStatus() {
    setDb((prev) => {
      const update = patchTicket(prev, role, t.ticketId, { status: open ? "resolved" : "open" });
      return update
        ? {
            ...prev,
            tickets: prev.tickets.map((o) => (o.ticketId === t.ticketId ? { ...o, ...update } : o)),
          }
        : prev;
    });
    onUpdate();
  }
  return (
    <article className="wa-panel wa-stack tight">
      <div className="wa-row">
        <div>
          <strong>{t.raisedBy.name || "Driver"}</strong>
          <small>{[t.raisedBy.email, formatDate(t.createdAt)].filter(Boolean).join(" · ")}</small>
        </div>
        <StatusChip state={open ? "in_review" : "certified"}>{open ? "Open" : "Resolved"}</StatusChip>
      </div>
      {t.question && <h3>{t.question}</h3>}
      {t.note && <p className="whitespace-pre-wrap">{t.note}</p>}
      <div className="wa-footer">
        <div>
          {t.document && (
            <>
              {t.document.warrantyKind === "regular" ? (
                <To className="wa-link" to={"documents/" + t.document.documentId}>
                  {t.document.filename || "Open document"}
                </To>
              ) : null}
              <small>
                {[t.document.make, t.document.model, t.document.years].filter(Boolean).join(" ")}
                {t.document.warrantyKind === "regular"
                  ? " · Regular"
                  : t.document.warrantyKind === "extended"
                    ? " · Extended (private)"
                    : ""}
              </small>
            </>
          )}
        </div>
        <button className="wa-btn" onClick={changeStatus}>
          {open ? "Mark resolved" : "Reopen"}
        </button>
      </div>
    </article>
  );
}
