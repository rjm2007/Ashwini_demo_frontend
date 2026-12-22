"use client";
import { ViewPdf } from "./Pdf";
import { useState, useEffect } from "react";
import { Check, FileText, ChevronRight, SearchX } from "lucide-react";
import { usePreview, useTask } from "./store";
import {
  To,
  Back,
  Head,
  PinButton,
  Status,
  StatusChip,
  Busy,
  Support,
  ReadFailureActions,
  Missing,
  KindBadge,
  Modal,
  AssetTabs,
  AssetLabel,
  SearchBox,
  Pages,
} from "./ui";
import { Vin, DateField, dateError, vinError } from "./Fields";
import { StaffDocuments } from "./Staff";
import {
  shortName,
  termLabel,
  listDocuments,
  pinError,
  pinLimit,
  library,
  shared,
  matchingVehicle,
  sameModel,
  confirmKind,
  label,
  vinEnd,
  formatDate,
  miles,
  mockSummary,
  type Warranty,
  type Asset,
  type Kind,
} from "@/mocks/regularExtended";

export function Summary({ doc, own = false }: { doc: Warranty; own?: boolean }) {
  const result = mockSummary(doc);
  return (
    <div className="wa-list wa-summary">
      <details open={own}>
        <summary>{own ? "What it covers" : "What's covered"}</summary>
        {result.coverage_components.map(({ coverage_id, coverage_name, coverage_period: period }) => (
          <div key={coverage_id} className="wa-row">
            <strong>{coverage_name}</strong>
            <span>
              {[
                period.duration_months != null && period.duration_months + " months",
                period.mileage_unit === "unlimited"
                  ? "Unlimited miles"
                  : period.mileage_limit != null && miles(period.mileage_limit),
              ]
                .filter(Boolean)
                .join(" / ")}
            </span>
          </div>
        ))}
      </details>
      <details>
        <summary>What's not covered</summary>
        {result.general_exclusions.map((item) => (
          <p key={item.description}>{item.description}</p>
        ))}
      </details>
    </div>
  );
}
function Limit() {
  const { db, role } = usePreview(),
    count = db.pins[role].length;
  return (
    <div className={count >= pinLimit ? "wa-limit" : "wa-muted"}>
      Pinned {count} of {pinLimit}
      {count >= pinLimit && <div>{pinError}</div>}
    </div>
  );
}
function Actions({ doc, detail = false }: { doc: Warranty; detail?: boolean }) {
  return (
    <div className={"wa-actions" + (detail ? " wa-detail-actions" : "")}>
      <To
        className={"wa-btn" + (detail ? " primary" : "")}
        to={"defects/new?step=2&documentId=" + doc.documentId}
      >
        Use for a defect
      </To>
      <ViewPdf doc={doc} />
      <PinButton id={doc.documentId} />
    </div>
  );
}
function LibraryDetail({ doc }: { doc: Warranty }) {
  const { db } = usePreview();
  const v = matchingVehicle(db, doc),
    entry = library(db, "user", { limit: db.documents.length }).data.find(
      (o) => o.documentId === doc.documentId,
    );
  return (
    <div className="wa-narrow">
      <Back to="library">Warranty Library</Back>
      <Head title={label(doc)} hint="Regular — maker's warranty" />
      <div className="wa-panel wa-stack">
        <div className="wa-row">
          <AssetLabel asset={doc.assetType} />
          <StatusChip state="certified">From the Warranty Library · reviewed ✓</StatusChip>
        </div>
        <dl className="wa-facts">
          <dt>Coverage</dt>
          <dd>{doc.coverageCount} parts covered</dd>
          {termLabel(entry.term) && (
            <>
              <dt>Term</dt>
              <dd>{termLabel(entry.term)}</dd>
            </>
          )}
          {entry.certifiedAt && (
            <>
              <dt>Certification</dt>
              <dd>Reviewed by our team on {formatDate(entry.certifiedAt)}</dd>
            </>
          )}
          {v && (
            <>
              <dt>My vehicle</dt>
              <dd>
                <To className="wa-link" to={"vehicles/" + v.id}>
                  {label(v)} {v.nickname}
                </To>
              </dd>
            </>
          )}
        </dl>
        <Summary doc={doc} />
        <Actions doc={doc} detail />
        <Support
          id={doc.documentId}
          context={"I have a question about the " + label(doc) + " warranty in the Warranty Library."}
        />
        <Limit />
      </div>
    </div>
  );
}
export function Library() {
  const { db, role, staff, id } = usePreview(),
    [q, set] = useState(""),
    [type, filter] = useState<Asset | "">(""),
    [page, move] = useState(1);
  const [small, mobile] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width:700px)");
    const sync = () => {
      mobile(m.matches);
      move(1);
    };
    sync();
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);
  if (staff) return <StaffDocuments libraryOnly />;
  if (id) {
    const doc = db.documents.find((d) => d.documentId === id && shared(d));
    return doc ? <LibraryDetail doc={doc} /> : <Missing />;
  }
  const { data, total } = library(db, role, {
    q,
    assetType: type,
    page: small ? 1 : page,
    limit: small ? page * 6 : 6,
  });
  const available = library(db, role, { q }).total,
    query = q.trim();
  return (
    <>
      <Head title="Warranty Library" hint="Regular — maker's warranties reviewed by our team.">
        <Limit />
      </Head>
      <div className="wa-filters">
        <SearchBox
          value={q}
          onChange={(s) => {
            set(s);
            move(1);
          }}
        />
        <AssetTabs
          all
          value={type}
          onChange={(v) => {
            filter(v);
            move(1);
          }}
        />
      </div>
      {total ? (
        <>
          <div className="wa-row mb-4">
            <strong>
              {total} {total === 1 ? "warranty" : "warranties"}
              {query && " for '" + query + "'"}
            </strong>
          </div>
          <div className="wa-grid two wa-catalog">
            {data.map((item) => {
              const doc = db.documents.find((o) => o.documentId === item.documentId),
                v = matchingVehicle(db, item);
              return (
                <article className="wa-panel wa-library" key={doc.documentId}>
                  <div className="wa-row">
                    <AssetLabel asset={item.assetType} />
                    <StatusChip state="certified">
                      {item.certifiedAt
                        ? "Reviewed by our team on " + formatDate(item.certifiedAt)
                        : "Reviewed by our team ✓"}
                    </StatusChip>
                  </div>
                  <h2>
                    <To to={"library/" + doc.documentId}>{label(doc)}</To>
                  </h2>
                  <p>
                    {item.coverageCount} parts covered{termLabel(item.term) && " · " + termLabel(item.term)}
                  </p>
                  {v && (
                    <div className="wa-match">
                      <Check size={14} /> Matches your {v.make} {v.model}
                      {v.nickname && " (" + shortName(v.nickname) + ")"}
                    </div>
                  )}
                  <Actions doc={doc} />
                </article>
              );
            })}
          </div>
          {small ? (
            total > page * 6 && (
              <button className="wa-btn w-full mt-4" onClick={() => move(page + 1)}>
                Load more
              </button>
            )
          ) : (
            <Pages total={total} page={page} limit={6} set={move} />
          )}
        </>
      ) : (
        <div className="wa-panel wa-empty">
          <SearchX size={32} />
          {available ? (
            <>
              <h2>
                No {query} {type}s.
              </h2>
              <p>
                {available} {query} {type === "truck" ? "trailer" : "truck"}
                {available === 1 ? " matches" : "s match"}.
              </p>
              <button
                className="wa-link"
                onClick={() => {
                  filter("");
                  move(1);
                }}
              >
                Show all
              </button>
            </>
          ) : (
            <>
              <h2>Not on the platform yet.</h2>
              <p>Upload it and you can use it right away.</p>
              <To className="wa-btn primary" to="upload?step=2&kind=regular">
                Upload the maker's warranty
              </To>
            </>
          )}
        </div>
      )}
    </>
  );
}
function Confirm({ doc, detail = false }: { doc: Warranty; detail?: boolean }) {
  const { db, setDb } = usePreview(),
    { busy, run } = useTask(),
    [open, toggle] = useState(false),
    [kind, choose] = useState<Kind>(doc.warrantyKind);
  const [vin, set] = useState(doc.vin || ""),
    [date, update] = useState(doc.purchaseDate || ""),
    [attempt, trySave] = useState(false);
  const matched = db.vehicles.find((v) => v.vin && v.vin === doc.vin);
  const question = doc.needsKindConfirmation;
  const conflict =
    doc.warrantyKind === "extended" && kind === "regular"
      ? db.documents.find((d) => shared(d) && sameModel(doc, d))
      : null;
  if (doc.reviewStatus !== "in_review" && doc.reviewStatus !== "private")
    return detail && !["rejected", "archived"].includes(doc.reviewStatus) ? (
      <small>Locked after review</small>
    ) : null;
  if (!doc.usable) return null;
  function save(k: Kind) {
    trySave(true);
    if (k === "extended" && (vinError(vin) || dateError(date))) return;
    run(() => {
      setDb((prev) => ({
        ...prev,
        documents: prev.documents.map((o) =>
          o.documentId === doc.documentId
            ? confirmKind(
                o,
                { warrantyKind: k, vin: k === "extended" ? vin : undefined, purchaseDate: date },
                true,
                prev.vehicles.find((v) => v.id === o.vehicleId)?.year,
              )
            : o,
        ),
      }));
      toggle(false);
      trySave(false);
    });
  }
  function edit(k: Kind) {
    choose(k);
    toggle(true);
    trySave(false);
  }
  return (
    <>
      {question ? (
        <div className="wa-question wa-stack tight">
          <strong>We found a VIN in this warranty. Is it an Extended warranty for one truck?</strong>
          <span>
            VIN {vinEnd(doc.vin)}
            {matched && " · Matches your " + label(matched)}
          </span>
          <div className="wa-actions">
            <button className="wa-btn" disabled={busy} onClick={() => edit("extended")}>
              Yes, it's Extended
            </button>
            <button className="wa-btn" disabled={busy} onClick={() => save("regular")}>
              {busy && !open && <Busy />}No, it's Regular
            </button>
          </div>
        </div>
      ) : (
        <div className="wa-actions">
          {doc.ownerConfirmedKind && (
            <strong>Confirmed as {doc.warrantyKind === "regular" ? "Regular" : "Extended"}</strong>
          )}
          <button className="wa-link" onClick={() => edit(doc.warrantyKind)}>
            {!detail && doc.ownerConfirmedKind ? "Change" : "Change type"}
          </button>
        </div>
      )}
      {open && (
        <Modal title={question ? "Confirm Extended" : "Change type"} close={() => toggle(false)}>
          <div className="wa-tabs">
            {(["regular", "extended"] as const).map((k) => (
              <button key={k} aria-pressed={kind === k} onClick={() => choose(k)}>
                {k === "regular" ? "Regular" : "Extended · Private"}
              </button>
            ))}
          </div>
          {kind === "extended" ? (
            <>
              <Vin value={vin} onChange={set} error={attempt ? vinError(vin) : ""} />
              <DateField plan value={date} onChange={update} error={attempt ? dateError(date) : ""} />
            </>
          ) : conflict ? (
            <div role="alert" className="wa-question">
              This warranty is already on the platform.{" "}
              <To className="wa-link" to={"library/" + conflict.documentId}>
                View it
              </To>
            </div>
          ) : (
            <p>
              Regular — maker's warranty for every vehicle of this model. It will be shared after our team
              approves it.
            </p>
          )}
          <div className="wa-footer">
            <button className="wa-btn" disabled={busy} onClick={() => toggle(false)}>
              Cancel
            </button>
            <button className="wa-btn primary" disabled={busy || !!conflict} onClick={() => save(kind)}>
              {busy && <Busy />}Confirm {kind === "extended" ? "Extended" : "Regular"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function FollowUp({ doc, detail = false }: { doc: Warranty; detail?: boolean }) {
  const { db } = usePreview();
  if (doc.duplicateOf && !db.documents.some((d) => d.documentId === doc.duplicateOf && shared(d))) {
    return (
      <p>
        The library copy is no longer available.{" "}
        <To className="wa-link" to="upload">
          Upload a warranty
        </To>
      </p>
    );
  }
  if (doc.duplicateOf)
    return (
      <div>
        This warranty is already on the platform.{" "}
        <To className="wa-link" to={"library/" + doc.duplicateOf}>
          View it
        </To>
      </div>
    );
  return (
    <>
      <Status doc={doc} />
      {doc.reviewStatus === "rejected" ? (
        <div>
          {doc.rejectionReason && <p>{doc.rejectionReason}</p>}
          <Support
            id={doc.documentId}
            context={
              doc.originalFilename +
              " was rejected. " +
              (doc.rejectionReason ? doc.rejectionReason + ". " : "") +
              "Could you check this?"
            }
          />
        </div>
      ) : doc.processingStatus === "failed" && doc.warrantyKind === "regular" ? (
        <ReadFailureActions
          documentId={doc.documentId}
          vehicleId={doc.vehicleId}
          vehicle={label(doc)}
          primary={detail}
        />
      ) : doc.processingStatus === "failed" ? (
        <To
          to={"upload?step=2&kind=" + doc.warrantyKind + (doc.vehicleId ? "&vehicleId=" + doc.vehicleId : "")}
          className="wa-link"
        >
          Upload a clearer copy
        </To>
      ) : (
        <Confirm doc={doc} detail={detail} />
      )}
    </>
  );
}
function PrivateDetail({ doc }: { doc: Warranty }) {
  const { db } = usePreview(),
    v = db.vehicles.find((v) => v.id === doc.vehicleId);
  return (
    <div className="wa-narrow">
      <Back to="warranties">My Warranties</Back>
      <Head title={doc.originalFilename} hint={label(doc)} />
      <div className="wa-panel wa-stack">
        <div className="wa-row">
          <KindBadge kind={doc.warrantyKind} />
          <AssetLabel asset={doc.assetType} />
        </div>
        <FollowUp doc={doc} detail />
        <dl className="wa-facts">
          <dt>Linked vehicle</dt>
          <dd>
            {v ? (
              <To className="wa-link" to={"vehicles/" + v.id}>
                {label(v)} {v.nickname}
              </To>
            ) : (
              "Not linked"
            )}
          </dd>
          <dt>Uploaded</dt>
          <dd>{formatDate(doc.uploadedAt)}</dd>
          {doc.vin && (
            <>
              <dt>VIN</dt>
              <dd>{doc.vin}</dd>
            </>
          )}
          {doc.purchaseDate && (
            <>
              <dt>Plan start</dt>
              <dd>{formatDate(doc.purchaseDate)}</dd>
            </>
          )}
        </dl>
        {doc.usable &&
          (!doc.duplicateOf || db.documents.some((d) => d.documentId === doc.duplicateOf && shared(d))) && (
            <>
              <Summary doc={doc} own />
              <div className="wa-actions">
                <To
                  className="wa-btn primary"
                  to={"defects/new?step=2&documentId=" + (doc.duplicateOf || doc.documentId)}
                >
                  Use for a defect
                </To>
                <ViewPdf doc={doc} />
              </div>
            </>
          )}
      </div>
    </div>
  );
}
function priority(d: Warranty) {
  return d.needsKindConfirmation
    ? 0
    : d.reviewStatus === "rejected"
      ? 1
      : d.processingStatus === "failed"
        ? 2
        : 3;
}
export function MyWarranties() {
  const { db, role, id } = usePreview(),
    [filter, set] = useState(""),
    [kind, choose] = useState("");
  const owned = listDocuments(db, role);
  if (id) {
    const d = owned.find((o) => o.documentId === id);
    return d ? <PrivateDetail doc={d} /> : <Missing />;
  }
  const docs = owned
    .filter((d) => (!filter || label(d) === filter) && (!kind || d.warrantyKind === kind))
    .sort((a, b) => priority(a) - priority(b) || b.uploadedAt.localeCompare(a.uploadedAt));
  return (
    <section className="wa-narrow">
      <Head title="My Warranties" hint="Your uploads and private plans.">
        <To className="wa-btn primary" to="upload">
          Upload a warranty
        </To>
      </Head>
      <div className="wa-filters">
        <select aria-label="Filter by vehicle" value={filter} onChange={(e) => set(e.target.value)}>
          <option value="">All vehicles</option>
          {Array.from(new Set(owned.map(label))).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Type" value={kind} onChange={(e) => choose(e.target.value)}>
          <option value="">Type: All</option>
          <option value="regular">Regular — maker's warranty</option>
          <option value="extended">Extended · Private</option>
        </select>
      </div>
      <div className="wa-stack tight">
        {docs.map((doc) => (
          <article className="wa-panel wa-document" key={doc.documentId}>
            <div className="wa-file">
              <span className="wa-paper">
                <FileText size={22} />
              </span>
              <div>
                <To className="wa-name" to={"warranties/" + doc.documentId}>
                  {doc.originalFilename}
                </To>
                <small>
                  {label(doc)} · Uploaded {formatDate(doc.uploadedAt, true)}
                </small>
              </div>
              <KindBadge kind={doc.warrantyKind} />
              <AssetLabel asset={doc.assetType} />
              <To
                to={"warranties/" + doc.documentId}
                title={"Open " + doc.originalFilename}
                className="wa-open"
              >
                <ChevronRight size={19} />
              </To>
            </div>
            <FollowUp doc={doc} />
          </article>
        ))}
        {!docs.length && <p>No warranties found.</p>}
      </div>
    </section>
  );
}
