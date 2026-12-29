"use client";
import { checkVehicleAvailability, apiMessage } from "@/lib/api";
import { useId, useState, useEffect } from "react";
import { limits, today, validDate, type Asset, type Ownership, type VehicleFields } from "@/lib/warranty";
import { useWorkspace } from "./store";
import { AssetTabs } from "./ui";
export type Errors = Record<string, string>;
export const initial: VehicleFields = { assetType: "truck", make: "", model: "" };
export function ErrorText({ error }: { error?: string }) {
  return error ? (
    <small className="wa-error" role="alert">
      {error}
    </small>
  ) : null;
}
export function dateError(value: string, required = false, plan = false) {
  if (!value) return required ? "Enter the purchase date." : "";
  if (!validDate(value)) return "Use a valid date in MM/DD/YYYY format.";
  return value > today() ? (plan ? "Plan start date" : "Purchase date") + " can't be in the future." : "";
}
function formatInput(s: string) {
  if (!s) return "";
  return s.replace(/^(\d{4})-(\d\d)-(\d\d)$/, "$2/$3/$1");
}
export function DateField({
  value,
  onChange,
  required = false,
  error,
  plan = false,
  label,
  hintId,
}: {
  value?: string | null;
  onChange: (s: string) => void;
  error?: string;
  required?: boolean;
  plan?: boolean;
  label?: string;
  hintId?: string;
}) {
  return (
    <label>
      {label || (plan ? "Plan start date" : "Purchase date")}
      {required ? " *" : " (optional)"}
      <input
        placeholder="MM/DD/YYYY"
        inputMode="numeric"
        autoComplete="off"
        aria-required={required}
        aria-describedby={hintId}
        maxLength={10}
        aria-invalid={!!error}
        value={formatInput(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
          const s =
            digits.slice(0, 2) +
            (digits.length > 2 ? "/" + digits.slice(2, 4) : "") +
            (digits.length > 4 ? "/" + digits.slice(4) : "");
          onChange(s.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$1-$2"));
        }}
      />
      <ErrorText error={error} />
      {plan && <small>Leave empty and we'll read it from the plan</small>}
    </label>
  );
}
export function OwnershipFields({
  value,
  onChange,
  error,
  savedVehicle = false,
}: {
  value: Ownership;
  onChange: (next: Ownership) => void;
  error?: string;
  savedVehicle?: boolean;
}) {
  const hintId = useId();
  return (
    <div className="wa-stack tight">
      {!savedVehicle && (
        <label className="wa-tick">
          <input
            type="checkbox"
            checked={!!value.boughtUsed}
            onChange={(e) => onChange({ boughtUsed: e.target.checked, inServiceDate: null })}
          />
          Bought used (second-hand)
        </label>
      )}
      {value.boughtUsed && (
        <div className="wa-fields">
          <DateField
            label={savedVehicle ? "Original in-service date (first sold new)" : "Original in-service date"}
            value={value.inServiceDate}
            error={error}
            hintId={hintId}
            onChange={(date) => onChange({ boughtUsed: true, inServiceDate: date || null })}
          />
          <small id={hintId} className="self-center">
            The date it was first sold new. It's on the first sale papers or the warranty registration. Leave empty if you don't know.
          </small>
        </div>
      )}
    </div>
  );
}
export const mileageError = (n?: number, required = false) =>
  n == null
    ? required
      ? "Enter the current mileage."
      : ""
    : !Number.isInteger(n) || n < 0 || n > limits.mileage
      ? "Enter 0 to 5,000,000 mi."
      : "";
export function Mileage({
  value,
  onChange,
  error,
  required = false,
}: {
  value?: number;
  onChange: (n?: number) => void;
  error?: string;
  required?: boolean;
}) {
  return (
    <label>
      Current mileage{required ? " *" : " (optional)"}
      <span className="wa-unit">
        <input
          aria-invalid={!!error}
          aria-required={required}
          placeholder="0"
          inputMode="numeric"
          maxLength={15}
          value={value?.toLocaleString("en-US") ?? ""}
          onChange={(e) => {
            const s = e.target.value.replaceAll(",", "");
            if (/^-?\d*$/.test(s)) onChange(!s ? undefined : s === "-" ? -1 : Number(s));
          }}
        />
        <span>mi</span>
      </span>
      <ErrorText error={error} />
    </label>
  );
}
export const vinError = (s?: string) =>
  s && (s.length < limits.vinMin || s.length > limits.vinMax || !/^[A-Z0-9]+$/i.test(s))
    ? "Use 4–32 letters or digits."
    : "";
export function Vin({
  assetType,
  value,
  onChange,
  error,
  readOnly = false,
}: {
  value?: string;
  onChange?: (s: string) => void;
  error?: string;
  readOnly?: boolean;
  assetType: Asset;
}) {
  return (
    <label>
      VIN / serial{!readOnly && " (optional)"}
      <input
        autoCapitalize="characters"
        spellCheck={false}
        readOnly={readOnly}
        placeholder={readOnly ? "No VIN saved" : "4–32 letters or digits"}
        value={value || ""}
        onChange={(e) => onChange?.(e.target.value.trim().toUpperCase())}
        aria-invalid={!!error}
      />
      <ErrorText error={error} />
      {assetType !== "trailer" && value && (value.length !== 17 || /[IOQ]/i.test(value)) && (
        <small>Most trucks have a 17-character VIN</small>
      )}
      {assetType === "trailer" ? (
        <small>Look on the trailer’s ID plate.</small>
      ) : (
        !readOnly && <small>On your registration or the driver-door sticker</small>
      )}
    </label>
  );
}
const nextYear = new Date().getFullYear() + 1;
export function Year({
  value,
  onChange,
  error,
  years,
}: {
  value?: number;
  onChange: (n?: number) => void;
  error?: string;
  years?: number[];
}) {
  return (
    <label>
      Year *
      <select
        aria-required="true"
        aria-invalid={!!error}
        value={value || ""}
        onChange={(e) => onChange(Number(e.target.value) || undefined)}
      >
        <option value="">Select year</option>
        {(years || Array.from({ length: nextYear - 1989 }, (_, i) => nextYear - i)).map((y) => (
          <option key={y}>{y}</option>
        ))}
      </select>
      <ErrorText error={error} />
    </label>
  );
}
export function validate(v: VehicleFields): Errors {
  return {
    make: !v.make?.trim() ? "Enter the make." : "",
    model: !v.model?.trim() ? "Enter the model." : "",
    year: !(v.year >= 1990 && v.year <= nextYear) ? "Choose a year from 1990 to " + nextYear + "." : "",
    vin: vinError(v.vin),
    date: dateError(v.purchaseDate),
    mileage: mileageError(v.currentMileage),
    nickname: v.nickname?.length > limits.nickname ? "Use up to 40 characters." : "",
  };
}
export function ModelFields({
  value: v,
  patch,
  errors,
}: {
  value: VehicleFields;
  patch: (p: Partial<VehicleFields>) => void;
  errors: Errors;
}) {
  const { db } = useWorkspace(),
    id = useId();
  const [availability, show] = useState("");
  useEffect(() => {
    show("");
    if (!v.make.trim() || !v.model.trim() || !v.year) return;
    let live = true;
    const timer = setTimeout(() => {
      checkVehicleAvailability(v.make.trim(), v.model.trim(), String(v.year))
        .then(({ data }) => {
          if (live) show((data as { message?: string }).message || "");
        })
        .catch((error) => {
          if (live) show(apiMessage(error));
        });
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [v.make, v.model, v.year]);
  const records = db.library.filter((d) => d.assetType === v.assetType);
  return (
    <>
      <div className="wa-field">
        Vehicle type *<AssetTabs value={v.assetType} onChange={(assetType) => assetType && patch({ assetType })} />
      </div>
      <div className="wa-fields three">
        {(["make", "model"] as const).map((k) => (
          <label key={k}>
            {k === "make" ? "Make" : "Model"} *
            <input
              list={id + k}
              aria-required="true"
              aria-invalid={!!errors[k]}
              value={v[k]}
              placeholder={k === "make" ? "e.g. Volvo" : "e.g. VNL 760"}
              onChange={(e) => patch({ [k]: e.target.value })}
            />
            <datalist id={id + k}>
              {Array.from(
                new Set(
                  records
                    .filter((d) => k === "make" || !v.make || d.make.toLowerCase() === v.make.toLowerCase())
                    .map((d) => d[k]),
                ),
              ).map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <ErrorText error={errors[k]} />
          </label>
        ))}
        <Year value={v.year} onChange={(year) => patch({ year })} error={errors.year} />
      </div>
      {availability && <small role="status">{availability}</small>}
    </>
  );
}
