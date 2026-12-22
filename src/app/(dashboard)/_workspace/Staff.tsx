"use client";
import { ViewPdf } from "./Pdf";
import { Greeting } from "./Greeting";
import { useState, useEffect } from "react";
import { apiMessage, warrantiesApi, archiveDocument, restoreDocument, certifyDocument } from "@/lib/api";
import { isAxiosError } from "axios";
import MetadataEditor from "@/components/MetadataEditor";
import DocumentFloatingChat from "@/components/DocumentFloatingChat";
import {
  ArrowRight,
  ClipboardCheck,
  FileWarning,
  Library,
  Clock,
  Ellipsis,
  Flag,
  ShieldCheck,
  Eye,
  TriangleAlert,
  Trash2,
  RotateCcw,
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
import { useWorkspace, useTask, useListFilter } from "./store";
import {
  type TicketStatus,
  type Ticket,
  termLabel,
  label,
  formatDate,
  pending,
  vinEnd,
  flagged,
  needsTypeCheck,
  shared,
  staffCanOpen,
  staffDocument,
  duplicate,
  ago,
  matches,
  type Warranty,
  type Asset,
  type ReviewChecklist,
} from "@/lib/warranty";

function TypeFlags({ doc }: { doc: Warranty }) {
  if (!needsTypeCheck(doc)) return null;
  return (
    <>
      {doc.vinDetected && (
        <strong className="wa-type-flag">
          <Flag size={15} /> This Regular upload contains a VIN{doc.vin ? " (" + vinEnd(doc.vin) + ")" : ""}.
        </strong>
      )}
      {doc.looksExtended && (
        <strong className="wa-type-flag">
          <Flag size={15} /> This Regular upload reads like an Extended plan / service contract
        </strong>
      )}
    </>
  );
}

function AlsoPending({ doc }: { doc: Warranty }) {
  const copies = doc.alsoPending?.filter((other) => other.documentId && other.documentId !== doc.documentId);
  if (!copies?.length) return null;
  return (
    <div className="wa-also-pending">
      <strong>Also waiting: {copies.length} other {copies.length === 1 ? "upload" : "uploads"} of this warranty</strong>
      {copies.map((copy) => (
        <To key={copy.documentId} className="wa-link" to={"review/" + copy.documentId}>
          <span>{copy.originalFilename || "View upload"}</span>
          <small>{[copy.uploaderName, copy.years].filter(Boolean).join(" · ")}</small>
        </To>
      ))}
    </div>
  );
}

export function Staff() {
  const { screen, id, db, role } = useWorkspace();
  const [stage, filterStage] = useListFilter<string>("stage", "all"),
    [query, search] = useListFilter<string>("q", "");
  if (screen === "support") return <Inbox />;
  if (screen === "documents") return <StaffDocuments />;
  if (id) {
    const doc = staffDocument(db, id);
    return doc ? <Review key={doc.documentId} doc={doc} /> : <Missing />;
  }
  const rows = pending(db),
    admin = role === "admin",
    count = rows.filter((d) => d.reviewStatus === "in_review").length,
    flags = rows.filter(flagged).length,
    reading = rows.filter((d) => d.reviewStatus === "in_review" && !d.usable).length;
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
        ["In library", db.library.length],
      ]
    : [
        ["Needs your review", count],
        ["Flagged", flags],
        ["Waiting for admin", rows.length - count],
      ];
  const home = screen === "dashboard";
  const visible = rows.filter((d) =>
    home
      ? admin || d.reviewStatus === "in_review"
      : (stage === "all" || (stage === "flagged" ? flagged(d) : d.reviewStatus === stage)) &&
        matches(d, query, d.uploadedBy, d.originalFilename),
  );
  const metricIcons = admin ? [ShieldCheck, Flag, FileWarning, Library] : [ClipboardCheck, Flag, Clock];
  return (
    <>
      {home ? (
        <div className="wa-head">
          <Greeting />
          <To className="wa-btn primary" to="review">
            Open review queue <ArrowRight size={16} />
          </To>
        </div>
      ) : (
        <Head
          title="Review queue"
          hint={admin ? "Review and certify Regular warranties." : "Check new uploads before admin certification."}
        />
      )}
      {home && (
        <>
          <section className="wa-metrics">
            {metrics.map(([name, n], i) => {
              const Icon = metricIcons[i];
              return (
                <div key={name}>
                  <div className="wa-line">
                    <Icon size={17} />
                    {name}
                  </div>
                  <strong>{n}</strong>
                </div>
              );
            })}
          </section>
          <div className="wa-section">
            <h2>{admin ? "Review and certify" : "Needs your review"}</h2>
            <span className="wa-tally">
              {visible.length} {visible.length === 1 ? "warranty" : "warranties"}
            </span>
          </div>
        </>
      )}
      {!home && (
        <>
          <div className="wa-filters wa-review-tools">
            <div className="wa-tabs">
              {[
                ["all", "All", rows.length],
                ["in_review", "Pending review", count],
                ["reviewer_approved", "Waiting for admin", rows.length - count],
                ["flagged", "Flagged", flags],
              ].map(([key, title, n]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={stage === key}
                  onClick={() => filterStage(String(key))}
                >
                  {title} <span>{n}</span>
                </button>
              ))}
            </div>
            <SearchBox value={query} onChange={search} placeholder="Search model, file or uploader" />
          </div>
          {stage === "flagged" && (
            <p className="mb-4 text-sm" role="status">
              VIN found in a Regular upload, or it reads like an Extended plan, or another copy is waiting.
            </p>
          )}
          {reading > 0 && (
            <p className="mb-4">
              {reading} {reading === 1 ? "warranty is" : "warranties are"} still being read.
            </p>
          )}
        </>
      )}
      <div className="wa-list wa-queue">
        <div className="wa-columns">
          <span>Warranty</span>
          <span>Type</span>
          <span>Uploaded</span>
          <span>Uploader</span>
          <span title="Available to the owner for defect checks">In use</span>
          <span>Status</span>
          <span>Action</span>
        </div>
        {visible.map((d) => {
          const approved = d.reviewStatus === "reviewer_approved";
          return (
            <div className={"wa-columns" + (flagged(d) ? " wa-flagged" : "")} key={d.documentId}>
              <div className="wa-stack tight">
                <To className="wa-name" to={"review/" + d.documentId}>
                  {d.originalFilename}
                </To>
                <small>{label(d)}</small>
                <TypeFlags doc={d} />
                <AlsoPending doc={d} />
                {d.ownerConfirmedKind && <small>Owner said: Regular</small>}
                {duplicate(db, d) && (
                  <small className="wa-flag">
                    <TriangleAlert size={14} />
                    Same model already certified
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
                {d.usable ? (
                  <span
                    className="wa-line"
                    title="Available to the owner for defect checks"
                    aria-label="Available to the owner for defect checks"
                  >
                    <Eye size={17} />
                    <span className="wa-mobile">Owner using</span>
                  </span>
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
      {!visible.length && (
        <p className="wa-panel wa-empty">
          {query || stage !== "all" ? "No warranties match these filters." : "The queue is empty."}
        </p>
      )}
    </>
  );
}
function useDecision(doc: Warranty) {
  const { refresh } = useWorkspace();
  return async (state: "certified" | "rejected" | "archived" | "restore", reason?: string) => {
    const key = doc.documentId;
    if (state === "restore") await restoreDocument(key);
    else if (state === "archived") await archiveDocument(key);
    else if (state === "rejected") await warrantiesApi.reject(key, reason);
    else if (state === "certified") await certifyDocument(key);
    await refresh();
  };
}
function Reject({ doc, close }: { doc: Warranty; close: () => void }) {
  const { busy, run } = useTask(),
    decide = useDecision(doc),
    [reason, set] = useState(""),
    [note, type] = useState("");
  return (
    <Modal title="Reject warranty?" close={close}>
      <p>
        The uploader will see 'Rejected by our team', can't upload this file again, and it stops being used for
        their defects.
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
            run(async () => {
              await decide("rejected", [reason, note.trim()].filter(Boolean).join(" — "));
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
  const { db, role } = useWorkspace();
  const next = pending(db).find(
    (d) => d.documentId !== doc.documentId && d.usable && (role === "admin" || d.reviewStatus === "in_review"),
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
const checklistItems = [
  ["makeModelYear", "Correct make, model and year"],
  ["warrantyKind", "Correct warranty type"],
  ["readable", "Readable and complete"],
  ["notDuplicate", "Not a duplicate"],
] as const;
const blankChecklist: ReviewChecklist = { makeModelYear: false, warrantyKind: false, readable: false, notDuplicate: false };

function Review({ doc }: { doc: Warranty }) {
  const [checklist, setChecklist] = useState(blankChecklist);
  const complete = checklistItems.every(([key]) => checklist[key]);
  const next = useNextInQueue(doc);
  const { role, db, notify, person, go, refresh } = useWorkspace(),
    admin = role === "admin",
    decide = useDecision(doc);
  const approved = doc.reviewStatus === "reviewer_approved",
    certified = doc.reviewStatus === "certified";
  const [checked, tick] = useState(false),
    [modal, show] = useState(""),
    [conflict, conflicted] = useState(false);
  const { busy, run } = useTask();
  const reviewable = doc.usable && (doc.reviewStatus === "in_review" || (approved && admin)),
    flag = needsTypeCheck(doc);
  const existing = duplicate(db, doc);
  const consequence = "Certifying makes " + label(doc) + " visible to every driver in the Warranty Library.";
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
              {doc.warrantyType && <small>{doc.warrantyType}</small>}
              {(doc.reviewStatus === "in_review" || (admin && approved)) && (
                <button type="button" className="wa-link" disabled={busy} onClick={() => { notify(""); show("edit"); }}>
                  Edit details
                </button>
              )}
            </div>
            <small>
              Uploaded by {doc.uploadedBy} · {formatDate(doc.uploadedAt)}
            </small>
          </div>
          {flag && (
            <section className="wa-alert wa-stack tight">
              <TypeFlags doc={doc} />
              {reviewable && <div>Certification makes this warranty visible to all drivers. Check whether it’s a private Extended plan before proceeding.</div>}
              {doc.ownerConfirmedKind && <strong>Owner said: Regular</strong>}
            </section>
          )}
          {doc.warrantyKind === "regular" && doc.reviewStatus === "in_review" && (
            <div className="wa-actions">
              <button
                className="wa-btn"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const response = await warrantiesApi.kind(doc.documentId, { warrantyKind: "extended" });
                    go(next, "message" in response ? response.message : "Warranty marked private.");
                  })
                }
              >
                {busy && <Busy />}Mark as Extended (private)
              </button>
            </div>
          )}
          <AlsoPending doc={doc} />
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
          {reviewable ? (
            <>
              {!approved && (
                <div className="wa-stack tight">
                  <h3>Review checklist</h3>
                  {checklistItems.map(([key, text]) => (
                    <label className="wa-tick" key={key}>
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={checklist[key]}
                        onChange={(e) => setChecklist({ ...checklist, [key]: e.target.checked })}
                      />
                      {text}
                    </label>
                  ))}
                  {!complete && <small id="approve-hint">Tick every check to approve</small>}
                </div>
              )}
              {flag && (
                <label className="wa-tick">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={checked}
                    onChange={(e) => tick(e.target.checked)}
                  />
                  I verified that the maker's warranty applies to every {doc.assetType || "vehicle"} of this model.
                </label>
              )}
              {existing && !conflict && (
                <div className="wa-warning">
                  <TriangleAlert size={17} />
                  Same model already certified
                </div>
              )}
              {approved && (
                <div className="wa-note-box">
                  <Info size={18} />
                  {consequence}
                </div>
              )}
              {conflict && existing && (
                <div role="alert" className="wa-question">
                  {label(doc)} is already in the library.{" "}
                  <To to={"library/" + existing.documentId} className="wa-link">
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
                  aria-describedby={!approved && !complete ? "approve-hint" : undefined}
                  disabled={busy || (!approved && !complete) || (flag && !checked) || conflict}
                  onClick={() =>
                    approved
                      ? show("certify")
                      : run(async () => {
                          if (!complete) return;
                          try {
                            await warrantiesApi.approve(doc.documentId, checklist);
                            setChecklist(blankChecklist);
                            tick(false);
                            await refresh();
                          } catch (e) {
                            if (isAxiosError(e) && e.response?.data?.code === "checklist_incomplete") {
                              setChecklist(blankChecklist);
                              notify("Tick every check to approve");
                            } else throw e;
                          }
                        })
                  }
                >
                  {busy && <Busy />}
                  {action}
                </button>
              </div>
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
      {modal === "edit" && (
        <MetadataEditor
          doc={doc}
          close={close}
          onSaved={async () => {
            setChecklist(blankChecklist);
            tick(false);
            conflicted(false);
            await refresh();
            close();
            notify("Warranty details saved.");
          }}
        />
      )}
      {modal === "reject" && <Reject doc={doc} close={close} />}
      {modal === "certify" && (
        <Modal title={"Certify " + label(doc) + "?"} close={close}>
          <p>{consequence}</p>
          <div className="wa-footer">
            <button className="wa-btn" onClick={close} disabled={busy}>
              Cancel
            </button>
            <button
              disabled={busy}
              className="wa-btn primary"
              onClick={() =>
                run(async () => {
                  try {
                    await decide("certified");
                  } catch (e) {
                    if (isAxiosError(e) && e.response?.status === 409) {
                      conflicted(true);
                      notify(apiMessage(e));
                    } else throw e;
                  } finally {
                    close();
                  }
                })
              }
            >
              {busy && <Busy />}Certify
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function DocumentAction({ doc, menu = false }: { doc: Warranty; menu?: boolean }) {
  const { role } = useWorkspace(),
    archived = doc.reviewStatus === "archived",
    { busy, run } = useTask(),
    decide = useDecision(doc);
  const [open, toggle] = useState(false),
    [confirm, show] = useState(false);
  if (archived && role !== "admin") return null;
  const Icon = archived ? RotateCcw : Trash2,
    text = archived ? "Restore" : "Delete";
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
          <strong>{doc.originalFilename}</strong>
          <p>
            {archived
              ? "This warranty will return to its previous status."
              : "It leaves the library and search. Drivers' past answers are kept. An admin can restore it."}
          </p>
          {archived && doc.archivedFrom === "certified" && (
            <p>Drivers can pin this warranty again after it returns to the library.</p>
          )}
          <div className="wa-footer">
            <button className="wa-btn" disabled={busy} onClick={() => show(false)}>
              Cancel
            </button>
            <button
              disabled={busy}
              className={"wa-btn " + (archived ? "primary" : "danger")}
              onClick={() =>
                run(async () => {
                  await decide(archived ? "restore" : "archived");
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
      <div className="wa-document-tools">
        <Back to={lib ? "library" : "documents"}>{lib ? "Warranty Library" : "Documents"}</Back>
        {doc.usable && doc.reviewStatus !== "archived" && (
          <DocumentFloatingChat key={doc.documentId} docId={doc.documentId} filename={doc.originalFilename} />
        )}
      </div>
      <Head title={doc.originalFilename} hint={label(doc)}>
        <DocumentAction doc={doc} />
      </Head>
      <div className="wa-panel wa-stack">
        <div className="wa-actions">
          <Status doc={doc} />
          {doc.rejectionReason !== "Not a warranty" && <KindBadge kind={doc.warrantyKind} />}
          <AssetLabel asset={doc.assetType} />
        </div>
        {needsTypeCheck(doc) && <div className="wa-alert wa-stack tight"><TypeFlags doc={doc} /></div>}
        <AlsoPending doc={doc} />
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
              <dd>Used in {doc.usedInDefects} {doc.usedInDefects === 1 ? "defect" : "defects"}</dd>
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
                ["Ready to use", null, doc.processingStatus === "processing_complete" ? "complete" : null],
                ["Checklist confirmed", null, doc.history.reviewChecklist ? doc.history.reviewChecklist.at || "complete" : null],
                ["Approved", doc.history.reviewedBy, doc.history.reviewedAt],
                ["Certified", doc.history.certifiedBy, doc.history.certifiedAt],
                ["Rejected", doc.history.rejectedBy, doc.history.rejectedAt],
                ["Deleted", doc.history.archivedBy, doc.history.archivedAt, doc.history.archiveReason],
                ["Restored", doc.history.restoredBy, doc.history.restoredAt],
              ].map(([event, by, at, reason]) =>
                at || by || reason ? (
                  <li key={event}>
                    <strong>{event}</strong>
                    <small>
                      {[by, at && at !== "complete" ? formatDate(at) : null].filter(Boolean).join(" · ")}
                    </small>
                    {reason && <p>{reason}</p>}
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
          {["in_review", "reviewer_approved"].includes(doc.reviewStatus) && (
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
  const { db, id } = useWorkspace(),
    [q, search] = useListFilter<string>("q", ""),
    [type, choose] = useListFilter<string>("type", ""),
    [state, filter] = useListFilter<string>("status", ""),
    [asset, pick] = useListFilter<Asset | "">("asset", ""),
    [page, move] = useListFilter<number>("page", 1);
  const [order, sort] = useListFilter<string>("order", "uploadedAt"),
    [desc, reverse] = useListFilter<boolean>("desc", true);
  const limit = 10,
    title = lib ? "Warranty Library" : "Documents",
    section = lib ? "library/" : "documents/";
  if (id) {
    const d = db.documents.find(
      (d) =>
        staffCanOpen(d) &&
        d.documentId === id &&
        (!lib ||
          shared(d) ||
          (d.reviewStatus === "archived" && d.archivedFrom === "certified" && d.warrantyKind === "regular")),
    );
    return d ? <DocDetail doc={d} lib={lib} /> : <Missing />;
  }
  const rows = db.documents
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
          ? matches(d, q, d.originalFilename, d.uploadedBy)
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
        <select
          aria-label="Type"
          value={type}
          onChange={(e) => {
            choose(e.target.value);
            move(1);
          }}
        >
          <option value="">Type: All</option>
          <option value="regular">Type: Regular</option>
        </select>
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
          <option value="archived">Deleted</option>
        </select>
      </div>
      <div className="wa-row mb-4">
        <strong>
          {rows.length} {rows.length === 1 ? "result" : "results"}
        </strong>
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
          <span>Type</span>
          {heading("uploadedAt", "Uploaded")}
          {heading("uploadedBy", "Uploader")}
          {lib ? heading("certifiedAt", "Certified on") : <span>Status</span>}
          <span>Actions</span>
        </div>
        {rows.slice((current - 1) * limit, current * limit).map((d) =>
          !staffCanOpen(d) ? (
            <div className="wa-columns" key={d.documentId}>
              <div>
                <strong>Extended · could not be read</strong>
              </div>
              <span>—</span>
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
              <div className="wa-stack tight">
                {d.rejectionReason?.startsWith("Not a warranty") ? "—" : <KindBadge kind={d.warrantyKind} />}
                <AssetLabel asset={d.assetType} />
              </div>
              <span>
                <span className="wa-mobile">Uploaded </span>
                {formatDate(d.uploadedAt)}
              </span>
              <span>{d.uploadedBy}</span>
              {lib && d.reviewStatus !== "archived" ? (
                <span>
                  <span className="wa-mobile">Certified on </span>
                  {d.history?.certifiedAt ? formatDate(d.history.certifiedAt) : "—"}
                </span>
              ) : (
                <Status doc={d} />
              )}
              <div className="wa-actions">
                {lib && shared(d) && <ViewPdf doc={d} />}
                <To className="wa-btn" to={section + d.documentId}>
                  Open
                </To>
                <DocumentAction doc={d} menu />
              </div>
            </div>
          ),
        )}
      </section>
      {!rows.length && <div className="wa-panel">No results found.</div>}
      <Pages limit={limit} page={current} total={rows.length} set={move} />
    </>
  );
}
function Inbox() {
  const { db, refreshTicketCount, id } = useWorkspace(),
    [status, set] = useState<TicketStatus | "">(""),
    [page, move] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, show] = useState(() => ({ ...db.ticketPage, status: "", page: 1, version: 0 }));
  const [error, fail] = useState("");
  const loading = status !== result.status || page !== result.page || version !== result.version;
  useEffect(() => {
    fail("");
    if (id || !loading) return;
    let active = true;
    warrantiesApi
      .tickets(status, page, 6)
      .then((batch) => {
        if (active) show({ ...batch, status, page, version });
      })
      .catch((e) => {
        if (active) fail(apiMessage(e));
      });
    return () => {
      active = false;
    };
  }, [id, status, page, version, loading]);
  if (id) return <Missing page />;
  const { data, total, limit } = result;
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
      <div className="wa-stack tight" aria-busy={loading && !error}>
        {data.map((t) => (
          <TicketRow
            key={t.ticketId}
            t={t}
            onUpdate={() => {
              setVersion((v) => v + 1);
              void refreshTicketCount();
              if (status && page > 1 && data.length === 1) move(page - 1);
            }}
          />
        ))}
        {error ? (
          <div role="alert">
            {error}{" "}
            <button className="wa-btn" onClick={() => setVersion((v) => v + 1)}>
              Retry
            </button>
          </div>
        ) : (
          !total && <div className="wa-panel wa-empty">No {result.status} tickets</div>
        )}
      </div>
      <Pages total={total} limit={limit} page={result.page} set={move} />
    </section>
  );
}
function TicketNote({ text }: { text: string }) {
  const [expanded, toggle] = useState(false);
  const long = text.length > 240 || text.split("\n", 6).length > 5;
  return (
    <div>
      <p className="whitespace-pre-wrap wa-ticket-body">
        {long && !expanded ? text.slice(0, 240).split("\n", 5).join("\n").trimEnd() + "…" : text}
      </p>
      {long && (
        <button className="wa-link" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          {expanded ? "Show less" : "Show full message"}
        </button>
      )}
    </div>
  );
}
function TicketRow({ t, onUpdate }: { t: Ticket; onUpdate: () => void }) {
  const { busy, run } = useTask(),
    open = t.status === "open";
  return (
    <article className="wa-panel wa-stack tight wa-ticket">
      <div className="wa-row">
        <div className="wa-line">
          <span className="wa-avatar" aria-hidden>
            {(t.raisedBy.name || "Driver")
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <div>
            <strong>{t.raisedBy.name || "Driver"}</strong>
            <small>{[t.raisedBy.email, formatDate(t.createdAt)].filter(Boolean).join(" · ")}</small>
          </div>
        </div>
        <StatusChip state={open ? "in_review" : "certified"}>{open ? "Open" : "Resolved"}</StatusChip>
      </div>
      {t.question && <h3>{t.question}</h3>}
      {t.note && <TicketNote text={t.note} />}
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
                {[t.document.make, t.document.model, t.document.years || t.document.year].filter(Boolean).join(" ")}
                {t.document.warrantyKind === "regular"
                  ? " · Regular"
                  : t.document.warrantyKind === "extended"
                    ? " · Extended (private)"
                    : ""}
              </small>
            </>
          )}
        </div>
        <button
          className="wa-btn"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await warrantiesApi.updateTicket(t.ticketId, open ? "resolved" : "open");
              onUpdate();
            })
          }
        >
          {busy && <Busy />}
          {open ? "Mark resolved" : "Reopen"}
        </button>
      </div>
    </article>
  );
}
