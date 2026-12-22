"use client";
import { useState } from "react";
import {
  Plus,
  Files,
  CloudUpload,
  Check,
  LockKeyhole,
  Trash2,
  Pencil,
  Pin,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import {
  limits,
  shortName,
  termLabel,
  coverage,
  possibleYears,
  docTitle,
  label,
  miles,
  formatDate,
  fullLabel,
  pins,
  pinLimit,
  vinEnd,
  matches,
  type Vehicle,
  type VehicleFields,
} from "@/mocks/regularExtended";
import { usePreview, useTask, useFlow } from "./store";
import VehicleArt from "./VehicleArt";
import {
  To,
  Head,
  Back,
  Missing,
  Busy,
  PinButton,
  Modal,
  SearchBox,
  StatusChip,
  AssetLabel,
  KindBadge,
  ReadFailureActions,
} from "./ui";
import { initial, validate, ModelFields, Vin, DateField, Mileage, Year, ErrorText } from "./Fields";

export function Home() {
  const { db, person, role } = usePreview(),
    saved = pins(db, role),
    reports = db.reports.filter((d) => d.createdBy === person.name).slice(0, 3);
  return (
    <>
      <section className="wa-hero wa-landscape">
        <h1>Good morning, {person.name.split(" ")[0]}</h1>
        <div className="wa-actions">
          <To className="wa-btn primary" to="upload">
            <CloudUpload size={17} />
            Upload a warranty
          </To>
          <To className="wa-btn" to="warranties">
            <Files size={17} />
            Check my warranties
          </To>
        </div>
      </section>
      <div className="wa-section">
        <h2>My Vehicles</h2>
        <div className="wa-actions">
          <To className="wa-link" to="vehicles/new">
            <Plus size={15} />
            Add vehicle
          </To>
          <To className="wa-link" to="vehicles">
            View all <ArrowRight size={15} />
          </To>
        </div>
      </div>
      <div className="wa-grid">
        {db.vehicles.slice(0, 3).map((v) => (
          <VehicleTile v={v} key={v.id} />
        ))}
      </div>
      {!db.vehicles.length && <p>Add a vehicle to see its warranties here.</p>}
      <div className="wa-section">
        <h2>
          Pinned warranties{" "}
          <span className={saved.length === pinLimit ? "wa-limit" : "wa-muted"}>
            {saved.length} of {pinLimit}
          </span>
        </h2>
        <To className="wa-link" to="library">
          Warranty Library <ArrowRight size={15} />
        </To>
      </div>
      <div className="wa-list">
        {saved.map((d) => (
          <div className="wa-pinned" key={d.documentId}>
            <Pin size={16} />
            <div>
              <To className="wa-name" to={"library/" + d.documentId}>
                {label(d)}
              </To>
              <small>
                {d.coverageCount} parts covered{termLabel(d.term) && " · " + termLabel(d.term)}
              </small>
              {d.certifiedAt && <small>Reviewed by our team on {formatDate(d.certifiedAt)}</small>}
            </div>
            <div className="wa-actions">
              <To to={"defects/new?step=2&documentId=" + d.documentId} className="wa-btn">
                Use for a defect
              </To>
              <PinButton id={d.documentId} />
            </div>
          </div>
        ))}
        {!saved.length && (
          <p className="wa-pinned">Pin warranties from the Warranty Library for quick access.</p>
        )}
      </div>
      <div className="wa-section">
        <h2>Recent defect checks</h2>
        <div className="wa-actions">
          <To className="wa-link" to="defects/new">
            <Plus size={15} />
            Report a defect
          </To>
          <To className="wa-link" to="defects">
            View all <ArrowRight size={15} />
          </To>
        </div>
      </div>
      <div className="wa-list">
        {reports.map((d) => (
          <To key={d.id} to={"defects/" + d.id} className="wa-report">
            <div>
              <strong className="wa-clamp">{d.reportedDefect}</strong>
              <small>
                {label(d)} · {formatDate(d.createdAt)}
                {d.skippedNote && " · Warranty skipped"}
              </small>
            </div>
            <StatusChip state={d.primaryDecision} />
            <ChevronRight size={17} />
          </To>
        ))}
        {!reports.length && <p className="wa-pinned">No defects yet</p>}
      </div>
    </>
  );
}
export const uploadLink = (v: Vehicle, kind = "regular") =>
  "upload?step=2&kind=" + kind + "&vehicleId=" + v.id;
export function VehicleTile({
  v,
  select,
  selected = false,
  defect = false,
}: {
  v: Vehicle;
  select?: () => void;
  selected?: boolean;
  defect?: boolean;
}) {
  const { db, role } = usePreview(),
    w = coverage(db, v, role);
  const extended = w.extended.some((d) => d.usable),
    reading = w.regularStatus === "processing" || w.extended.some((d) => d.processingStatus === "processing");
  const disabled = defect && !w.regular?.usable && !extended && !reading,
    year = w.regularStatus === "needs_year";
  const text = {
    available: "Regular ✓",
    your_upload: "Regular: your upload (not reviewed yet)",
    processing: "Reading…",
    could_not_be_read: "Regular · Could not be read",
    pending_review: "Another driver's copy is being checked",
    not_found: "No warranty yet",
    needs_year: "Add your truck's year",
  }[w.regularStatus];
  return (
    <article className={"wa-vehicle wa-tile" + (selected ? " selected" : "") + (disabled ? " disabled" : "")}>
      <div className="wa-row">
        <AssetLabel asset={v.assetType} />
        <small>{vinEnd(v.vin)}</small>
      </div>
      <VehicleArt vehicle={v} />
      <h3>
        {select ? (
          <button type="button" aria-pressed={selected} disabled={disabled} onClick={select}>
            {label(v)}
          </button>
        ) : (
          <To to={"vehicles/" + v.id}>{label(v)}</To>
        )}
      </h3>
      {v.nickname && <small title={v.nickname}>{shortName(v.nickname)}</small>}
      <div className="wa-coverage">
        {extended && (
          <>
            <LockKeyhole size={13} /> Extended · Private{w.regular && " · "}
          </>
        )}
        {!extended && w.extended.length > 0 && (
          <>
            <LockKeyhole size={13} /> Extended · {reading ? "Reading…" : "Could not be read"}
            {w.regular && " · "}
          </>
        )}
        {!extended && reading && <Busy />}
        {(!w.extended.length || w.regular) && text}
        {!select && !w.regular && !extended && !reading && !year && (
          <To className="wa-link" to={uploadLink(v)}>
            Upload
          </To>
        )}
        {disabled && (
          <To
            className="wa-link"
            to={year || w.regularStatus === "could_not_be_read" ? "vehicles/" + v.id : uploadLink(v)}
          >
            {year
              ? "Add year"
              : w.regularStatus === "could_not_be_read"
                ? "View options"
                : w.regularStatus === "pending_review"
                  ? "Upload your own copy"
                  : "Upload"}
          </To>
        )}
      </div>
    </article>
  );
}
export function Vehicles() {
  const { db, id, action } = usePreview(),
    [q, set] = useState("");
  const v = db.vehicles.find((v) => v.id === id);
  if (id === "new") return <Edit />;
  if (id) return v ? action === "edit" ? <Edit v={v} /> : <Detail v={v} /> : <Missing page />;
  const found = db.vehicles.filter(
    (v) =>
      matches(v, q) || [v.nickname, v.vin?.slice(-6)].some((s) => s?.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <>
      <Head title="My Vehicles">
        <To className="wa-btn primary" to="vehicles/new">
          <Plus size={17} />
          Add vehicle
        </To>
      </Head>
      <div className="wa-filters">
        <SearchBox value={q} onChange={set} placeholder="Search vehicles or last 6 VIN digits" />
      </div>
      <div className="wa-grid">
        {found.map((v) => (
          <VehicleTile key={v.id} v={v} />
        ))}
      </div>
      {!found.length && <p>No vehicles found.</p>}
    </>
  );
}
function Edit({ v }: { v?: Vehicle }) {
  const { db, setDb, go } = usePreview(),
    { busy, run } = useTask();
  const { params } = useFlow(),
    returnTo = v && params.get("from") === "upload" ? uploadLink(v, params.get("kind")) : "";
  const [data, set] = useState<VehicleFields>(v || initial),
    [attempt, tried] = useState(false);
  const duplicate = data.vin && db.vehicles.find((o) => o.id !== v?.id && o.vin === data.vin);
  const errors = attempt ? validate(data) : {};
  if (attempt && duplicate) errors.vin = "This VIN belongs to " + fullLabel(duplicate) + ".";
  const patch = (p: Partial<VehicleFields>) => set({ ...data, ...p });
  return (
    <div className="wa-narrow">
      <Back to="vehicles">My Vehicles</Back>
      <Head title={v ? "Edit vehicle" : "Add vehicle"} hint="Fields marked * are required." />
      <form
        noValidate
        className="wa-panel wa-stack"
        onSubmit={(e) => {
          e.preventDefault();
          tried(true);
          if (duplicate || Object.values(validate(data)).some(Boolean)) {
            requestAnimationFrame(() =>
              document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
            );
            return;
          }
          run(() => {
            const record = {
              ...data,
              id: v?.id || "v-" + Date.now(),
              make: data.make.trim(),
              model: data.model.trim(),
              nickname: data.nickname?.trim(),
            };
            setDb((prev) => ({
              ...prev,
              vehicles: v
                ? prev.vehicles.map((o) => (o.id === v.id ? record : o))
                : [record, ...prev.vehicles],
              documents: prev.documents.map((d) =>
                v && d.vehicleId === v.id && d.warrantyKind === "extended" && !d.vin
                  ? { ...d, vin: record.vin || null }
                  : d,
              ),
            }));
            go(returnTo || "vehicles/" + record.id);
          });
        }}
      >
        <ModelFields value={data} patch={patch} errors={errors} />
        <div className="wa-fields">
          <div>
            <Vin value={data.vin} onChange={(vin) => patch({ vin })} error={errors.vin} />
            {duplicate && attempt && (
              <To className="wa-link" to={"vehicles/" + duplicate.id}>
                Open it
              </To>
            )}
          </div>
          <DateField
            value={data.purchaseDate}
            onChange={(purchaseDate) => patch({ purchaseDate })}
            error={errors.date}
          />
          <Mileage
            value={data.currentMileage}
            onChange={(currentMileage) => patch({ currentMileage })}
            error={errors.mileage}
          />
          <label>
            Nickname (optional)
            <input
              value={data.nickname || ""}
              maxLength={limits.nickname}
              placeholder="e.g. Blue Ridge"
              onChange={(e) => patch({ nickname: e.target.value })}
            />
            <small>
              {data.nickname?.length || 0} / {limits.nickname}
            </small>
            <ErrorText error={errors.nickname} />
          </label>
        </div>
        <div className="wa-footer wa-sticky">
          <To className="wa-btn" to={returnTo || (v ? "vehicles/" + v.id : "vehicles")}>
            Cancel
          </To>
          <button disabled={busy} className="wa-btn primary">
            {busy && <Busy />}Save vehicle
          </button>
        </div>
      </form>
    </div>
  );
}
function Detail({ v }: { v: Vehicle }) {
  const { db, setDb, role, go } = usePreview(),
    { busy, run } = useTask(),
    [remove, toggle] = useState(false),
    [year, set] = useState<number>();
  const w = coverage(db, v, role),
    status = w.regularStatus,
    reading = status === "processing" || w.extended.some((d) => d.processingStatus === "processing"),
    usable = w.extended.some((d) => d.usable) || w.regular?.usable;
  const report = "defects/new?step=2&vehicleId=" + v.id;
  return (
    <>
      <Back to="vehicles">My Vehicles</Back>
      <Head title={label(v)}>
        <To className="wa-btn" to={"vehicles/" + v.id + "/edit"}>
          <Pencil size={16} />
          Edit vehicle
        </To>
      </Head>
      <div className="wa-split">
        <section className="wa-panel wa-stack">
          <div className="wa-row">
            <AssetLabel asset={v.assetType} />
            {v.nickname && <strong>{v.nickname}</strong>}
          </div>
          <VehicleArt vehicle={v} />
          <dl className="wa-facts">
            <dt>VIN</dt>
            <dd>{v.vin || "Not added"}</dd>
            <dt>Purchase date</dt>
            <dd>{formatDate(v.purchaseDate)}</dd>
            <dt>Current mileage</dt>
            <dd>{miles(v.currentMileage)}</dd>
          </dl>
          <button className="wa-link wa-delete" onClick={() => toggle(true)}>
            <Trash2 size={16} />
            Delete vehicle
          </button>
        </section>
        <section className="wa-panel wa-stack">
          <h2>What covers this {v.assetType}?</h2>
          <div className="wa-cover wa-stack tight">
            <KindBadge kind="regular" />
            {w.regular && <strong>{label(w.regular)}</strong>}
            <div className="wa-line">
              {status === "processing" && <Busy />}
              {w.message}
              {status === "available" && <Check size={16} />}
            </div>
            {status === "could_not_be_read" ? (
              <ReadFailureActions
                documentId={w.regular?.documentId}
                vehicleId={v.id}
                vehicle={label(v)}
                primary={!usable && !reading}
              />
            ) : (
              w.regular && (
                <To
                  className="wa-link"
                  to={(status === "available" ? "library/" : "warranties/") + w.regular.documentId}
                >
                  View warranty <ArrowRight size={15} />
                </To>
              )
            )}
            {status === "needs_year" && (
              <div className="wa-row">
                <Year years={possibleYears(db, v)} value={year} onChange={set} />
                <button
                  className="wa-btn primary"
                  disabled={!year || busy}
                  onClick={() =>
                    run(() =>
                      setDb((prev) => ({
                        ...prev,
                        vehicles: prev.vehicles.map((o) => (o.id === v.id ? { ...o, year } : o)),
                      })),
                    )
                  }
                >
                  {busy && <Busy />}Save year
                </button>
              </div>
            )}
            {["pending_review", "not_found"].includes(status) && (
              <To to={uploadLink(v)} className={usable || reading ? "wa-link" : "wa-btn primary"}>
                {status === "pending_review" ? "Upload your own copy" : "Upload the maker's warranty"}
              </To>
            )}
          </div>
          <div className="wa-cover wa-stack tight">
            <KindBadge kind="extended" />
            {w.extended.map((d) => (
              <To key={d.documentId} className="wa-link" to={"warranties/" + d.documentId}>
                {docTitle(db.documents.find((o) => o.documentId === d.documentId))}
                <StatusChip
                  state={d.processingStatus === "failed" ? "failed" : d.usable ? "private" : "reading"}
                />
              </To>
            ))}
            {!w.extended.length && (
              <div>
                None. Have an extended plan?{" "}
                <To className="wa-link" to={uploadLink(v, "extended")}>
                  Upload it
                </To>
              </div>
            )}
          </div>
          {usable || reading ? (
            <>
              <To to={report} className="wa-btn primary">
                Report a defect
              </To>
              {reading && <small>We'll use it once it's read.</small>}
            </>
          ) : (
            <>
              <button className="wa-btn" disabled>
                Report a defect
              </button>
              <small>We can check coverage once a warranty is available.</small>
            </>
          )}
        </section>
      </div>
      {remove && (
        <Modal title="Delete vehicle?" close={() => toggle(false)}>
          <p>Remove {fullLabel(v)} from My Vehicles? Past defect checks are kept.</p>
          <div className="wa-footer">
            <button className="wa-btn" onClick={() => toggle(false)}>
              Cancel
            </button>
            <button
              disabled={busy}
              className="wa-btn danger"
              onClick={() =>
                run(() => {
                  setDb((prev) => ({ ...prev, vehicles: prev.vehicles.filter((o) => o.id !== v.id) }));
                  go("vehicles");
                })
              }
            >
              {busy && <Busy />}Delete vehicle
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
