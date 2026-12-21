"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { createDefect } from "@/lib/api";
import MicButton from "@/components/MicButton";
import VehiclePicker from "./VehiclePicker";
import { errorMessage } from "./formError";

type Field = "vehicle" | "vin" | "issue" | "purchase" | "mileage";
type Errors = Partial<Record<Field, string>>;

export default function NewDefectDialog({ onClose, onCreated }: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const [documentId, setDocumentId] = useState("");
  const [issue, setIssue] = useState("");
  const [purchase, setPurchase] = useState("");
  const [mileage, setMileage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector<HTMLElement>("#report-title")?.focus({ preventScroll: true });
    return () => el.close();
  }, []);

  function dismiss() {
    if (pending.current) return;
    // Close while the trigger is still connected so focus returns to it.
    dialog.current?.close();
    onClose();
  }

  function clear(...fields: Field[]) {
    setFailure("");
    setErrors(previous => {
      const next = { ...previous };
      for (const field of fields) delete next[field];
      return next;
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || dictating) return;
    const el = dialog.current!;
    const issues: Errors = {};
    if (!documentId) {
      if (el.querySelector("#vin")) issues.vin = "Select the warranty for your vehicle.";
      else issues.vehicle = "Select a vehicle with a certified warranty.";
    }
    const problem = issue.trim();
    if (Array.from(problem).length < 3) issues.issue = "Describe the problem in at least 3 characters.";
    const date = el.querySelector<HTMLInputElement>("#purchase")!;
    if (!date.validity.valid) issues.purchase = "Enter a complete purchase date.";
    const reading = mileage.trim();
    const miles = reading ? Number(reading.replace(/,/g, "")) : undefined;
    if (miles !== undefined && (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(reading) || miles > 5_000_000)) {
      issues.mileage = "Enter 0 to 5,000,000 whole miles.";
    }
    setFailure("");
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) {
      const control = el.querySelector<HTMLElement>("#" + first + ":enabled") ??
        el.querySelector<HTMLElement>(".vehicle-lookup input:enabled") ??
        el.querySelector<HTMLElement>(".vehicle-picker button:enabled");
      control?.focus();
      // Include the new validation text above the fixed footer on short screens.
      requestAnimationFrame(() => {
        if (control && document.activeElement === control) {
          control.closest(".report-field, .vehicle-picker")?.scrollIntoView({ block: "nearest" });
        }
      });
      return;
    }

    pending.current = true;
    setSubmitting(true);
    try {
      const { data } = await createDefect(documentId, problem, purchase || undefined, miles);
      if (!data?.id) throw new Error("Missing report ID");
      // Keep the submit lock until navigation unmounts the dialog.
      if (el.open) onCreated(data.id);
    } catch (err) {
      if (!el.open) return;
      setFailure(errorMessage(err, "Could not confirm submission. Check your reports before trying again."));
      pending.current = false;
      setSubmitting(false);
    }
  }

  return (
    <dialog className="report" ref={dialog} aria-labelledby="report-title"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => {
        if (event.target === dialog.current && !pending.current && !dictating &&
            !issue && !purchase && !mileage && !documentId) dismiss();
      }}>
      <header>
        <h2 id="report-title" tabIndex={-1}>Report a defect</h2>
        <button type="button" aria-label="Close report" disabled={submitting} className="icon-button" onClick={dismiss}>
          <X size={19} />
        </button>
      </header>
      <div className="report-body">
        <fieldset disabled={submitting}>
          <VehiclePicker
            error={errors.vehicle || errors.vin}
            onSelect={id => { setDocumentId(id); clear("vehicle", "vin"); }}
          />
          <form id="defect-form" noValidate onSubmit={submit}>
            <div className="report-field">
              <label htmlFor="issue">Problem description</label>
              <div className="issue-editor">
                <textarea id="issue" required rows={3} value={issue}
                  placeholder="What happened, and when did it start?"
                  aria-invalid={!!errors.issue} aria-describedby={errors.issue ? "issue-error" : undefined}
                  onChange={e => { setIssue(e.target.value); clear("issue"); }} />
                <MicButton onBusyChange={setDictating} onTranscribed={text => {
                  setIssue(prev => [prev.trim(), text].filter(Boolean).join(" "));
                  clear("issue");
                }} />
              </div>
              {errors.issue && <p role="alert" id="issue-error">{errors.issue}</p>}
            </div>
            <fieldset className="report-limits">
              <legend>Warranty details <span>Optional</span></legend>
              <p>These help check the warranty’s time and mileage limits.</p>
              <div className="limit-fields">
                <div className="report-field">
                  <label htmlFor="purchase">Purchase date</label>
                  <input id="purchase" type="date" value={purchase} aria-invalid={!!errors.purchase}
                    aria-describedby={errors.purchase ? "purchase-error" : undefined}
                    onChange={e => { setPurchase(e.target.value); clear("purchase"); }} />
                  {errors.purchase && <p role="alert" id="purchase-error">{errors.purchase}</p>}
                </div>
                <div className="report-field">
                  <label htmlFor="mileage">Current mileage</label>
                  <div className="mileage-field">
                    <input id="mileage" inputMode="numeric" placeholder="145,000" value={mileage}
                      aria-invalid={!!errors.mileage} aria-describedby={errors.mileage ? "mileage-error" : undefined}
                      onChange={e => { setMileage(e.target.value); clear("mileage"); }} />
                    <span>mi</span>
                  </div>
                  {errors.mileage && <p role="alert" id="mileage-error">{errors.mileage}</p>}
                </div>
              </div>
            </fieldset>
          </form>
        </fieldset>
      </div>
      <footer>
        {failure && <div role="alert" className="notice"><AlertCircle size={16} />{failure}</div>}
        <div className="report-actions">
          <button className="secondary" type="button" onClick={dismiss} disabled={submitting}>Cancel</button>
          <button className="action" type="submit" form="defect-form" disabled={submitting || dictating}
            aria-busy={submitting}>
            {submitting ? <><Loader2 size={16} className="animate-spin" />Checking…</> : "Check coverage"}
          </button>
        </div>
      </footer>
    </dialog>
  );
}
