"use client";
import { ViewPdf } from "./Pdf";
import { useState, useEffect } from "react";
import { Plus, LockKeyhole, Info, Clock, RotateCw } from "lucide-react";
import { useDraft, useFlow, usePreview, useTask, DemoSlot } from "./store";
import {
  Head,
  Back,
  KindBadge,
  To,
  Steps,
  SearchBox,
  Missing,
  Busy,
  StatusChip,
  Support,
  ReadFailureActions,
} from "./ui";
import { VehicleTile } from "./Vehicles";
import { Mileage, DateField, dateError, mileageError, ErrorText } from "./Fields";
import {
  limits,
  visibleReports,
  finishReading,
  eligibleDocuments,
  coverage,
  checkDefect,
  decisions,
  docTitle,
  label,
  matches,
  formatDate,
  miles,
  exampleDefect,
  examples,
  type Report,
  type Vehicle,
  type Warranty,
  type CheckRequest,
  type CheckFailure,
  type Store,
} from "@/mocks/regularExtended";

function Source({ report: d }: { report: Report }) {
  if (d.primaryDecision === "INFORMATION_ONLY") return <>—</>;
  if (d.primaryDecision === "NOT_COVERED")
    return (
      <>
        Checked {d.checkedWarranties.length} {d.checkedWarranties.length === 1 ? "warranty" : "warranties"}
      </>
    );
  return <KindBadge kind={d.decidedBy} />;
}
export function Defects() {
  const { db, id, role } = usePreview(),
    [filter, set] = useState("");
  if (id === "new") return <Start />;
  const list = visibleReports(db, role);
  if (id) {
    const report = list.find((d) => d.id === id);
    return report ? <Result d={report} /> : <Missing page />;
  }
  const rows = list.filter((d) => !filter || label(d) === filter);
  return (
    <>
      <Head title="Defects">
        <To className="wa-btn primary" to="defects/new">
          <Plus size={17} />
          Report a defect
        </To>
      </Head>
      {list.length ? (
        <>
          <div className="wa-filters">
            <select aria-label="Filter by vehicle" value={filter} onChange={(e) => set(e.target.value)}>
              <option value="">All vehicles</option>
              {Array.from(new Set(list.map(label))).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="wa-list wa-history">
            <div className="wa-columns">
              <span>Date</span>
              <span>Vehicle</span>
              <span>Problem</span>
              <span>Result</span>
              <span>Decided by</span>
            </div>
            {rows.map((d) => (
              <To key={d.id} className="wa-columns" to={"defects/" + d.id}>
                <span>{formatDate(d.createdAt)}</span>
                <strong>{label(d)}</strong>
                <span className="wa-clamp">{d.reportedDefect}</span>
                <div className="wa-stack tight">
                  <StatusChip state={d.primaryDecision} />
                  {d.skippedNote && <small className="wa-limit">Warranty skipped</small>}
                </div>
                <span>
                  {!["NOT_COVERED", "INFORMATION_ONLY"].includes(d.primaryDecision) && (
                    <span className="wa-mobile">Decided by </span>
                  )}
                  <Source report={d} />
                </span>
              </To>
            ))}
          </div>
        </>
      ) : (
        <div className="wa-panel wa-empty">
          <h2>No defects yet</h2>
          <p>Report a defect to check your warranty coverage.</p>
        </div>
      )}
    </>
  );
}
function Start() {
  const { db, staff, role } = usePreview(),
    { params, change } = useFlow(),
    [q, set] = useState("");
  const byDoc =
    staff || !!params.get("documentId") || params.get("mode") === "warranty" || !db.vehicles.length;
  const v = !byDoc && db.vehicles.find((o) => o.id === params.get("vehicleId"));
  const choices = eligibleDocuments(db, role).flatMap(({ vehicles, ...model }) =>
      vehicles.map((v) => ({ ...model, ...v })),
    ),
    direct = byDoc && choices.find((o) => o.documentId === params.get("documentId"));
  const doc = db.documents.find((d) => direct && d.documentId === direct.documentId);
  const selected = v || doc,
    step = +params.get("step") || (selected ? 2 : 1);
  if (step === 2 && !selected) return <Missing />;
  const list = db.vehicles.filter((o) =>
    q
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((s) => [label(o), o.nickname, o.vin?.slice(-6)].join(" ").toLowerCase().includes(s)),
  );
  const found = choices
    .filter((d) => matches(d, q))
    .sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model) || b.year - a.year);
  function choose(vehicleId: string, documentId: string) {
    change({ step: 2, vehicleId, documentId });
  }
  return (
    <section className="wa-narrow">
      <Head title="Report a defect" />
      <Steps items={[byDoc ? "Choose warranty" : "Choose vehicle", "Describe problem"]} step={step - 1} />
      {step === 2 ? (
        <Describe key={(v ? v.id : doc.documentId) + params.get("edit")} v={v || null} doc={doc} />
      ) : (
        <div className="wa-stack">
          <div className="wa-row">
            <h2>{byDoc ? "Choose a warranty" : "Choose your vehicle"}</h2>
            {!staff && db.vehicles.length > 0 && (
              <button
                className="wa-link"
                onClick={() => {
                  change({ mode: byDoc ? "" : "warranty", documentId: "", vehicleId: "", step: 1 }, true);
                  set("");
                }}
              >
                {byDoc ? "Choose from My Vehicles" : "Pick a warranty instead"}
              </button>
            )}
          </div>
          {!byDoc && <p>We'll check your Extended warranty first, then the Regular one.</p>}
          <div className="wa-filters">
            <SearchBox
              value={q}
              onChange={set}
              placeholder={byDoc ? "Search make, model or year" : "Search vehicles or last 6 VIN digits"}
            />
            {!byDoc && (
              <To className="wa-link" to="vehicles/new">
                Add vehicle
              </To>
            )}
          </div>
          {byDoc ? (
            <>
              <label>
                Pick a warranty
                <select
                  value=""
                  onChange={(event) => choose("", event.target.value)}
                  disabled={!found.length}
                >
                  <option value="" disabled>
                    {found.length ? "Select a warranty" : "No matching warranties"}
                  </option>
                  {found.map((d) => {
                    return (
                      <option key={d.documentId} value={d.documentId}>
                        {label(d)} · {d.warrantyKind === "extended" ? "Extended · Private" : "Regular"}
                        {d.reviewed ? " · Warranty Library" : " · " + d.originalFilename}
                        {d.vinSuffix && " · …" + d.vinSuffix}
                      </option>
                    );
                  })}
                </select>
              </label>
              {!found.length && (
                <To to="upload" className="wa-link">
                  Upload a warranty
                </To>
              )}
            </>
          ) : (
            <>
              <div className="wa-grid two wa-picker">
                {list.map((o) => (
                  <VehicleTile v={o} key={o.id} defect select={() => choose(o.id, "")} />
                ))}
              </div>
              {!list.length && <p>No vehicles match '{q}'</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}
function Checking({ extended, regular }: { extended: boolean; regular: boolean }) {
  return (
    <section className="wa-panel wa-stack" role="status">
      <div className="wa-line">
        <Busy />
        Checking{" "}
        {extended && (
          <>
            <LockKeyhole size={16} /> Extended…
          </>
        )}
        {regular && (extended ? " then Regular…" : "Regular…")}
      </div>
      <small>This can take up to two minutes.</small>
      <div className="wa-skeleton" />
      <div className="wa-skeleton w-2/3" />
    </section>
  );
}
function CheckError({ error }: { error: CheckFailure | null }) {
  if (error?.code !== "timeout") return <ErrorText error={error?.message} />;
  return (
    <div className="wa-warning" role="alert">
      <Clock size={18} />
      <div>{error.message} Try again to get a result.</div>
    </div>
  );
}
function updateVehicle(db: Store, v: Vehicle, date: string, currentMileage: number) {
  return !v
    ? db
    : {
        ...db,
        vehicles: db.vehicles.map((o) => (o.id === v.id ? { ...o, purchaseDate: date, currentMileage } : o)),
      };
}
function Describe({ v, doc }: { v?: Vehicle; doc?: Warranty }) {
  const { db, setDb, role, person, go, closeDemo } = usePreview(),
    { params, change } = useFlow(),
    { busy, run } = useTask();
  const edit = db.reports.find((o) => o.id === params.get("edit") && o.createdBy === person.name);
  const [draft, set, clear] = useDraft("defect." + (v ? v.id : doc.documentId) + (edit?.id || ""), {
    problem: edit?.reportedDefect || "",
    date: v?.purchaseDate || doc?.purchaseDate || edit?.purchaseDate || "",
    mi: edit?.currentMileage ?? v?.currentMileage,
  });
  const [attempt, tried] = useState(false),
    [error, fail] = useState<CheckFailure | null>(null);
  const { problem, date, mi } = draft;
  const c = v && coverage(db, v, role);
  const docs = doc
    ? [doc]
    : [...c.extended, c.regular]
        .filter((d) => d?.usable)
        .map((d) => db.documents.find((o) => o.documentId === d.documentId));
  const extended = docs.some((d) => d.warrantyKind === "extended"),
    regular = docs.some((d) => d.warrantyKind === "regular");
  const order = docs.map(docTitle);
  const reading = c && [...c.extended, c.regular].find((o) => o?.processingStatus === "processing");
  useEffect(() => {
    if (!reading || docs.length) return;
    const timeout = window.setTimeout(() => setDb((prev) => finishReading(prev, reading.documentId)), 2900);
    return () => window.clearTimeout(timeout);
  }, [reading?.documentId, docs.length, setDb]);
  const needDate = !(v?.purchaseDate || doc?.purchaseDate);
  const short = problem.trim().length < limits.problemMin,
    invalid = short || problem.length > limits.problemMax || mileageError(mi, true) || dateError(date, true);
  function submit(cause?: Report["informationCause"] | "timeout") {
    closeDemo();
    tried(true);
    if (invalid || !docs.length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const body: CheckRequest = {
      reportedDefect: problem.trim(),
      currentMileage: mi,
      ...(v ? { vehicleId: v.id } : { documentId: doc.documentId, purchaseDate: date }),
    };
    run(() => {
      const result = checkDefect(updateVehicle(db, v, date, mi), role, body, edit?.id, cause);
      if ("code" in result) return fail(result);
      setDb((prev) => ({
        ...updateVehicle(prev, v, date, mi),
        reports: [result, ...prev.reports.filter((o) => o.id !== result.id)],
      }));
      clear();
      go("defects/" + result.id);
    });
  }
  if (busy) return <Checking extended={extended} regular={regular} />;
  const changeVehicle = () => change({ step: 1, edit: "" });
  if (v && !docs.length && !reading) {
    return (
      <section className="wa-panel wa-stack">
        <h2>{label(v)}</h2>
        <p>{c.message}</p>
        {c.regularStatus === "could_not_be_read" ? (
          <ReadFailureActions
            documentId={c.regular?.documentId}
            vehicleId={v.id}
            vehicle={label(v)}
            primary
          />
        ) : (
          <To to={"vehicles/" + v.id} className="wa-link self-start">
            View vehicle and warranty options
          </To>
        )}
        <button className="wa-btn self-start" onClick={changeVehicle}>
          Change vehicle
        </button>
      </section>
    );
  }
  const timedOut = error?.code === "timeout";
  return (
    <>
      <DemoSlot>
        <div className="wa-stack tight">
          <button
            className="wa-btn"
            onClick={() => {
              set({ ...draft, problem: exampleDefect });
              closeDemo();
            }}
          >
            Use a sample defect
          </button>
          <small>Fill in the required fields first.</small>
          <button className="wa-btn" disabled={!!invalid || !docs.length} onClick={() => submit("timeout")}>
            Simulate: coverage check timeout
          </button>
          {(["purchaseDate", "mileage", "mismatch"] as const).map((c) => (
            <button key={c} disabled={!!invalid || !docs.length} className="wa-btn" onClick={() => submit(c)}>
              Simulate:{" "}
              {c === "mismatch"
                ? "vehicle mismatch"
                : c === "mileage"
                  ? "missing mileage"
                  : "missing purchase date"}
            </button>
          ))}
        </div>
      </DemoSlot>
      <form
        className="wa-panel wa-stack"
        onChange={() => {
          if (error) fail(null);
        }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {timedOut && (
          <div className="wa-stack tight">
            <CheckError error={error} />
            <button type="submit" className="wa-btn primary self-start">
              <RotateCw size={16} /> Try again
            </button>
          </div>
        )}
        <div className="wa-row">
          <strong>{label(v || doc)}</strong>
          <button type="button" className="wa-link" onClick={changeVehicle}>
            {v ? "Change vehicle" : "Change warranty"}
          </button>
        </div>
        {!!docs.length ? (
          <p>
            We'll check {order[0]}
            {extended && <LockKeyhole size={14} className="inline ml-1" />}
            {order.length > 1 ? " first, then " + order.slice(1).join(", ") : ""}.
          </p>
        ) : (
          <div className="wa-note-box">
            <Busy /> {c?.message} We'll use it once it's read.
          </div>
        )}
        {reading && docs.length > 0 && (
          <small>
            The {reading.warrantyKind === "extended" ? "Extended" : "Regular"} warranty is still being read.
            It won't be included until it's ready.
          </small>
        )}
        <h2>Describe the problem</h2>
        <label>
          What happened? *
          <textarea
            rows={4}
            value={problem}
            aria-invalid={attempt && short}
            maxLength={limits.problemMax}
            placeholder="What part? What is it doing? Since when?"
            onChange={(e) => set({ ...draft, problem: e.target.value })}
          />
          {short && (
            <small className={attempt ? "wa-error" : ""}>
              Say which part and what it's doing (at least 8 characters).
            </small>
          )}
          {problem.length >= limits.problemMax - 200 && (
            <small>{problem.length.toLocaleString("en-US")} / 4,000</small>
          )}
        </label>
        <div className="wa-actions">
          {Object.entries(examples).map(([title, s]) => (
            <button
              className="wa-btn"
              key={title}
              type="button"
              onClick={() => {
                fail(null);
                set({ ...draft, problem: s });
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <div className="wa-fields">
          <Mileage
            required
            value={mi}
            onChange={(mi) => set({ ...draft, mi })}
            error={attempt ? mileageError(mi, true) : ""}
          />
          {needDate ? (
            <DateField
              required
              value={date}
              error={attempt ? dateError(date, true) : ""}
              onChange={(date) => set({ ...draft, date })}
            />
          ) : (
            <div className="wa-field">
              Purchase date<strong>{formatDate(date)}</strong>
            </div>
          )}
        </div>
        {!timedOut && <CheckError error={error} />}
        <div className="wa-footer">
          <button type="button" className="wa-btn" onClick={changeVehicle}>
            Back
          </button>
          {!timedOut && (
            <button disabled={!docs.length} className="wa-btn primary">
              Check coverage
            </button>
          )}
        </div>
      </form>
    </>
  );
}
// Simulate a reader finishing between checks, including retries with corrected vehicle details.
function afterReading(state: Store, report: Report) {
  return report.skippedWarranties.reduce(
    (current, w) => (w.reason === "still_being_read" ? finishReading(current, w.documentId) : current),
    state,
  );
}
function MoreInfo({ d }: { d: Report }) {
  const { db, role, setDb } = usePreview(),
    { busy, run } = useTask(),
    [attempt, tried] = useState(false),
    [error, fail] = useState<CheckFailure | null>(null);
  const [date, set] = useState(d.informationCause === "purchaseDate" ? "" : d.purchaseDate || ""),
    [mi, update] = useState(d.informationCause === "mileage" ? undefined : d.currentMileage);
  const v = db.vehicles.find((o) => o.id === d.vehicleId);
  if (d.informationCause === "mismatch")
    return (
      <>
        <p>
          This problem doesn't seem to match a {d.make} {d.model}. Check the vehicle or describe it again.
        </p>
        <To
          className="wa-btn primary self-start"
          to={"defects/new?step=2&edit=" + d.id + (v ? "&vehicleId=" + v.id : "&documentId=" + d.documentId)}
        >
          Edit description
        </To>
      </>
    );
  if (busy)
    return (
      <Checking
        extended={d.checkedWarranties.some((w) => w.warrantyKind === "extended")}
        regular={d.expectedRegular}
      />
    );
  return (
    <form
      noValidate
      className="wa-stack"
      onSubmit={(e) => {
        e.preventDefault();
        tried(true);
        if (dateError(date, true) || mileageError(mi, true)) return;
        run(() => {
          const result = checkDefect(
            updateVehicle(afterReading(db, d), v, date, mi),
            role,
            {
              reportedDefect: d.reportedDefect,
              currentMileage: mi,
              ...(v ? { vehicleId: v.id } : { documentId: d.documentId, purchaseDate: date }),
            },
            d.id,
          );
          if ("code" in result) return fail(result);
          setDb((prev) => ({
            ...updateVehicle(afterReading(prev, d), v, date, mi),
            reports: prev.reports.map((o) => (o.id === d.id ? result : o)),
          }));
        });
      }}
    >
      <p>Add the purchase date and mileage to check this.</p>
      <div className="wa-fields">
        <DateField required value={date} onChange={set} error={attempt ? dateError(date, true) : ""} />
        <Mileage required value={mi} onChange={update} error={attempt ? mileageError(mi, true) : ""} />
      </div>
      <CheckError error={error} />
      <button className="wa-btn primary self-start">
        {error?.code === "timeout" ? "Try again" : "Check again"}
      </button>
    </form>
  );
}
function Result({ d }: { d: Report }) {
  const { db, role, setDb } = usePreview(),
    decision = d.primaryDecision,
    info = decision === "INFORMATION_ONLY";
  const winner = d.checkedWarranties.find((w) => w.documentId === d.documentId),
    doc = db.documents.find((o) => o.documentId === d.documentId);
  const waiting = d.skippedWarranties.filter((w) => w.reason === "still_being_read");
  const { busy, run } = useTask(),
    [error, fail] = useState<CheckFailure | null>(null);
  const retry = () =>
    run(() => {
      const result = checkDefect(
        afterReading(db, d),
        role,
        { vehicleId: d.vehicleId, currentMileage: d.currentMileage, reportedDefect: d.reportedDefect },
        d.id,
      );
      if ("code" in result) return fail(result);
      setDb((prev) => ({
        ...afterReading(prev, d),
        reports: prev.reports.map((o) => (o.id === d.id ? result : o)),
      }));
      fail(null);
      window.scrollTo(0, 0);
    });
  if (busy)
    return (
      <Checking
        extended={[...d.checkedWarranties, ...waiting].some((w) => w.warrantyKind === "extended")}
        regular={d.expectedRegular}
      />
    );
  return (
    <section className="wa-narrow">
      <Back to="defects">All defects</Back>
      <div className="wa-panel wa-stack">
        <div className="wa-row">
          <h1>
            <StatusChip state={decision}>{decisions[decision]}</StatusChip>
          </h1>
          {!info && (
            <div className="wa-line">
              {decision !== "NOT_COVERED" && "Decided by: "}
              <Source report={d} />
            </div>
          )}
        </div>
        {decision === "POSSIBLY_COVERED" && <strong>{winner?.message || d.reason}</strong>}
        <div>
          <h3>{label(d)}</h3>
          <small>
            {d.informationCause !== "mileage" && miles(d.currentMileage) + " · "}checked{" "}
            {formatDate(d.createdAt)}
          </small>
        </div>
        <p>{d.reportedDefect}</p>
        {d.skippedNote && (
          <div className="wa-warning wa-skipped" role="status">
            <Info size={18} />
            <div>{d.skippedNote}</div>
            {!!waiting.length &&
              d.informationCause !== "mileage" &&
              d.informationCause !== "purchaseDate" && (
                <button className="wa-btn" disabled={busy} onClick={retry}>
                  {error?.code === "timeout" ? "Try again" : "Check again"}
                </button>
              )}
            {!waiting.length && (
              <To className="wa-btn" to="warranties">
                My Warranties
              </To>
            )}
          </div>
        )}
        <CheckError error={error} />
        {d.checkedWarranties.some((w) => w.reviewed === false) && (
          <div className="wa-warning">
            <Info size={17} />
            We checked your own Regular upload. Our team hasn't reviewed it yet.
          </div>
        )}
        {!!d.checkedWarranties.length && (
          <div className="wa-checked">
            <strong>Checked</strong>
            {d.checkedWarranties.map((w) => (
              <div className="wa-line" key={w.documentId}>
                {w.warrantyKind === "extended" ? <KindBadge kind="extended" /> : "Regular"}
                <StatusChip state={w.decision} />
              </div>
            ))}
          </div>
        )}
        {info ? (
          <MoreInfo d={d} />
        ) : (
          <>
            {d.checkedWarranties.map((w) => {
              const c = w.clause,
                source = db.documents.find((o) => o.documentId === w.documentId);
              if (!source) return null;
              if (!c) return w.message ? <p key={w.documentId}>{w.message}</p> : null;
              const section = w === winner && d.primaryCoverageId;
              return (
                <div key={w.documentId} className="wa-evidence wa-stack tight">
                  {w !== winner && (
                    <h3>
                      {w.decision === "NOT_COVERED"
                        ? "Why " +
                          (w.warrantyKind === "regular" ? "Regular" : "Extended") +
                          " didn't cover it"
                        : c.heading}
                    </h3>
                  )}
                  <small>
                    {[docTitle(source), section || c.heading, c.page && "page " + c.page]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  {c.quote && <blockquote>“{c.quote}”</blockquote>}
                  {w.message && (w !== winner || decision !== "POSSIBLY_COVERED") && <p>{w.message}</p>}
                  {c.explanation && c.explanation !== w.message && <p>{c.explanation}</p>}
                  {(c.coverageEndsOn || c.mileageLimit != null) && (
                    <small>
                      {[
                        c.coverageEndsOn && "Coverage ends " + formatDate(c.coverageEndsOn),
                        c.mileageLimit != null && miles(c.mileageLimit) + " limit",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  )}
                  {c.quote && (
                    <ViewPdf doc={source} quote={c.quote} className="wa-link">
                      View in PDF
                    </ViewPdf>
                  )}
                </div>
              );
            })}
            <div className="wa-stack tight">
              <h3>What to do next</h3>
              {decision === "COVERED" ? (
                <>
                  <p>Take this to your dealer or provider and show them this page.</p>
                  <button className="wa-btn primary self-start" onClick={() => window.print()}>
                    Download summary
                  </button>
                </>
              ) : decision === "POSSIBLY_COVERED" ? (
                <p>Ask your dealer to inspect it.</p>
              ) : (
                <div>
                  Think this is wrong?{" "}
                  <Support
                    id={doc?.documentId}
                    context={
                      (doc?.warrantyKind === "extended"
                        ? "My private plan"
                        : doc?.originalFilename || "My warranty") +
                      " · " +
                      label(d) +
                      " — I disagree with the result for: " +
                      d.reportedDefect
                    }
                  />
                </div>
              )}
            </div>
          </>
        )}
        <div className="wa-footer">
          <To className="wa-btn" to="defects/new">
            Report another defect
          </To>
        </div>
      </div>
    </section>
  );
}
