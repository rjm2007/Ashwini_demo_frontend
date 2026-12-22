"use client";
import { useId } from "react";
import { limits, library, today, type VehicleFields } from "@/mocks/regularExtended";
import { usePreview } from "./store";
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
export function dateError(value: string, required = false) {
  if (!value) return required ? "Enter the purchase date." : "";
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    return "Use a valid date in MM/DD/YYYY format.";
  return value > today() ? "Purchase date can't be in the future." : "";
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
}: {
  value?: string;
  onChange: (s: string) => void;
  error?: string;
  required?: boolean;
  plan?: boolean;
}) {
  return (
    <label>
      {plan ? "Date you bought this extended plan" : "Purchase date"}
      {required ? " *" : " (optional)"}
      <input
        placeholder="MM/DD/YYYY"
        inputMode="numeric"
        autoComplete="off"
        aria-required={required}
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
      {plan && <small>Leave empty to use the truck's purchase date.</small>}
    </label>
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
  value,
  onChange,
  error,
  readOnly = false,
}: {
  value?: string;
  onChange?: (s: string) => void;
  error?: string;
  readOnly?: boolean;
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
      {value && (value.length !== 17 || /[IOQ]/i.test(value)) && (
        <small>Most trucks have a 17-character VIN</small>
      )}
      {!readOnly && <small>On your registration or the driver-door sticker</small>}
    </label>
  );
}
const nextYear = new Date().getFullYear() + 1;
const yearHint = "The year the truck was built as, on its papers/VIN, not the purchase year.";
export function Year({
  value,
  onChange,
  error,
  years,
  title = "Model year",
  optional = false,
}: {
  value?: number;
  onChange: (n?: number) => void;
  error?: string;
  years?: number[];
  title?: string;
  optional?: boolean;
}) {
  return (
    <label>
      {title}
      {optional ? " (optional)" : " *"}
      <select
        aria-label={title}
        aria-required={!optional}
        aria-invalid={!!error}
        value={value || ""}
        onChange={(e) => onChange(Number(e.target.value) || undefined)}
      >
        <option value="">{optional ? "Single year" : "Select year"}</option>
        {(years || Array.from({ length: nextYear - 1989 }, (_, i) => nextYear - i)).map((y) => (
          <option key={y}>{y}</option>
        ))}
      </select>
      <ErrorText error={error} />
      {years && <small>{yearHint}</small>}
    </label>
  );
}
export type YearDraft = { year?: number; yearTo?: number | null };
export function ModelYears({
  value,
  change,
  error,
}: {
  value: YearDraft;
  change: (v: YearDraft) => void;
  error?: string;
}) {
  return (
    <fieldset className="wa-stack tight">
      <legend className="mb-2 font-semibold">Model years</legend>
      <div className="wa-year-pair">
        <Year title="First model year" value={value.year} onChange={(year) => change({ ...value, year })} />
        <span>to</span>
        <Year
          title="Last model year"
          optional
          value={value.yearTo}
          onChange={(end) => change({ ...value, yearTo: end ?? null })}
        />
      </div>
      <ErrorText error={error} />
    </fieldset>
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
  range,
}: {
  value: VehicleFields;
  patch: (p: Partial<VehicleFields>) => void;
  errors: Errors;
  range?: { yearTo?: number; change: (end?: number) => void };
}) {
  const { db, role } = usePreview(),
    id = useId();
  const records = library(db, role, { assetType: v.assetType, limit: db.documents.length }).data;
  return (
    <>
      <div className="wa-field">
        Vehicle type *
        <AssetTabs value={v.assetType} onChange={(assetType) => assetType && patch({ assetType })} />
      </div>
      <div className={range ? "wa-fields" : "wa-fields three"}>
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
        {range && (
          <Year
            title="To model year"
            optional
            value={range.yearTo}
            onChange={range.change}
            error={errors.range}
          />
        )}
      </div>
      <small className="-mt-3">{yearHint}</small>
    </>
  );
}
