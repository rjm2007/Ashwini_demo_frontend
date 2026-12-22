"use client";
import { ViewPdf } from "./Pdf";
import { useState, useRef } from "react";
import {
  Truck,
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
  priorUpload,
  availability,
  mine,
  label,
  modelYears,
  rangeError,
  vinEnd,
  upload,
  saveUpload,
  sampleUploadFile,
  uploadExamples,
  sameModel,
  pinError,
  pinLimit,
  type VehicleFields,
  type UploadRequest,
  type UploadResult,
  type Kind,
  type Example,
} from "@/mocks/regularExtended";
import { Head, KindBadge, Steps, Busy, To, Support, PinButton, Status, SearchBox } from "./ui";
import { useFlow, useTask, useDraft, usePreview, DemoSlot } from "./store";
import { VehicleTile } from "./Vehicles";
import {
  initial,
  validate,
  ModelFields,
  ModelYears,
  Vin,
  DateField,
  dateError,
  type YearDraft,
} from "./Fields";
import { openPdf } from "./Pdf";

export function Upload() {
  const { db, staff, role } = usePreview(),
    { params, change } = useFlow();
  const kind: Kind = !staff && params.get("kind") === "extended" ? "extended" : "regular",
    extended = kind === "extended";
  const id = staff ? "new" : params.get("vehicleId") || "",
    selected = db.vehicles.find((v) => !staff && v.id === id);
  const [data, set] = useDraft<VehicleFields>("upload.vehicle", initial);
  const [range, saveRange, clearRange] = useDraft<(YearDraft & { vehicleId: string }) | null>(
    "upload.range",
    null,
  );
  const setRange = (value: YearDraft) => saveRange({ ...value, vehicleId: id });
  const [plans, dates] = useDraft<Record<string, string>>("upload.dates", {});
  const [vins, setVins] = useDraft<Record<string, string>>("upload.vins", {});
  const plan = plans[id] || "",
    vehicle = selected ? { ...selected, vin: selected.vin || vins[id] } : data;
  const [show, errors] = useState(false),
    [warning, warn] = useState(false),
    [q, search] = useState("");
  const values = validate({
    ...vehicle,
    purchaseDate: extended ? plan : "",
    vin: extended ? vehicle.vin : "",
  });
  const multiple = !extended && range?.vehicleId === id;
  if (extended && vehicle.vin && db.vehicles.some((v) => v.id !== id && v.vin === vehicle.vin))
    values.vin = "This VIN is already saved. Choose the matching vehicle from My Vehicles.";
  const firstYear = multiple && selected ? range.year : vehicle.year;
  const yearTo = multiple ? range.yearTo : null;
  if (multiple) {
    values.range = rangeError(firstYear, yearTo) || (!firstYear ? "Choose the first model year." : "");
    if (
      !values.range &&
      selected?.year &&
      (firstYear > selected.year || (yearTo ?? firstYear) < selected.year)
    )
      values.range = "Include your vehicle's model year (" + selected.year + ") in this range.";
  }
  const step =
    params.get("step") === "3" && (selected || id === "new") && !Object.values(values).some(Boolean)
      ? 3
      : ["2", "3"].includes(params.get("step"))
        ? 2
        : staff
          ? 2
          : 1;
  const title = ["What kind of warranty?", "Which vehicle?", "Choose a PDF"][step - 1];
  function patch(p: Partial<VehicleFields>) {
    set({ ...data, ...p });
    warn(false);
  }
  function choose(vehicleId: string) {
    clearRange();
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
    ...(multiple && { year: firstYear, yearTo: yearTo ?? undefined }),
    ...(extended ? { vin: vehicle.vin || undefined, purchaseDate: plan || undefined } : {}),
  };
  const list = db.vehicles.filter((v) =>
    [label(v), v.nickname, v.vin?.slice(-6)].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const booklet =
    step === 2 && !extended && firstYear && !values.range
      ? availability(db, role, { ...vehicle, ...modelYears(firstYear, yearTo) }).documents.find(
          (d) => d.documentId && !d.status,
        )
      : null;
  return (
    <section className="wa-narrow">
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
                      clearRange();
                      change({ kind: k, step: 2 });
                    }}
                  >
                    <span>
                      <Icon size={28} />
                    </span>
                    <h2>{k === "regular" ? "Regular" : "Extended"}</h2>
                    <p>
                      {k === "regular"
                        ? "The maker's warranty, same for every truck of this model."
                        : "Extra cover you bought for one truck. Stays private."}
                    </p>
                  </button>
                );
              })}
            </div>
            <details className="wa-panel">
              <summary>Not sure?</summary>
              <p>
                If the maker includes it with every vehicle of this model, choose Regular. If you paid for
                extra protection on one vehicle, choose Extended. Extended plans stay private.
              </p>
            </details>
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
            {(id === "new" || selected) && (
              <div className="wa-panel wa-stack">
                {id === "new" ? (
                  <ModelFields
                    value={data}
                    patch={patch}
                    errors={show ? values : {}}
                    range={multiple ? { yearTo, change: (end) => setRange({ yearTo: end }) } : undefined}
                  />
                ) : (
                  <div className="wa-row">
                    <strong>
                      {extended ? "Plan details" : "Model year · " + (vehicle.year || "Missing")}
                    </strong>
                    <To className="wa-link" to={"vehicles/" + id + "/edit?from=upload&kind=" + kind}>
                      Edit vehicle
                    </To>
                  </div>
                )}
                {selected && !selected.year && (
                  <small className="wa-error">Add the vehicle's year before continuing.</small>
                )}
                {!extended && (
                  <>
                    {multiple && selected && (
                      <ModelYears
                        value={{ year: firstYear, yearTo }}
                        change={setRange}
                        error={show ? values.range : ""}
                      />
                    )}
                    <button
                      type="button"
                      className="wa-link"
                      aria-expanded={multiple}
                      onClick={() => (multiple ? clearRange() : setRange({ year: vehicle.year }))}
                    >
                      {multiple ? "Use a single model year" : "This warranty covers several model years"}
                    </button>
                    {booklet && (
                      <div className="wa-note-box">
                        <Info size={17} />
                        <div>
                          Already in the library ·{" "}
                          <To className="wa-link" to={"library/" + booklet.documentId}>
                            {label(booklet)}
                          </To>
                        </div>
                      </div>
                    )}
                  </>
                )}
                {extended && (
                  <div className="wa-fields">
                    <Vin
                      value={vehicle.vin}
                      readOnly={!!selected?.vin}
                      onChange={(vin) => {
                        if (selected) setVins({ ...vins, [id]: vin });
                        else patch({ vin });
                        warn(false);
                      }}
                      error={show ? values.vin : ""}
                    />
                    <DateField
                      plan
                      value={plan}
                      onChange={(s) => {
                        dates({ ...plans, [id]: s });
                        warn(false);
                      }}
                      error={show ? dateError(plan) : ""}
                    />
                  </div>
                )}
              </div>
            )}
            {warning && (
              <div className="wa-warning" role="alert">
                <TriangleAlert size={18} />
                Without a VIN we can't tie this warranty to your truck. Upload anyway?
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
          <FileStep
            key={kind + id}
            vehicle={{ ...vehicle, ...modelYears(firstYear, yearTo) }}
            input={input}
            back={() => change({ step: 2 })}
          />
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
  const { db, setDb, role, closeDemo, staff } = usePreview(),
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
    fail("");
    count(0);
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
  function submit(example?: Example) {
    if (busy) return;
    closeDemo();
    fail("");
    const f = file || sampleUploadFile();
    pick(f);
    if (!file) count(1);
    const body = { ...input, file: f };
    run(() => {
      const prior =
        example === "already_uploaded_by_you" &&
        !db.documents.some((d) => mine(d, role) && d.originalFilename === f.name)
          ? priorUpload(role, body, vehicle)
          : null;
      if (prior) setDb((prev) => ({ ...prev, documents: [prior, ...prev.documents] }));
      const result = upload(prior ? { ...db, documents: [prior, ...db.documents] } : db, role, body, example);
      if (!("code" in result || "documentId" in result)) {
        fail(result.message);
        return;
      }
      if ("documentId" in result) {
        setDb((prev) => saveUpload(prev, role, body, result, example));
        clear();
      }
      set(result);
    });
  }
  if (out && "documentId" in out) {
    const doc = db.documents.find((d) => d.documentId === out.documentId);
    return (
      <div className="wa-panel wa-stack wa-result">
        <CheckCircle2 className="wa-good" size={32} />
        <h2>{label(doc)}</h2>
        <p>{out.filename}</p>
        <div role="status">
          <Status doc={doc} />
        </div>
        <p>{out.message}</p>
        {doc.usable && input.warrantyKind === "regular" && label(doc) !== label(vehicle) && (
          <p>The PDF lists model years {doc.years}. We updated the warranty to match.</p>
        )}
        {out.warnings.includes("no_vin") && (
          <div className="wa-question">
            No VIN yet. Add it so we can match this plan to your truck.{" "}
            {!staff && (
              <To className="wa-link" to={"vehicles/" + out.vehicleId + "/edit"}>
                Add VIN
              </To>
            )}
          </div>
        )}
        <div className="wa-actions">
          {doc.usable && (
            <To
              className="wa-btn primary"
              to={
                "defects/new?step=2&" +
                (staff ? "documentId=" + doc.documentId : "vehicleId=" + out.vehicleId)
              }
            >
              Report a defect for this {vehicle.assetType}
            </To>
          )}
          <To className="wa-btn" to={(staff ? "documents/" : "warranties/") + doc.documentId}>
            View warranty
          </To>
        </div>
      </div>
    );
  }
  if (out && "code" in out) {
    const match = out.existing,
      doc = match?.documentId && db.documents.find((d) => d.documentId === match.documentId),
      rejected = out.code === "already_rejected",
      own = out.code === "already_uploaded_by_you";
    return (
      <section className="wa-panel wa-stack wa-result">
        {rejected ? <CircleX size={32} className="wa-delete" /> : <Info size={32} className="wa-blue" />}
        <h2>{out.message}</h2>
        <div className="wa-line">
          <FileText size={17} />
          {file.name}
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
            {match && (
              <p>
                {!sameModel(match, vehicle)
                  ? "This exact file is already in the Warranty Library as " + label(match) + "."
                  : label(match) + " · From the Warranty Library · reviewed ✓"}
              </p>
            )}
            {doc && (
              <>
                <div className="wa-actions">
                  <To className="wa-btn primary" to={"library/" + doc.documentId}>
                    View it
                  </To>
                  <To className="wa-btn" to={"defects/new?step=2&documentId=" + doc.documentId}>
                    Use for a defect
                  </To>
                  <ViewPdf doc={doc} />
                  <PinButton id={doc.documentId} prompt />
                </div>
                {db.pins[role].length >= pinLimit && <p className="wa-limit">{pinError}</p>}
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
      <DemoSlot>
        <div className="wa-stack tight">
          <strong>Upload outcomes</strong>
          <div className="wa-actions">
            {(Object.keys(uploadExamples) as Example[])
              .filter(
                (k) =>
                  input.warrantyKind === "regular" ||
                  !["detected", "already_on_platform", "exact", "unlinked"].includes(k),
              )
              .map((k) => (
                <button key={k} className="wa-btn" disabled={busy} onClick={() => submit(k)}>
                  Simulate: {uploadExamples[k]}
                </button>
              ))}
          </div>
        </div>
      </DemoSlot>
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
          <button
            className="wa-btn primary"
            disabled={busy || !file || !pages || !!error}
            onClick={() => submit()}
          >
            {busy ? <Busy /> : <CloudUpload size={17} />}Upload PDF
          </button>
        </div>
      </div>
    </>
  );
}
