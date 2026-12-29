"use client";
import { reading as isReading } from "@/lib/warranty";
import { inServiceApiError, warrantiesApi } from "@/lib/api";
import { Greeting } from "./Greeting";
import { useState } from "react";
import {
  Plus,
  ShieldCheck,
  FileText,
  CloudUpload,
  Check,
  LockKeyhole,
  Trash2,
  Pencil,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import {
  limits,
  inServiceDateError,
  shortName,
  termLabel,
  possibleYears,
  docTitle,
  label,
  miles,
  formatDate,
  fullLabel,
  vinEnd,
  matchesVehicle,
  type Vehicle,
  type VehicleFields,
} from "@/lib/warranty";
import { useWorkspace, useTask, useFlow } from "./store";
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
  NotReviewed,
  ReadFailureActions,
} from "./ui";
import { initial, validate, ModelFields, Vin, DateField, OwnershipFields, Mileage, Year, ErrorText } from "./Fields";

export function Home() {
  const { db } = useWorkspace(),
    saved = db.pinned,
    reports = db.reports.slice(0, 3);
  return (
    <>
      <section className="wa-hero wa-landscape">
        <Greeting />
        <div className="wa-actions">
          <To className="wa-btn primary" to="defects/new">
            <Plus size={17} />
            Check a defect
          </To>
          <To className="wa-btn" to="upload">
            <CloudUpload size={17} />
            Upload a warranty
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
      <div className="wa-home-activity">
        <section>
          <div className="wa-section">
            <h2>Recent defect checks</h2>
            <To className="wa-link" to="defects">
              View all <ArrowRight size={15} />
            </To>
          </div>
          <div className="wa-list">
            {reports.map((d) => (
              <To key={d.id} to={"defects/" + d.id} className="wa-report">
                <div>
                  <strong className="wa-clamp">{d.reportedDefect}</strong>
                  <small>
                    {label(d)} · {formatDate(d.createdAt)}
                    {d.skippedWarranties.length > 0 && " · Warranty skipped"}
                  </small>
                </div>
                <StatusChip state={d.primaryDecision} />
                <ChevronRight size={17} />
              </To>
            ))}
            {!reports.length && <p className="wa-pinned">No defects yet</p>}
          </div>
        </section>
        <section>
          <div className="wa-section">
            <h2 className={saved.length === 10 ? "wa-limit" : ""}>
              Pinned <span className="wa-pin-count">{saved.length} of 10</span>
            </h2>
            <To className="wa-link" to="library">
              Warranty Library <ArrowRight size={15} />
            </To>
          </div>
          <div className="wa-list">
            {saved.map((d) => (
              <div className="wa-pinned" key={d.documentId}>
                <FileText size={19} />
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
                  <PinButton id={d.documentId} home />
                </div>
              </div>
            ))}
            {!saved.length && (
              <div className="wa-pinned">
                <p>Pin a warranty to keep it here for your next check.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
export const uploadLink = (v: Vehicle, kind = "regular") => "upload?step=2&kind=" + kind + "&vehicleId=" + v.id;
export function PlanVinWarning({ plan }: { plan: { vinMismatch?: boolean; planVinEnd?: string | null } }) {
  if (!plan.vinMismatch) return null;
  return (
    <span className="wa-limit block">
      {plan.planVinEnd ? "Plan VIN …" + plan.planVinEnd.slice(-6) + ", not this truck's" : "This plan names a different VIN."}
    </span>
  );
}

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
  const { db, ambiguousVehicles } = useWorkspace(),
    w = db.warranties[v.id];
  const extended = w.extended.some((d) => d.usable),
    reading = w.regularStatus === "processing" || w.extended.some(isReading);
  const disabled = defect && !w.regular?.usable && !extended && !reading,
    year = w.regularStatus === "needs_year";
  const text = {
    available: "Regular",
    your_upload: <>Regular · Ready to use · <NotReviewed /></>,
    processing: "Reading…",
    could_not_be_read: "Regular · Could not be read",
    pending_review: "Another driver's copy is being checked",
    not_found: "No warranty yet",
    needs_year: "Add the model year",
  }[w.regularStatus];
  const sameName = !v.vin && !v.nickname && ambiguousVehicles.has(label(v));
  const identity = v.vin ? "VIN " + vinEnd(v.vin) : sameName ? "ID " + v.id.slice(-6).toUpperCase() : "No VIN";
  return (
    <article className={"wa-vehicle wa-tile" + (selected ? " selected" : "") + (disabled ? " disabled" : "")}>
      <div className="wa-row">
        <AssetLabel asset={v.assetType} />
        <small className="wa-unit-id">{identity}</small>
      </div>
      <div className="wa-unit-art">
        <VehicleArt vehicle={v} />
      </div>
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
        {(!w.extended.length || w.regular || w.regularStatus === "processing") && (
          <span className="wa-line">
            {w.regularStatus === "available" ? (
              <ShieldCheck size={15} className="wa-good" />
            ) : w.regularStatus === "processing" ? (
              <Busy />
            ) : null}
            {text}
          </span>
        )}
        {w.extended.length > 0 && (
          <span className="wa-line">
            <LockKeyhole size={13} />
            Extended · {extended ? "Ready to use" : w.extended.some(isReading) ? "Reading…" : "Could not be read"}
          </span>
        )}
        {w.extended.map((d) => <PlanVinWarning key={d.documentId} plan={d} />)}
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
  const { db, id, action } = useWorkspace(),
    [q, set] = useState("");
  const v = db.vehicles.find((v) => v.id === id);
  if (id === "new") return <Edit />;
  if (id) return v ? action === "edit" ? <Edit v={v} /> : <Detail v={v} /> : <Missing page />;
  const found = db.vehicles.filter((v) => matchesVehicle(v, q));
  return (
    <>
      <Head title="My Vehicles">
        <To className="wa-btn primary" to="vehicles/new">
          <Plus size={17} />
          Add vehicle
        </To>
      </Head>
      <div className="wa-filters">
        <SearchBox value={q} onChange={set} placeholder="Search vehicles or VIN endings" />
        <span className="wa-tally">
          {found.length} {found.length === 1 ? "vehicle" : "vehicles"}
        </span>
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
  const { db, go } = useWorkspace(),
    { busy, run } = useTask();
  const { params } = useFlow(),
    returnTo = v && params.get("from") === "upload" ? uploadLink(v, params.get("kind")) : "";
  const [data, set] = useState<VehicleFields>(v || initial),
    [serverError, setServerError] = useState(""),
    [attempt, tried] = useState(false);
  const duplicate = data.vin && db.vehicles.find((o) => o.id !== v?.id && o.vin === data.vin);
  const errors = attempt ? validate(data) : {};
  if (attempt && duplicate) errors.vin = "This VIN belongs to " + fullLabel(duplicate) + ".";
  const serviceError = data.boughtUsed ? inServiceDateError(data.inServiceDate, data.purchaseDate) : "";
  const patch = (p: Partial<VehicleFields>) => {
    if ("purchaseDate" in p || "inServiceDate" in p) setServerError("");
    set({ ...data, ...p });
  };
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
          if (duplicate || serviceError || Object.values(validate(data)).some(Boolean)) {
            requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
            return;
          }
          run(async () => {
            const { assetType, make, model, year, nickname, vin, purchaseDate, currentMileage, boughtUsed, inServiceDate } = data;
            const record = await warrantiesApi.saveVehicle(v?.id, {
              assetType,
              make: make.trim(),
              model: model.trim(),
              year,
              nickname: nickname?.trim() || null,
              vin: vin || null,
              purchaseDate: purchaseDate || null,
              boughtUsed: !!boughtUsed,
              inServiceDate: boughtUsed && inServiceDate ? inServiceDate : null,
              currentMileage: currentMileage ?? null,
            }).catch((e) => {
              const message = inServiceApiError(e);
              if (!message) throw e;
              setServerError(message);
              requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
              return null;
            });
            if (!record) return;
            go(returnTo || "vehicles/" + record.id);
          });
        }}
      >
        <ModelFields value={data} patch={patch} errors={errors} />
        <div className="wa-fields">
          <div>
            <Vin assetType={data.assetType} value={data.vin} onChange={(vin) => patch({ vin })} error={errors.vin} />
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
        </div>
        <OwnershipFields value={data} onChange={patch} error={serverError || (attempt ? serviceError : "")} />
        <div className="wa-fields">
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
  const { db, refresh, go } = useWorkspace(),
    { busy, run } = useTask(),
    [remove, toggle] = useState(false),
    [year, set] = useState<number>();
  const w = db.warranties[v.id],
    status = w.regularStatus,
    reading = status === "processing" || w.extended.some(isReading),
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
            {v.boughtUsed && (
              <>
                <dt>Bought used</dt>
                <dd>Yes</dd>
                <dt>First sold new</dt>
                <dd>
                  {v.inServiceDate ? formatDate(v.inServiceDate) : (
                    <To className="wa-link" to={"vehicles/" + v.id + "/edit"}>
                      Not known - add it for an exact answer
                    </To>
                  )}
                </dd>
              </>
            )}
            <dt>Current mileage</dt>
            <dd>{miles(v.currentMileage)}</dd>
          </dl>
          <button className="wa-link wa-delete" onClick={() => toggle(true)}>
            <Trash2 size={16} />
            Delete vehicle
          </button>
        </section>
        <section className="wa-panel wa-stack">
          <h2>Warranties</h2>
          <div className="wa-cover wa-stack tight">
            <KindBadge kind="regular" />
            {w.regular && <strong>{label(w.regular)}</strong>}
            <div className="wa-line">
              {status === "processing" && <Busy />}
              {status === "your_upload" && w.regular?.usable ? <>Ready to use · <NotReviewed /></> : w.message}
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
                    run(async () => {
                      await warrantiesApi.saveVehicle(v.id, { year });
                      await refresh();
                    })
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
              <div key={d.documentId}>
                <To className="wa-link flex-wrap" to={"warranties/" + d.documentId}>
                  {docTitle(d)}
                  <StatusChip state={d.processingStatus === "failed" ? "failed" : d.usable ? "private" : "reading"} />
                </To>
                <PlanVinWarning plan={d} />
              </div>
            ))}
            {!w.extended.length && (
              <div>
                Have an extended plan?{" "}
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
            status === "not_found" && (
              <>
                <button className="wa-btn" disabled>
                  Report a defect
                </button>
                <small>We can't check coverage until a warranty is added.</small>
              </>
            )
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
                run(async () => {
                  await warrantiesApi.deleteVehicle(v.id);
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
