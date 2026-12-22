"use client";
import { apiMessage, warrantiesApi, getDocumentSummary } from "@/lib/api";
import type { SummaryPayload } from "@/lib/types";
import { ViewPdf } from "./Pdf";
import { useState, useEffect } from "react";
import { Check, FileText, ChevronRight, SearchX, CloudUpload } from "lucide-react";
import { useWorkspace, useTask, useListFilter } from "./store";
import {
  To,
  Back,
  Head,
  PinButton,
  Status,
  VinMismatchWarning,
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
  matches,
  shortName,
  termLabel,
  pinError,
  pinLimit,
  shared,
  matchingVehicle,
  libraryDocument,
  label,
  vinEnd,
  formatDate,
  miles,
  type Warranty,
  type Asset,
  type Kind,
} from "@/lib/warranty";

export function Summary({ doc, own = false }: { doc: Warranty; own?: boolean }) {
  const [result, setResult] = useState<SummaryPayload>(null);
  const [error, fail] = useState("");
  const [version, reload] = useState(0);
  useEffect(() => {
    let live = true;
    fail("");
    setResult(null);
    getDocumentSummary(doc.documentId)
      .then((res) => {
        if (live) setResult(res.data);
      })
      .catch((e) => {
        if (live) fail(apiMessage(e));
      });
    return () => {
      live = false;
    };
  }, [doc.documentId, version]);
  if (error)
    return (
      <div role="alert">
        {error}{" "}
        <button className="wa-link" onClick={() => reload(version + 1)}>
          Try again
        </button>
      </div>
    );
  if (!result)
    return (
      <div role="status">
        <Busy /> Loading summary…
      </div>
    );
  const parts = result.coverage_components ?? [];
  const excluded = (result.general_exclusions ?? [])
    .flatMap((entry) =>
      typeof entry === "string"
        ? [entry]
        : [entry.description || entry.text, ...(Array.isArray(entry.items) ? entry.items : [])],
    )
    .filter((item) => typeof item === "string" && item);

  return (
    <div className="wa-list wa-summary">
      <details open={own}>
        <summary>{own ? "What it covers" : "What's covered"}</summary>
        {!parts.length && <p>See the PDF for coverage details.</p>}
        {parts.map(({ coverage_id, coverage_name, coverage_period: period }, index) => (
          <div key={coverage_id + ":" + index} className="wa-row">
            <strong>{coverage_name}</strong>
            <span>
              {[
                period?.duration_months != null && period?.duration_months + " months",
                period?.mileage_unit === "unlimited"
                  ? "Unlimited miles"
                  : period?.mileage_limit != null && miles(period?.mileage_limit),
              ]
                .filter(Boolean)
                .join(" / ")}
            </span>
          </div>
        ))}
      </details>
      <details>
        <summary>What's not covered</summary>
        {excluded.length ? [...new Set(excluded)].map((text) => <p key={text}>{text}</p>) : <p>See the PDF for exclusions.</p>}
      </details>
    </div>
  );
}
function Limit() {
  const { db } = useWorkspace(),
    count = db.pinIds.length;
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
      <To className={"wa-btn" + (detail ? " primary" : "")} to={"defects/new?step=2&documentId=" + doc.documentId}>
        Use for a defect
      </To>
      <ViewPdf doc={doc} />
      <PinButton id={doc.documentId} />
    </div>
  );
}
export function Documents() {
  return useWorkspace().staff ? <StaffDocuments /> : <MyWarranties />;
}
function LibraryDetail({ doc }: { doc: Warranty }) {
  const { db } = useWorkspace();
  const v = matchingVehicle(db, doc),
    entry = db.library.find((o) => o.documentId === doc.documentId);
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
  const { db, staff, id } = useWorkspace(),
    [result, show] = useState(() => ({
      data: db.libraryPage?.data ?? [],
      total: db.libraryPage?.total ?? 0,
      available: db.libraryPage?.total ?? 0,
      query: "",
      type: "",
      page: 1,
    })),
    [error, fail] = useState(""),
    [revision, retry] = useState(0),
    [q, set] = useListFilter<string>("q", ""),
    [type, filter] = useListFilter<Asset | "">("asset", ""),
    [page, move] = useListFilter<number>("page", 1);
  const [small, mobile] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width:700px)");
    const sync = () => {
      mobile(m.matches);
      move(1);
    };
    mobile(m.matches);
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);
  const query = q.trim();
  const loading = result.query !== query || result.type !== type || result.page !== page;
  useEffect(() => {
    fail("");
    if (staff || id || !loading) return;
    let here = true;
    async function loadPage() {
      const { data, total } = await warrantiesApi.libraryPage(query, type, page);
      if (!here) return;
      const available = !total && type ? (await warrantiesApi.libraryPage(query, "", 1, 1)).total : total;
      if (!here) return;
      if (page > 1 && !data.length) {
        move(1);
        return;
      }
      show((old) => ({
        data: small && page > 1 ? [...old.data.slice(0, (page - 1) * 6), ...data] : data,
        total,
        available,
        query,
        type,
        page,
      }));
    }
    const timer = setTimeout(
      () => {
        loadPage().catch((e) => {
          if (here) fail(apiMessage(e));
        });
      },
      query ? 220 : 0,
    );
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [staff, id, page, query, type, small, revision, loading]);
  if (staff) return <StaffDocuments libraryOnly />;
  if (id) {
    const doc = db.documents.find((d) => d.documentId === id && shared(d));
    return doc ? <LibraryDetail doc={doc} /> : <Missing />;
  }
  const { data, total, available } = result;
  return (
    <>
      <Head title="Warranty Library" hint="Regular warranties reviewed by our team.">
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
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="wa-link" onClick={() => retry((v) => v + 1)}>
            Try again
          </button>
        </p>
      ) : total ? (
        <>
          <div className="wa-row mb-4">
            <strong>
              {total} {total === 1 ? "warranty" : "warranties"}
              {result.query && " for '" + result.query + "'"}
            </strong>
          </div>
          <div className="wa-grid two wa-catalog" aria-busy={loading}>
            {data.map((item) => {
              const doc = libraryDocument(item),
                v = matchingVehicle(db, item);
              return (
                <article className="wa-panel wa-library" key={doc.documentId}>
                  <div className="wa-row">
                    {item.assetType ? <AssetLabel asset={item.assetType} /> : <KindBadge kind="regular" />}
                    <StatusChip state="certified">
                      {item.certifiedAt
                        ? "Reviewed by our team on " + formatDate(item.certifiedAt)
                        : "Reviewed by our team"}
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
            total > result.page * 6 && (
              <button className="wa-btn w-full mt-4" disabled={loading} onClick={() => move(page + 1)}>
                {loading && <Busy />}
                Load more
              </button>
            )
          ) : (
            <Pages total={total} page={result.page} limit={6} set={move} />
          )}
        </>
      ) : (
        <div className="wa-panel wa-empty" aria-busy={loading}>
          <SearchX size={32} />
          {available ? (
            <>
              <h2>
                No {result.type} warranties{result.query ? " for “" + result.query + "”" : ""}
              </h2>
              <p>
                {available} {available === 1 ? "warranty matches" : "warranties match"} without the vehicle type
                filter.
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
              <h2>Not in the library yet</h2>
              <p>
                You can check defects once we’ve read your upload. Regular warranties appear in the library after
                certification.
              </p>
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
  const { db, refresh, notify } = useWorkspace(),
    { busy, run } = useTask(),
    [open, toggle] = useState(false),
    [kind, choose] = useState<Kind>(doc.warrantyKind);
  const [vin, set] = useState(doc.vin || ""),
    [date, update] = useState(doc.warrantyKind === "extended" ? doc.purchaseDate || "" : ""),
    [attempt, trySave] = useState(false);
  const matched = db.vehicles.find((v) => v.vin && v.vin === doc.vin);
  const question = doc.needsKindConfirmation;
  if (doc.reviewStatus !== "in_review" && doc.reviewStatus !== "private")
    return detail && !["rejected", "archived"].includes(doc.reviewStatus) ? (
      <small>Locked after review</small>
    ) : null;
  if (!doc.usable) return null;
  function save(k: Kind) {
    trySave(true);
    if (k === "extended" && (vinError(vin) || dateError(date))) return;
    run(async () => {
      const result = await warrantiesApi.kind(doc.documentId, {
        warrantyKind: k,
        ...(k === "extended" ? { vin: vin || undefined, purchaseDate: date || undefined } : {}),
      });
      await refresh();
      if ("message" in result) notify(result.message);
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
          <strong>
            {doc.vinDetected ? (
              <>
                {doc.vin ? "We found VIN " + vinEnd(doc.vin) : "We found a VIN in this document"}
                {matched ? " (matches your " + label(matched) + ")" : ""}.{" "}
              </>
            ) : (
              "This upload reads like a service contract. "
            )}
            Is this an Extended warranty?
          </strong>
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
              <Vin assetType={doc.assetType} value={vin} onChange={set} error={attempt ? vinError(vin) : ""} />
              <DateField plan value={date} onChange={update} error={attempt ? dateError(date, false, true) : ""} />
            </>
          ) : (
            <p>
              Regular — maker's warranty for every vehicle of this model. It will be shared after our team approves
              it.
            </p>
          )}
          <div className="wa-footer">
            <button className="wa-btn" disabled={busy} onClick={() => toggle(false)}>
              Cancel
            </button>
            <button className="wa-btn primary" disabled={busy} onClick={() => save(kind)}>
              {busy && <Busy />}Confirm {kind === "extended" ? "Extended" : "Regular"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function FollowUp({ doc, detail = false }: { doc: Warranty; detail?: boolean }) {
  if (doc.duplicateOf)
    return (
      <div>
        Same as a warranty in the library. We'll use that one.{" "}
        <To className="wa-link" to={"library/" + doc.duplicateOf}>
          View it
        </To>
      </div>
    );
  return (
    <>
      <Status doc={doc} />
      <VinMismatchWarning mismatch={doc.vinMismatch} />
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
  const { db } = useWorkspace(),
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
              <dt>{doc.warrantyKind === "extended" ? "Plan start date" : "Purchase date"}</dt>
              <dd>{formatDate(doc.purchaseDate)}</dd>
            </>
          )}
        </dl>
        {doc.usable && (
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
  return d.needsKindConfirmation || d.vinMismatch ? 0 : d.reviewStatus === "rejected" ? 1 : d.processingStatus === "failed" ? 2 : 3;
}
export function MyWarranties() {
  const { db, id } = useWorkspace(),
    [filter, set] = useListFilter<string>("vehicle", ""),
    [kind, choose] = useListFilter<string>("type", ""),
    [status, selectStatus] = useListFilter<string>("status", ""),
    [query, search] = useListFilter<string>("q", ""),
    [limit, more] = useListFilter<number>("limit", 16);
  const owned = db.documents.filter((d) => d.yours && d.reviewStatus !== "archived");
  if (id) {
    const d = owned.find((o) => o.documentId === id);
    return d ? <PrivateDetail doc={d} /> : <Missing />;
  }
  const docs = owned
    .filter((d) => matches(d, query, d.originalFilename, d.vin?.slice(-6)))
    .filter(
      (d) =>
        !status ||
        (status === "ready"
          ? d.usable
          : status === "attention"
            ? priority(d) < 3
            : !d.usable && priority(d) === 3),
    )
    .filter((d) => (!filter || label(d) === filter) && (!kind || d.warrantyKind === kind))
    .sort(
      (a, b) =>
        Number(b.needsKindConfirmation) - Number(a.needsKindConfirmation) ||
        b.uploadedAt.localeCompare(a.uploadedAt),
    );
  return (
    <section className="wa-owned">
      <Head title="My Warranties" hint="Your uploads and private plans.">
        <To className="wa-btn primary" to="upload">
          <CloudUpload size={17} />
          Upload a warranty
        </To>
      </Head>
      <div className="wa-filters" onChange={() => more(16)}>
        <SearchBox value={query} onChange={search} placeholder="Search files, vehicles or VIN endings" />
        <select aria-label="Filter by vehicle" value={filter} onChange={(e) => set(e.target.value)}>
          <option value="">All vehicles</option>
          {Array.from(new Set(owned.map(label))).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Type" value={kind} onChange={(e) => choose(e.target.value)}>
          <option value="">All types</option>
          <option value="regular">Regular — maker's warranty</option>
          <option value="extended">Extended · Private</option>
        </select>
        <select aria-label="Warranty status" value={status} onChange={(e) => selectStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ready">Ready to use</option>
          <option value="attention">Needs attention</option>
          <option value="reading">Reading</option>
        </select>
      </div>
      <div className="wa-row mb-4">
        <strong className="wa-tally">
          {docs.length} {docs.length === 1 ? "warranty" : "warranties"}
        </strong>
        {(filter || kind || query || status) && (
          <button
            className="wa-link"
            onClick={() => {
              set("");
              choose("");
              selectStatus("");
              search("");
              more(16);
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      <div className="wa-stack tight">
        {docs.slice(0, limit).map((doc) => (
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
              <To to={"warranties/" + doc.documentId} title={"Open " + doc.originalFilename} className="wa-open">
                <ChevronRight size={19} />
              </To>
            </div>
            <FollowUp doc={doc} />
          </article>
        ))}
        {!docs.length && (
          <div className="wa-panel wa-empty">
            {owned.length ? "No warranties match these filters." : "Upload your first warranty to see it here."}
          </div>
        )}
        {docs.length > limit && (
          <button className="wa-btn self-center" onClick={() => more(limit + 16)}>
            Show more warranties
          </button>
        )}
      </div>
    </section>
  );
}
