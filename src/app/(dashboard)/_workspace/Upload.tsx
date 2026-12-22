"use client";
import { ViewPdf } from "./Pdf";
import { isAxiosError } from "axios";
import { warrantiesApi, apiMessage } from "@/lib/api";
import { normalizeDocument, reading, type Warranty, type Conflict } from "@/lib/warranty";
import { useState, useRef, useEffect } from "react";
import {
  Truck,
  ArrowRight,
  LockKeyhole,
  CloudUpload,
  FileText,
  CheckCircle2,
  Info,
  TriangleAlert,
  CircleX,
  Plus,
} from "lucide-react";
import {
  label,
  matchesVehicle,
  vinEnd,
  pinError,
  pinLimit,
  type VehicleFields,
  type UploadRequest,
  type UploadResult,
  type Kind,
} from "@/lib/warranty";
import { Head, KindBadge, Steps, Busy, To, Support, PinButton, Status, VinMismatchWarning, SearchBox } from "./ui";
import { useFlow, useTask, useDraft, useWorkspace } from "./store";
import { VehicleTile } from "./Vehicles";
import { initial, validate, ModelFields, Vin, DateField, dateError } from "./Fields";
import { openPdf } from "./Pdf";

export function Upload() {
  const { db, staff } = useWorkspace(),
    { params, change } = useFlow();
  const kind: Kind = !staff && params.get("kind") === "extended" ? "extended" : "regular",
    extended = kind === "extended";
  const id = staff ? "new" : params.get("vehicleId") || "",
    selected = db.vehicles.find((v) => !staff && v.id === id);
  const [data, set] = useDraft<VehicleFields>("upload.vehicle", initial);
  const [plans, dates] = useDraft<Record<string, string>>("upload.dates", {});
  const linkedPlans = db.warranties[id]?.extended.filter((d) => !d.vinMismatch) ?? [];
  const savedPlan = linkedPlans.length === 1 ? linkedPlans[0] : undefined;
  const plan = plans[id] ?? (savedPlan?.purchaseDate || savedPlan?.ownerPurchaseDate)?.slice(0, 10) ?? "",
    vehicle = selected || data;
  const [show, errors] = useState(false),
    [warning, warn] = useState(false),
    [q, search] = useState("");
  const values = validate({ ...vehicle, purchaseDate: extended ? plan : "", vin: extended ? vehicle.vin : "" });
  const step =
    params.get("step") === "3" && (selected || id === "new") && !Object.values(values).some(Boolean)
      ? 3
      : ["2", "3"].includes(params.get("step"))
        ? 2
        : staff
          ? 2
          : 1;
  const title = ["Choose a warranty type", "Which vehicle?", "Choose a PDF"][step - 1];
  function patch(p: Partial<VehicleFields>) {
    set({ ...data, ...p });
    warn(false);
  }
  function choose(vehicleId: string) {
    change({ vehicleId }, true);
    errors(false);
    warn(false);
  }
  function next() {
    errors(true);
    if (Object.values(values).some(Boolean)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (extended && !vehicle.vin && !warning) {
      warn(true);
      return;
    }
    warn(false);
    change({ step: 3, vehicleId: id, kind });
  }
  const input: Omit<UploadRequest, "file"> = {
    warrantyKind: kind,
    assetType: vehicle.assetType,
    ...(selected ? { vehicleId: id } : { make: data.make.trim(), model: data.model.trim(), year: data.year }),
    ...(extended ? { vin: vehicle.vin || undefined, purchaseDate: plan || undefined } : {}),
  };
  const list = db.vehicles.filter((v) => matchesVehicle(v, q));
  return (
    <section className="wa-narrow wa-upload">
      <Head title="Upload a warranty" />
      <Steps items={staff ? ["Vehicle", "PDF"] : ["Type", "Vehicle", "PDF"]} step={step - (staff ? 2 : 1)} />
      <div className="wa-stack">
        {step !== 3 && (
          <div className="wa-row">
            <h2>{title}</h2>
            {step === 2 && <KindBadge kind={kind} />}
          </div>
        )}
        {step === 1 ? (
          <>
            <div className="wa-grid two">
              {(["regular", "extended"] as const).map((k) => {
                const Icon = k === "regular" ? Truck : LockKeyhole;
                return (
                  <button
                    key={k}
                    className={"wa-kind wa-panel " + k}
                    onClick={() => {
                      errors(false);
                      warn(false);
                      change({ kind: k, step: 2 });
                    }}
                  >
                    <span>
                      <Icon size={28} />
                    </span>
                    <h2>
                      {k === "regular" ? "Regular" : "Extended"}
                      <ArrowRight size={18} />
                    </h2>
                    <p>
                      {k === "regular"
                        ? "The maker’s warranty that came with the truck."
                        : "A plan bought for one truck or trailer. It stays private to you."}
                    </p>
                  </button>
                );
              })}
            </div>
            <section className="wa-panel wa-stack tight">
              <h3>How can I tell which type I have?</h3>
              <p><strong>Regular</strong> = from the truck maker, same for every truck of that model</p>
              <p><strong>Extended</strong> = a plan bought for this one truck, often from another company</p>
              <p>Check <To className="wa-link" to="vehicles">My Vehicles</To> first; the maker's warranty may already be there.</p>
            </section>
          </>
        ) : step === 2 ? (
          <>
            {!staff && selected && (
              <div className="wa-row">
                <div>
                  <strong>{label(selected)}</strong>
                  <small>
                    {selected.nickname} {vinEnd(selected.vin)}
                  </small>
                </div>
                <button className="wa-link" onClick={() => choose("")}>
                  Change vehicle
                </button>
              </div>
            )}
            {!staff && !selected && id !== "new" && (
              <>
                <SearchBox value={q} onChange={search} placeholder="Search saved vehicles" />
                <div className="wa-grid two wa-picker">
                  {list.map((v) => (
                    <VehicleTile v={v} key={v.id} selected={id === v.id} select={() => choose(v.id)} />
                  ))}
                  <button className="wa-btn" aria-pressed={id === "new"} onClick={() => choose("new")}>
                    <Plus size={16} />
                    Enter a new vehicle
                  </button>
                </div>
              </>
            )}
            {id === "new" && !staff && (
              <button className="wa-link" onClick={() => choose("")}>
                Choose a saved vehicle
              </button>
            )}
            {id && (id === "new" || extended || !vehicle.year) && (
              <div className="wa-panel wa-stack">
                {id === "new" ? (
                  <ModelFields value={data} patch={patch} errors={show ? values : {}} />
                ) : (
                  <div className="wa-row">
                    <strong>Plan details</strong>
                    <To className="wa-link" to={"vehicles/" + id + "/edit?from=upload&kind=" + kind}>
                      Edit vehicle
                    </To>
                  </div>
                )}
                {selected && !selected.year && (
                  <small className="wa-error">Add the vehicle's year before continuing.</small>
                )}
                {extended && (
                  <div className="wa-fields">
                    <Vin
                      assetType={vehicle.assetType}
                      value={vehicle.vin}
                      readOnly={!!selected}
                      onChange={(vin) => patch({ vin })}
                      error={show ? values.vin : ""}
                    />
                    <DateField
                      plan
                      value={plan}
                      onChange={(s) => {
                        dates({ ...plans, [id]: s });
                        warn(false);
                      }}
                      error={show ? dateError(plan, false, true) : ""}
                    />
                  </div>
                )}
              </div>
            )}
            {warning && (
              <div className="wa-warning" role="alert">
                <TriangleAlert size={18} />
                Without a VIN, we can't verify that this plan matches your vehicle. You can add it later.
              </div>
            )}
            <div className="wa-footer">
              {staff ? (
                <To className="wa-btn" to="documents">
                  Cancel
                </To>
              ) : (
                <button className="wa-btn" onClick={() => change({ step: 1 })}>
                  Back
                </button>
              )}
              <button
                className="wa-btn primary"
                disabled={(!selected && id !== "new") || (!!selected && !selected.year)}
                onClick={next}
              >
                {warning ? "Continue without VIN" : "Continue"}
              </button>
            </div>
          </>
        ) : (
          <FileStep key={kind + id} vehicle={vehicle} input={input} back={() => change({ step: 2 })} />
        )}
      </div>
    </section>
  );
}
function FileStep({
  vehicle,
  input,
  back,
}: {
  vehicle: VehicleFields;
  input: Omit<UploadRequest, "file">;
  back: () => void;
}) {
  const { db, staff } = useWorkspace(),
    { busy, run } = useTask(),
    { change } = useFlow();
  const field = useRef<HTMLInputElement>(null),
    version = useRef(0);
  const [file, pick] = useState<File>(),
    [pages, count] = useState(0),
    [error, fail] = useState(""),
    [over, drag] = useState(false),
    [out, set] = useState<UploadResult>();
  const [last, remember, clear] = useDraft(
    "upload.file." + input.warrantyKind + (input.vehicleId || label(vehicle)),
    "",
  );
  async function validateFile(f: File) {
    if (!f || busy) return;
    const token = ++version.current;
    count(0);
    fail("");
    pick(undefined);
    clear();
    if (!f.size || !f.name.toLowerCase().endsWith(".pdf") || (f.type && f.type !== "application/pdf"))
      return fail("Choose a valid, non-empty PDF file.");
    if (f.size > 50 * 1024 * 1024) return fail("This file is too large. Choose a PDF up to 50 MB.");
    pick(f);
    try {
      const task = await openPdf(await f.arrayBuffer());
      try {
        const pdf = await task.promise;
        if (token === version.current) {
          count(pdf.numPages);
          remember(f.name);
        }
      } finally {
        void task.destroy();
      }
    } catch {
      if (token === version.current) {
        fail("We couldn't read this PDF. Choose a readable, unlocked file.");
        pick(undefined);
      }
    }
  }
  const [doc, updateDoc] = useState<Warranty>();
  const [pollError, showPollError] = useState("");
  const [retry, again] = useState(0);
  const documentId = out && "documentId" in out ? out.documentId : null;
  useEffect(() => {
    if (!documentId) return;
    let cancelled = false,
      timer: number;
    const poll = async () => {
      try {
        const next = normalizeDocument(await warrantiesApi.document(documentId));
        if (cancelled) return;
        showPollError("");
        updateDoc(next);
        if (reading(next)) timer = window.setTimeout(poll, 5000);
      } catch (e) {
        if (!cancelled) showPollError(apiMessage(e));
      }
    };
    void poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [documentId, retry]);
  function submit() {
    if (!file || !pages) return;
    fail("");
    run(async () => {
      try {
        const result = await warrantiesApi.upload({ ...input, file });
        clear();
        set(result);
      } catch (e) {
        const conflict = isAxiosError<Conflict>(e) && e.response?.status === 409 ? e.response.data : null;
        if (
          conflict &&
          ["already_on_platform", "already_uploaded_by_you", "already_rejected"].includes(conflict.code)
        )
          set(conflict);
        else fail(apiMessage(e));
      }
    });
  }
  if (out && "documentId" in out) {
    return (
      <div className="wa-panel wa-stack wa-result">
        <CheckCircle2 className="wa-good" size={32} />
        <h2>Uploaded to {label(vehicle)}</h2>
        <p>{out.filename}</p>
        <div role="status">
          {pollError ? (
            <div role="alert">
              {pollError}{" "}
              <button className="wa-link" onClick={() => again((x) => x + 1)}>
                Try again
              </button>
            </div>
          ) : doc ? (
            <Status doc={doc} />
          ) : (
            <Busy />
          )}
        </div>
        <VinMismatchWarning mismatch={doc?.vinMismatch ?? out.vinMismatch} />
        <p>{out.message}</p>
        {out.warnings?.includes("no_vin") && (
          <div className="wa-question">
            No VIN yet. Add it so we can match this plan to your {vehicle.assetType}.{" "}
            {!staff && (
              <To className="wa-link" to={"vehicles/" + out.vehicleId + "/edit"}>
                Add VIN
              </To>
            )}
          </div>
        )}
        <div className="wa-actions">
          {doc?.usable && (
            <To
              className="wa-btn primary"
              to={
                "defects/new?step=2&" +
                (staff || !out.vehicleId ? "documentId=" + doc.documentId : "vehicleId=" + out.vehicleId)
              }
            >
              Report a defect for this {vehicle.assetType}
            </To>
          )}
          <To className="wa-btn" to={(staff ? "documents/" : "warranties/") + out.documentId}>
            View warranty
          </To>
        </div>
      </div>
    );
  }
  if (out && "code" in out) {
    const match = out.existing,
      doc = match?.documentId && match,
      rejected = out.code === "already_rejected",
      own = out.code === "already_uploaded_by_you";
    return (
      <section className="wa-panel wa-stack wa-result">
        {rejected ? <CircleX size={32} className="wa-delete" /> : <Info size={32} className="wa-blue" />}
        <h2>{out.message}</h2>
        <div className="wa-line">
          <FileText size={17} />
          {match && (match.make || match.model || match.years || match.year)
            ? label(match)
            : "Existing warranty"}
        </div>
        {rejected ? (
          <div className="wa-stack tight">
            <div>
              Think this is a mistake?{" "}
              <Support context={file.name + " was rejected. Could you check why?"} id={match?.documentId} />
            </div>
            <button
              className="wa-btn"
              onClick={() => {
                set(undefined);
                pick(undefined);
                clear();
              }}
            >
              Choose a different PDF
            </button>
          </div>
        ) : own ? (
          <To
            className="wa-btn primary"
            to={(staff ? "documents" : "warranties") + (doc ? "/" + doc.documentId : "")}
          >
            View in {staff ? "Documents" : "My Warranties"}
          </To>
        ) : (
          <>
            {doc && (
              <>
                <div className="wa-actions">
                  <To className="wa-btn primary" to={"defects/new?step=2&documentId=" + doc.documentId}>
                    Use for a defect
                  </To>
                  <To className="wa-link" to={"library/" + doc.documentId}>
                    View it
                  </To>
                  <ViewPdf doc={doc} />
                  <PinButton id={doc.documentId} prompt />
                </div>
                {db.pinIds.length >= pinLimit && <p className="wa-limit">{pinError}</p>}
              </>
            )}
          </>
        )}
        <button
          className="wa-link"
          onClick={() => {
            change({ step: 1, kind: "", vehicleId: "" });
            clear();
          }}
        >
          Upload another warranty
        </button>
      </section>
    );
  }
  return (
    <>
      <div className="wa-panel wa-stack">
        <div className="wa-row">
          <KindBadge kind={input.warrantyKind} />
          <div>
            {label(vehicle)}
            {vehicle.vin && " · VIN " + vinEnd(vehicle.vin)} ·{" "}
            <button className="wa-link" disabled={busy} onClick={back}>
              Change
            </button>
          </div>
        </div>
        <div
          className={"wa-drop" + (over ? " over" : "")}
          onDragOver={(e) => {
            e.preventDefault();
            drag(true);
          }}
          onDragLeave={() => drag(false)}
          onDrop={(e) => {
            e.preventDefault();
            drag(false);
            void validateFile(e.dataTransfer.files[0]);
          }}
        >
          {error ? (
            <>
              <TriangleAlert size={34} />
              <h2>We couldn't upload this file</h2>
              <div role="alert">{error}</div>
              {/large/.test(error) && <small>Split the PDF or scan in black and white.</small>}
            </>
          ) : file ? (
            <>
              <FileText size={35} />
              <h2>{file.name}</h2>
              <small>
                {file.size > 1048576
                  ? (file.size / 1048576).toFixed(1) + " MB"
                  : Math.ceil(file.size / 1024) + " KB"}{" "}
                · {pages ? pages + (pages === 1 ? " page" : " pages") : "Reading…"}
              </small>
            </>
          ) : (
            <>
              <CloudUpload size={34} />
              <h2 className="wa-drag">Drop your warranty PDF here</h2>
              <small>{last ? "Choose " + last + " again to continue." : "PDF up to 50 MB"}</small>
            </>
          )}
          <input
            type="file"
            hidden
            ref={field}
            accept=".pdf,application/pdf"
            aria-label="Warranty PDF"
            onChange={(e) => {
              void validateFile(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <button type="button" disabled={busy} className="wa-btn" onClick={() => field.current.click()}>
            {file && !error ? "Choose a different PDF" : "Choose a PDF"}
          </button>
        </div>
        <div className="wa-footer">
          <button className="wa-btn" disabled={busy} onClick={back}>
            Back
          </button>
          <button className="wa-btn primary" disabled={busy || !file || !pages} onClick={() => submit()}>
            {busy ? <Busy /> : <CloudUpload size={17} />}Upload PDF
          </button>
        </div>
      </div>
    </>
  );
}
