"use client";
import { ViewPdf } from "./Pdf";
import { useState } from "react";
import MicButton from "@/components/MicButton";
import ClauseQuote from "@/components/evidence/ClauseQuote";
import AnswerMarkdown from "@/components/chat/AnswerMarkdown";
import { apiMessage, inServiceApiError, warrantiesApi } from "@/lib/api";
import { isAxiosError } from "axios";
import { Plus, Printer, ChevronRight, LockKeyhole, Info, Clock, RotateCw } from "lucide-react";
import { useDraft, useFlow, useWorkspace, useTask, useListFilter } from "./store";
import {
  AssetLabel,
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
import { PlanVinWarning, VehicleTile } from "./Vehicles";
import { Mileage, DateField, OwnershipFields, dateError, mileageError, ErrorText } from "./Fields";
import {
  limits,
  inServiceDateError,
  reading as isReading,
  decisions,
  possibleCoverageHint,
  checkSummary,
  hasCitation,
  isNotListed,
  notListedHeading,
  answerText,
  label,
  matches,
  matchesVehicle,
  matchingVehicle,
  vinEnd,
  formatDate,
  miles,
  examples,
  type Checked,
  type Report,
  type Vehicle,
  type Ownership,
  type EligibleWarranty,
  type CheckRequest,
  type CheckFailure,
} from "@/lib/warranty";

function Source({ report: d }: { report: Report }) {
  if (!d.decidedBy || d.primaryDecision === "INFORMATION_ONLY") return <>—</>;
  if (d.primaryDecision === "NOT_COVERED")
    return (
      <>
        Checked {d.checkedWarranties.length} {d.checkedWarranties.length === 1 ? "warranty" : "warranties"}
      </>
    );
  return <KindBadge kind={d.decidedBy} />;
}
export function Defects() {
  const { db, id, role } = useWorkspace(),
    [filter, set] = useListFilter<string>("vehicle", ""),
    [q, search] = useListFilter<string>("q", ""),
    [decision, choose] = useListFilter<string>("result", ""),
    [limit, more] = useListFilter<number>("limit", 24);
  if (id === "new") return <Start />;
  const list = db.reports;
  if (id) {
    const report = list.find((d) => d.id === id);
    return report ? <Result d={report} /> : <Missing page />;
  }
  const rows = list.filter(
    (d) =>
      (!filter || label(d) === filter) &&
      (!decision || d.primaryDecision === decision) &&
      [label(d), d.reportedDefect].join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <Head title={role === "admin" ? "My defect checks" : "Defects"}>
        <To className="wa-btn primary" to="defects/new">
          <Plus size={17} />
          Report a defect
        </To>
      </Head>
      {list.length ? (
        <>
          <div className="wa-filters wa-defect-filter" onChange={() => more(24)}>
            <SearchBox value={q} onChange={search} placeholder="Search vehicles or problems" />
            <select aria-label="Filter by vehicle" value={filter} onChange={(e) => set(e.target.value)}>
              <option value="">All vehicles</option>
              {Array.from(new Set(list.map(label))).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Filter by result" value={decision} onChange={(e) => choose(e.target.value)}>
              <option value="">All results</option>
              {Object.entries(decisions).map(([code, text]) => (
                <option key={code} value={code}>
                  {text}
                </option>
              ))}
            </select>
          </div>
          <div className="wa-row mb-4">
            <span className="wa-tally">
              {rows.length} {rows.length === 1 ? "check" : "checks"}
            </span>
            {(q || decision || filter) && (
              <button
                className="wa-link"
                onClick={() => {
                  search("");
                  choose("");
                  set("");
                  more(24);
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="wa-list wa-history">
            <div className="wa-columns">
              <span>Date</span>
              <span>Vehicle</span>
              <span>Problem</span>
              <span>Result</span>
              <span>Decided by</span>
            </div>
            {rows.slice(0, limit).map((d) => (
              <To key={d.id} className="wa-columns" to={"defects/" + d.id}>
                <span>{formatDate(d.createdAt)}</span>
                <strong>{label(d)}</strong>
                <span className="wa-clamp">{d.reportedDefect}</span>
                <div className="wa-stack tight">
                  <StatusChip state={d.primaryDecision} />
                  {(d.skippedNote || d.skippedWarranties.length > 0) && (
                    <small className="wa-limit">Warranty skipped</small>
                  )}
                </div>
                <span>
                  {d.decidedBy && !["NOT_COVERED", "INFORMATION_ONLY"].includes(d.primaryDecision) && (
                    <span className="wa-mobile">Decided by </span>
                  )}
                  <Source report={d} />
                </span>
              </To>
            ))}
            {!rows.length && <p className="wa-empty">No checks match these filters.</p>}
          </div>
          {rows.length > limit && (
            <div className="wa-more">
              <button className="wa-btn" onClick={() => more(limit + 24)}>
                Show more checks
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="wa-panel wa-empty">
          <h2>{role === "admin" ? "You haven’t checked a defect yet" : "No defects yet"}</h2>
          <p>Report a defect to check your warranty coverage.</p>
        </div>
      )}
    </>
  );
}
function warrantySource(d: EligibleWarranty) {
  if (d.reviewed && d.warrantyKind === "regular") return "Warranty Library · Reviewed by our team";
  return ["Your upload", d.yours && d.vinSuffix && "VIN " + vinEnd(d.vinSuffix), d.yours && d.originalFilename]
    .filter(Boolean)
    .join(" · ");
}
function Start() {
  const { db, staff } = useWorkspace(),
    { params, change } = useFlow(),
    [q, set] = useState(""),
    [limit, more] = useState(20);
  const byDoc = staff || !!params.get("documentId") || params.get("mode") === "warranty" || !db.vehicles.length;
  const v = !byDoc && db.vehicles.find((o) => o.id === params.get("vehicleId"));
  const choices = db.eligible,
    direct = byDoc && choices.find((o) => o.documentId === params.get("documentId"));
  const doc = direct || undefined;
  const selected = v || doc,
    step = +params.get("step") || (selected ? 2 : 1);
  if (step === 2 && !selected) return <Missing />;
  const list = db.vehicles.filter((o) => matchesVehicle(o, q));
  const found = choices
    .filter((d) => matches(d, q, d.assetType, d.yours ? d.vinSuffix : "", d.yours ? d.originalFilename : ""))
    .sort(
      (a, b) =>
        a.make.localeCompare(b.make) ||
        Number(b.reviewed === true) - Number(a.reviewed === true) ||
        a.model.localeCompare(b.model) ||
        (b.year || 0) - (a.year || 0),
    );
  function choose(vehicleId: string, documentId: string) {
    change({ step: 2, vehicleId, documentId });
  }
  return (
    <section className="wa-narrow wa-new-check">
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
                {byDoc ? "My Vehicles" : "Choose by warranty"}
              </button>
            )}
          </div>
          <div className="wa-filters">
            <SearchBox
              value={q}
              onChange={(s) => {
                set(s);
                more(20);
              }}
              placeholder={byDoc ? "Search make, model or year" : "Search vehicles or VIN endings"}
            />
            {!byDoc && (
              <To className="wa-link" to="vehicles/new">
                Add vehicle
              </To>
            )}
          </div>
          {byDoc ? (
            <>
              {found.length > 0 && (
                <span role="status" className="wa-tally">
                  {found.length} {found.length === 1 ? "warranty" : "warranties"}
                </span>
              )}
              <div className="wa-choices">
                {found.slice(0, limit).map((d) => (
                  <button key={d.documentId} onClick={() => choose("", d.documentId)}>
                    <span className="wa-choice-model">
                      <strong>{label(d)}</strong>
                      <small>{warrantySource(d)}</small>
                    </span>
                    <AssetLabel asset={d.assetType} />
                    <KindBadge kind={d.warrantyKind} />
                    <ChevronRight size={16} className="ml-auto" />
                  </button>
                ))}
                {!found.length && <p>No warranties match '{q}'</p>}
              </div>
              {found.length > limit && (
                <button className="wa-btn" onClick={() => more(limit + 20)}>
                  Load more
                </button>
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
function failedCheck(error: unknown): CheckFailure {
  const serviceError = inServiceApiError(error);
  if (serviceError) return { code: "inServiceDate", message: serviceError };
  const timeout = isAxiosError(error) && (!error.response || error.response.status >= 500);
  return { code: timeout ? "timeout" : "no_usable_warranty", message: apiMessage(error) };
}
function checkDates(v: Vehicle | undefined, ownership: Ownership, date: string, plan: boolean, error: CheckFailure | null) {
  const showOwnership = !v || (v.boughtUsed && !v.inServiceDate);
  // A plan's start date is independent of the vehicle's original sale.
  const serviceError = ownership.boughtUsed
    ? inServiceDateError(ownership.inServiceDate, plan ? v?.purchaseDate : date)
    : "";
  const fieldError = showOwnership && ownership.boughtUsed && error?.code === "inServiceDate";
  return {
    showOwnership,
    // When first sale is already saved, the driver can only correct the purchase date here.
    invalidDate: dateError(date, !plan, plan) || (!showOwnership && !plan ? serviceError : ""),
    invalidServiceDate: showOwnership ? serviceError : "",
    serverError: fieldError ? error.message : "",
    formError: fieldError ? null : error,
  };
}
async function check(v: Vehicle | undefined, body: CheckRequest, ownership: Ownership, purchaseDate?: string) {
  if (!v) {
    return warrantiesApi.check({
      ...body,
      boughtUsed: !!ownership.boughtUsed,
      inServiceDate: ownership.boughtUsed ? ownership.inServiceDate || undefined : undefined,
    });
  }
  // Save missing vehicle dates together so the server can validate them as a pair.
  const purchase = !v.purchaseDate && purchaseDate;
  const firstSale = v.boughtUsed && !v.inServiceDate && ownership.inServiceDate;
  if (purchase || firstSale) {
    await warrantiesApi.saveVehicle(v.id, {
      ...(purchase ? { purchaseDate: purchase } : {}),
      ...(firstSale ? { boughtUsed: true, inServiceDate: firstSale } : {}),
    });
  }
  return warrantiesApi.check(body);
}
function Describe({ v, doc }: { v?: Vehicle; doc?: EligibleWarranty }) {
  const { db, go, staff } = useWorkspace(),
    { params, change } = useFlow(),
    { busy, run } = useTask();
  const edit = db.reports.find((o) => o.id === params.get("edit"));
  const c = v && db.warranties[v.id];
  const plans = c?.extended.filter((d) => !d.vinMismatch) ?? [];
  const singlePlan = c && !c.regular && plans.length === 1 ? plans[0] : null;
  const plan = doc?.warrantyKind === "extended" || !!singlePlan;
  const planStart = (singlePlan?.ownerPurchaseDate || singlePlan?.purchaseDate || doc?.purchaseDate)?.slice(0, 10);
  const mileageRequired = (v || doc).assetType !== "trailer";
  const matched = doc?.reviewed && !plan ? matchingVehicle(db, doc) : undefined;
  const owner = v || edit || matched;
  const [draft, set, clear] = useDraft("defect." + (v ? v.id : doc.documentId) + (edit?.id || "") + (plan ? ".plan" : ""), {
    problem: edit?.reportedDefect || "",
    date: plan
      ? planStart || edit?.purchaseDate || ""
      : (v?.purchaseDate || doc?.purchaseDate || edit?.purchaseDate || matched?.purchaseDate || "").slice(0, 10),
    mi: edit?.currentMileage ?? v?.currentMileage ?? matched?.currentMileage,
    boughtUsed: !!owner?.boughtUsed,
    inServiceDate: owner?.inServiceDate || null,
  });
  const [attempt, tried] = useState(false),
    [error, fail] = useState<CheckFailure | null>(null);
  const [dictating, setDictating] = useState(false);
  const [uninserted, setUninserted] = useState("");
  const { problem, mi } = draft;
  const date = (!plan && v?.purchaseDate) || draft.date;
  const usablePlans = plans.filter((d) => d.usable);
  const docs = doc ? [doc] : [...usablePlans, ...(c.regular?.usable ? [c.regular] : [])];
  const extended = docs.some((d) => d.warrantyKind === "extended"),
    regular = docs.some((d) => d.warrantyKind === "regular");
  const reading = c && [...c.extended, c.regular].find((o) => o && isReading(o));
  const needDate = plan || !v?.purchaseDate;
  const ownership = v ? { boughtUsed: v.boughtUsed, inServiceDate: v.inServiceDate || draft.inServiceDate } : draft;
  const { showOwnership, invalidDate, invalidServiceDate, serverError, formError } =
    checkDates(v, ownership, date, plan, error);
  const invalidMileage = mileageError(mi, mileageRequired);
  const short = problem.trim().length < limits.problemMin,
    invalid = short || problem.length > limits.problemMax || invalidMileage || invalidDate || invalidServiceDate;
  function appendSpeech(text: string) {
    const next = problem + (problem && !/\s$/.test(problem) ? " " : "") + text;
    if (next.length > limits.problemMax) {
      setUninserted(text);
      return;
    }
    setUninserted("");
    fail(null);
    set({ ...draft, problem: next });
  }
  function submit() {
    if (dictating) return;
    tried(true);
    if (invalid || !docs.length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const body: CheckRequest = {
      reportedDefect: problem.trim(),
      currentMileage: mi ?? undefined,
      ...(v ? { vehicleId: v.id, purchaseDate: plan && date ? date : undefined }
        : { documentId: doc.documentId, purchaseDate: date || undefined }),
    };
    run(async () => {
      try {
        const result = await check(v, body, ownership, plan ? undefined : date);
        clear();
        go("defects/" + result.id);
      } catch (e) {
        fail(failedCheck(e));
      }
    });
  }
  if (busy) return <Checking extended={extended} regular={regular} />;
  const changeVehicle = () => change({ step: 1, edit: "" });
  if (v && !docs.length && !reading) {
    return (
      <section className="wa-panel wa-stack">
        <h2>{label(v)}</h2>
        {c.extended.map((d) => <PlanVinWarning key={d.documentId} plan={d} />)}
        <p>{c.message}</p>
        {c.regularStatus === "could_not_be_read" ? (
          <ReadFailureActions documentId={c.regular?.documentId} vehicleId={v.id} vehicle={label(v)} primary />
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
      <form
        className="wa-panel wa-stack wa-describe"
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
            <button type="submit" className="wa-btn primary self-start" disabled={dictating}>
              <RotateCw size={16} /> Try again
            </button>
          </div>
        )}
        <div className="wa-chosen-vehicle">
          <div className="wa-row">
            <div>
              <strong>{label(v || doc)}</strong>
              {doc ? (
                <small>{warrantySource(doc)}</small>
              ) : (
                (v.nickname || v.vin) && (
                  <small>{[v.nickname, v.vin && "VIN " + vinEnd(v.vin)].filter(Boolean).join(" · ")}</small>
                )
              )}
            </div>
            <button type="button" className="wa-link" onClick={changeVehicle}>
              {doc ? "Change warranty" : "Change vehicle"}
            </button>
          </div>
          {doc ? (
            <p>
              Only this {plan ? "Extended plan" : "Regular warranty"} will be checked.{" "}
              {!staff && (
                <>To check every warranty for your {doc.assetType || "vehicle"}, start from{" "}
                  <To className="wa-link" to={matched ? "vehicles/" + matched.id : "vehicles"}>My Vehicles</To>.
                </>
              )}
            </p>
          ) : docs.length ? (
            <p>{checkSummary(usablePlans.length, regular)}</p>
          ) : (
            <div className="wa-note-box">
              <Busy /> {c?.message} We'll use it once it's read.
            </div>
          )}
          {c?.extended.map((d) => <PlanVinWarning key={d.documentId} plan={d} />)}
          {reading && docs.length > 0 && (
            <small>
              The {reading.warrantyKind === "extended" ? "Extended" : "Regular"} warranty is still being read. It
              won't be included until it's ready.
            </small>
          )}
        </div>
        <div className="wa-field">
          <label className="wa-problem-title" htmlFor="defect-problem">
            What happened? *
          </label>
          <div className="wa-voice-editor">
            <textarea
              id="defect-problem"
              rows={3}
              required
              value={problem}
              aria-invalid={attempt && short}
              aria-describedby={short ? "defect-problem-hint" : undefined}
              maxLength={limits.problemMax}
              placeholder="For example, the engine rattles on cold starts and the oil light stays on."
              onChange={(e) => set({ ...draft, problem: e.target.value })}
            />
            <MicButton onBusyChange={setDictating} onTranscribed={appendSpeech} />
          </div>
          {short && (
            <small id="defect-problem-hint" className={attempt ? "wa-error" : ""}>
              Say which part and what it's doing (at least 8 characters).
            </small>
          )}
          {problem.length >= limits.problemMax - 200 && (
            <small>{problem.length.toLocaleString("en-US")} / 4,000</small>
          )}
          {uninserted && (
            <div role="alert" className="wa-note-box">
              <div>
                This recording didn’t fit in the 4,000-character description. You can copy the parts you need.
                <p>{uninserted}</p>
                <button type="button" className="wa-link" onClick={() => setUninserted("")}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="wa-actions wa-examples">
          <small>Examples</small>
          {Object.entries(examples).map(([title, s]) => (
            <button
              className="wa-btn"
              disabled={problem.trimEnd().length + s.length + 1 > limits.problemMax || problem.endsWith(s)}
              key={title}
              type="button"
              onClick={() => {
                fail(null);
                set({ ...draft, problem: problem.trim() ? problem.trimEnd() + " " + s : s });
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <div className="wa-fields">
          <Mileage
            required={mileageRequired}
            value={mi}
            onChange={(mi) => set({ ...draft, mi })}
            error={attempt ? invalidMileage : ""}
          />
          {needDate ? (
            <DateField
              plan={plan}
              required={!plan}
              value={date}
              error={attempt ? invalidDate : ""}
              onChange={(date) => set({ ...draft, date })}
            />
          ) : (
            <div className="wa-field">
              Purchase date<strong>{formatDate(date)}</strong>
            </div>
          )}
        </div>
        {showOwnership && (
          <OwnershipFields
            savedVehicle={!!v}
            value={ownership}
            onChange={(next) => set({ ...draft, ...next })}
            error={serverError || (attempt ? invalidServiceDate : "")}
          />
        )}
        {!timedOut && <CheckError error={formError} />}
        <div className="wa-footer wa-sticky">
          <button type="button" className="wa-btn" onClick={changeVehicle}>
            Back
          </button>
          {!timedOut && (
            <button disabled={!docs.length || dictating} className="wa-btn primary">
              Check coverage
            </button>
          )}
        </div>
      </form>
    </>
  );
}
function editCheckLink(d: Report, v?: Vehicle) {
  return "defects/new?step=2&edit=" + d.id + (v ? "&vehicleId=" + v.id : "&documentId=" + d.documentId);
}
function MoreInfo({ d }: { d: Report }) {
  const { db, go, staff } = useWorkspace(),
    { busy, run } = useTask(),
    [attempt, tried] = useState(false),
    [error, fail] = useState<CheckFailure | null>(null);
  const v = db.vehicles.find((o) => o.id === d.vehicleId);
  const plan = d.decidedBy === "extended" && ![...d.checkedWarranties, ...d.skippedWarranties].some((w) => w.warrantyKind === "regular");
  const [date, set] = useState(plan ? d.purchaseDate || "" : v?.purchaseDate || (d.decidedBy === "extended" ? "" : d.purchaseDate || "")),
    [ownership, setOwnership] = useState<Ownership>(v || d),
    [mi, update] = useState(d.informationCause === "mileage" ? undefined : d.currentMileage);
  const { showOwnership, invalidDate, invalidServiceDate, serverError, formError } =
    checkDates(v, ownership, date, plan, error);
  const mileageRequired = (v?.assetType ?? d.assetType) !== "trailer";
  const invalidMileage = mileageError(mi, mileageRequired);
  if (d.informationCause === "mismatch")
    return (
      <>
        <AnswerMarkdown text={answerText(d.reason, staff) || "Check the vehicle and describe the problem again."} />
        <To className="wa-btn primary self-start" to={editCheckLink(d, v)}>
          Edit description
        </To>
      </>
    );
  if (busy)
    return (
      <Checking
        extended={d.checkedWarranties.some((w) => w.warrantyKind === "extended")}
        regular={[...d.checkedWarranties, ...d.skippedWarranties].some((w) => w.warrantyKind === "regular")}
      />
    );
  return (
    <form
      noValidate
      className="wa-stack"
      onChange={() => fail(null)}
      onSubmit={(e) => {
        e.preventDefault();
        tried(true);
        if (invalidDate || invalidMileage || invalidServiceDate) return;
        run(async () => {
          try {
            const result = await check(
              v,
              {
                reportedDefect: d.reportedDefect,
                currentMileage: mi ?? undefined,
                ...(v ? { vehicleId: v.id, purchaseDate: plan && date ? date : undefined }
                  : { documentId: d.documentId, purchaseDate: date || undefined }),
              },
              ownership,
              plan ? undefined : date,
            );
            go("defects/" + result.id);
          } catch (e) {
            fail(failedCheck(e));
          }
        });
      }}
    >
      <p>Check the details below and try again.</p>
      <div className="wa-fields">
        <DateField plan={plan} required={!plan} value={date} onChange={set} error={attempt ? invalidDate : ""} />
        <Mileage required={mileageRequired} value={mi} onChange={update} error={attempt ? invalidMileage : ""} />
      </div>
      {showOwnership && (
        <OwnershipFields
          savedVehicle={!!v}
          value={ownership}
          onChange={setOwnership}
          error={serverError || (attempt ? invalidServiceDate : "")}
        />
      )}
      <CheckError error={formError} />
      <button className="wa-btn primary self-start">
        {error?.code === "timeout" ? "Try again" : "Check again"}
      </button>
    </form>
  );
}
// Keep the original explanation accessible without repeating decorative verdicts in the summary.
function Explanation({ text, fold = false }: { text: string; fold?: boolean }) {
  if (!text) return null;
  const body = <AnswerMarkdown text={text.replace(/^(?:✅|❌|⚠️?|ℹ️?|🟡|🔴|🟢)\s*/gmu, "")} />;
  return fold ? (
    <details className="wa-reason">
      <summary>Full explanation</summary>
      {body}
    </details>
  ) : (
    body
  );
}
function WarrantyEvidence({ w, report, winner }: { w: Checked; report: Report; winner: boolean }) {
  const { staff } = useWorkspace();
  const c = w.clause;
  const source = {
    ...w,
    make: w.make || report.make,
    model: w.model || report.model,
    years: w.years || (winner ? report.years : undefined),
    year: w.year ?? report.year,
  };
  const kind = w.warrantyKind === "regular" ? "Maker's warranty" : "Extended plan";
  const title = w.title?.trim() || kind + " (" + label(source) + ")";
  const code = winner ? report.primaryCoverageId : undefined;
  const section = isNotListed(code)
    ? notListedHeading
    : answerText(c?.heading, staff) || (code && !["exclusion", "transfer"].includes(code.toLowerCase()) ? code : "");
  const explanation = answerText(c?.explanation, staff, c?.quote).replace(/\b(coverage) coverage\b/gi, "$1");
  const message = answerText(w.message || (winner ? report.reason : ""), staff, c?.quote, explanation);
  const missingFirstSale = report.boughtUsed && !report.inServiceDate && w.warrantyKind === "regular";

  return (
    <div className="wa-evidence wa-stack tight">
      <h3>{title}</h3>
      {!winner && w.decision === "NOT_COVERED" && (
        <strong>Why {w.warrantyKind === "regular" ? "Regular" : "Extended"} didn't cover it</strong>
      )}
      {c && (
        <>
          {(section || c.page > 0) && <small>{[section, c.page && "page " + c.page].filter(Boolean).join(" · ")}</small>}
          {c.quote && <blockquote>“{c.quote}”</blockquote>}
          {explanation && <p>{explanation}</p>}
        </>
      )}
      <Explanation text={message} fold={!!explanation} />
      {(c?.coverageEndsOn || c?.mileageLimit != null) && (
        <small>
          {[
            c.coverageEndsOn && (missingFirstSale ? "Estimated end " : "Coverage ends ") + formatDate(c.coverageEndsOn),
            c.mileageLimit != null && miles(c.mileageLimit) + " limit",
          ].filter(Boolean).join(" · ")}
        </small>
      )}
      {hasCitation(c?.quote, c?.page) && (
        <ViewPdf doc={source} quote={c.quote} page={c.page} className="wa-link">
          {code === "transfer" ? `Open PDF at page ${c.page}` : "View in PDF"}
        </ViewPdf>
      )}
    </div>
  );
}

function Result({ d }: { d: Report }) {
  const { go, staff, db } = useWorkspace(),
    decision = d.primaryDecision,
    info = decision === "INFORMATION_ONLY";
  const winner = d.checkedWarranties.find((w) => w.documentId === d.documentId);
  const needsFirstSale = decision === "POSSIBLY_COVERED" && d.boughtUsed && !d.inServiceDate &&
    d.decidedBy === "regular" && d.primaryCoverageId !== "transfer";
  const vehicle = db.vehicles.find((v) => v.id === d.vehicleId);

  const changed = d.checkedWarranties.find((w) =>
    w.currentReviewStatus === "rejected" || w.currentReviewStatus === "archived");
  const waiting = d.skippedWarranties.filter((w) => w.reason === "still_being_read");
  const { busy, run } = useTask(),
    [error, fail] = useState<CheckFailure | null>(null);
  const retry = () =>
    run(async () => {
      try {
        const result = await warrantiesApi.check({
          vehicleId: d.vehicleId,
          currentMileage: d.currentMileage,
          reportedDefect: d.reportedDefect,
        });
        go("defects/" + result.id);
      } catch (e) {
        fail(failedCheck(e));
      }
    });
  if (busy)
    return (
      <Checking
        extended={[...d.checkedWarranties, ...waiting].some((w) => w.warrantyKind === "extended")}
        regular={[...d.checkedWarranties, ...d.skippedWarranties].some((w) => w.warrantyKind === "regular")}
      />
    );
  return (
    <section className="wa-narrow">
      <Back to="defects">All defects</Back>
      <div className="wa-panel wa-stack wa-decision">
        <div className="wa-row">
          <div>
            <h1><StatusChip state={decision}>{decisions[decision]}</StatusChip></h1>
            {decision === "POSSIBLY_COVERED" && <p className="mt-2">{possibleCoverageHint}</p>}
          </div>
          {!info && d.decidedBy && d.checkedWarranties.length > 1 && (
            <div className="wa-line">
              {decision !== "NOT_COVERED" && "Decided by "}
              <Source report={d} />
            </div>
          )}
        </div>
        <div>
          <h3>{label(d)}</h3>
          <small>
            {d.currentMileage != null && miles(d.currentMileage) + " · "}checked {formatDate(d.createdAt)}
          </small>
          {d.boughtUsed && (
            <small className="block">
              Bought used - {d.inServiceDate ? "first sold new " + formatDate(d.inServiceDate) : "first-sale date not given"}
            </small>
          )}
        </div>
        <p>{d.reportedDefect}</p>
        {d.skippedNote && (
          <div className="wa-warning wa-skipped" role="status">
            <Info size={18} />
            <div>{d.skippedNote}</div>
            {!!waiting.length && !!d.vehicleId && (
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
        {changed ? (
          <div className="wa-warning">
            <Info size={17} />
            This warranty has since been {changed.currentReviewStatus === "rejected" ? "rejected" : "deleted"}, so this answer may no longer apply.
          </div>
        ) : !staff && d.checkedWarranties.some((w) => w.reviewed === false && w.warrantyKind === "regular" && !w.currentReviewStatus) && (
          <div className="wa-warning">
            <Info size={17} />
            Based on your own upload. Our team hadn't reviewed it at the time of this check.
          </div>
        )}
        {(d.checkedWarranties.length > 0 || d.skippedWarranties.length > 0) && (
          <div className="wa-checked">
            <strong>Checked</strong>
            {d.checkedWarranties.map((w) => (
              <div className="wa-line" key={w.documentId}>
                {w.warrantyKind === "extended" ? <KindBadge kind="extended" /> : "Regular"}
                <StatusChip state={w.decision} />
              </div>
            ))}
            {d.skippedWarranties.map((w) => (
              <span key={w.documentId} className="wa-muted">
                {w.warrantyKind === "extended" ? (
                  <>
                    <LockKeyhole size={14} />
                    Extended
                  </>
                ) : (
                  "Regular"
                )}{" "}
                — {w.reason === "other_vin" ? "different VIN" : w.reason === "still_being_read" ? "still being read" : "could not be read"}
              </span>
            ))}
          </div>
        )}
        {decision === "COVERED" && d.decidedBy === "extended" && (
          <p>Covered by your Extended plan, so the maker's warranty wasn't needed.</p>
        )}
        {info ? (
          <MoreInfo d={d} />
        ) : (
          <>
            {!d.checkedWarranties.length && d.reason && (
              <Explanation text={answerText(d.reason, staff, ...d.legacyClauses.map((clause) => clause.quote))} />
            )}
            {d.legacyClauses?.map((clause, index) => (
              <ClauseQuote
                key={index}
                clause={{ ...clause, document_id: clause.document_id || d.documentId }}
                color="var(--text-primary)"
                verdict={decisions[clause.decision]}
              />
            ))}
            {d.checkedWarranties.map((w) => (
              <WarrantyEvidence key={w.documentId} w={w} report={d} winner={w === winner} />
            ))}
            <div className="wa-stack tight">
              <h3>What to do next</h3>
              {decision === "COVERED" ? (
                <>
                  <p>Take this to your dealer or provider and show them this page.</p>
                  <button className="wa-btn primary self-start" onClick={() => window.print()}>
                    <Printer size={16} /> Print or save as PDF
                  </button>
                </>
              ) : needsFirstSale ? (
                <To className="wa-btn primary self-start" to={editCheckLink(d, vehicle)}>
                  {vehicle?.inServiceDate ? "Check again with the saved date" : "Add first-sale date and check again"}
                </To>
              ) : decision === "POSSIBLY_COVERED" ? (
                <p>{d.primaryCoverageId === "transfer"
                  ? "Ask your dealer whether the warranty was transferred to you."
                  : "Ask your dealer to inspect it."}</p>
              ) : (
                <div>
                  Think this is wrong?{" "}
                  <Support
                    id={d.documentId}
                    context={
                      (winner?.warrantyKind === "extended" ? "My private plan" : "My warranty") +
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
