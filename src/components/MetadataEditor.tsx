"use client";

import { useState, type FormEvent } from "react";
import { apiMessage, patchReviewMetadata } from "@/lib/api";
import type { Warranty } from "@/lib/warranty";
import { Busy, Modal } from "@/app/(dashboard)/_workspace/ui";

export default function MetadataEditor({
  doc,
  close,
  onSaved,
}: {
  doc: Warranty;
  close: () => void;
  onSaved: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const years = doc.years?.match(/\d{4}/g);
  const cancel = () => {
    if (!saving) close();
  };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "").trim();
    const last = value("yearTo");
    const data = {
      make: value("make"),
      model: value("model"),
      year: Number(value("year")),
      yearTo: last ? Number(last) : null,
      warrantyType: value("warrantyType"),
    };
    if (!data.make || !data.model || !data.warrantyType) {
      setError("Enter the make, model and warranty type.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await patchReviewMetadata(doc.documentId, data);
      await onSaved();
    } catch (err) {
      setError(apiMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Edit details" close={cancel}>
      <form className="wa-stack" onSubmit={save}>
        <fieldset className="wa-fields" disabled={saving}>
          <label>
            Make
            <input name="make" required defaultValue={doc.make} />
          </label>
          <label>
            Model
            <input name="model" required defaultValue={doc.model} />
          </label>
          <label>
            First model year
            <input name="year" required inputMode="numeric" pattern="[0-9]{4}" title="Enter a four-digit year" defaultValue={doc.year ?? years?.[0]} />
          </label>
          <label>
            Last model year (optional)
            <input name="yearTo" inputMode="numeric" pattern="[0-9]{4}" title="Enter a four-digit year" defaultValue={doc.yearTo ?? years?.[1]} />
          </label>
          <label className="col-span-full">
            Warranty type
            <input name="warrantyType" required defaultValue={doc.warrantyType ?? ""} placeholder="e.g. Powertrain" />
          </label>
        </fieldset>
        {error && <p role="alert" className="wa-error">{error}</p>}
        <div className="wa-footer">
          <button type="button" className="wa-btn" disabled={saving} onClick={cancel}>Cancel</button>
          <button type="submit" className="wa-btn primary" disabled={saving}>
            {saving && <Busy />}Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}
