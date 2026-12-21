import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronDown, Loader2, Search, Truck } from "lucide-react";
import { checkVehicleAvailability, getEligibleDefectDocuments } from "@/lib/api";
import type { EligibleVehicleGroup, EligibleVehicleOption, VehicleAvailability } from "@/lib/types";
import { errorMessage } from "./formError";

type Match = VehicleAvailability["documents"][number];

function vehicleLabel(vehicle: Pick<Match, "make" | "model" | "year">) {
  return [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle details unavailable";
}

function warrantyLabel(vehicle: EligibleVehicleOption, option?: number) {
  const type = vehicle.warrantyType === "non_standard" ? "Non-standard" : "Standard";
  if (vehicle.vinSuffix) return "VIN …" + vehicle.vinSuffix + " · " + type;
  return option ? "Option " + option + " · " + type : type + " warranty";
}

export default function VehiclePicker({ error, onSelect }: {
  error?: string;
  onSelect: (id: string) => void;
}) {
  const [groups, setGroups] = useState<EligibleVehicleGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [index, setIndex] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [extra, setExtra] = useState<Match | null>(null);
  const [searching, setSearching] = useState(false);
  const request = useRef(0);
  const selected = index && index !== "extra" ? groups[Number(index)] : undefined;

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setLoadError("");
    try {
      const { data } = await getEligibleDefectDocuments();
      if (id !== request.current) return;
      const rows = Array.isArray(data) ? data : (data as { data?: EligibleVehicleGroup[] })?.data;
      if (!Array.isArray(rows)) throw new Error("Invalid vehicle list");
      setGroups(rows.filter(group => group?.vehicles?.length));
    } catch (err) {
      if (id === request.current) setLoadError(errorMessage(err, "Could not load certified vehicles."));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => { request.current++; };
  }, [load]);

  function select(id: string) {
    setDocumentId(id);
    onSelect(id);
  }

  function pick(match: Match) {
    const i = groups.findIndex(g => g.vehicles.some(v => v.documentId === match.documentId));
    // A vehicle can become certified while the form is open.
    setExtra(i < 0 ? match : null);
    setIndex(i < 0 ? "extra" : String(i));
    select(match.documentId);
    setSearching(false);
    requestAnimationFrame(() => document.getElementById("vehicle")?.focus());
  }

  const empty = !loading && !loadError && !groups.length && !extra;
  const check = searching || empty;
  const multiple = (selected?.vehicles.length ?? 0) > 1;
  return (
    <div className="vehicle-picker">
      <div className="picker-heading">
        {check ? <span>Vehicle lookup</span> : <label htmlFor="vehicle">Vehicle</label>}
        {!loading && !empty && (
          <button type="button" aria-expanded={check} onClick={() => {
            setSearching(!searching);
            // Suspend the previous choice while checking a different vehicle.
            onSelect(searching ? documentId : "");
          }}>
            {check ? "Back to list" : "Can't find your vehicle?"}
          </button>
        )}
      </div>
      {!check && (
        <>
          <div className="vehicle-select">
            <Truck size={18} aria-hidden />
            <select id="vehicle" required value={index} disabled={loading || (!extra && !groups.length)}
              aria-invalid={!!error && !multiple} aria-describedby={error && !multiple ? "vehicle-error" : undefined}
              onChange={e => {
                const value = e.target.value;
                setIndex(value);
                const group = groups[Number(value)];
                if (value === "extra") select(extra?.documentId || "");
                else select(value && group?.vehicles.length === 1 ? group.vehicles[0].documentId : "");
              }}>
              <option value="" disabled>{loading ? "Loading certified vehicles…" : loadError ? "Vehicle list unavailable" : "Select a vehicle"}</option>
              {extra && <option value="extra">{vehicleLabel(extra)}</option>}
              {groups.map((group, i) => (
                <option key={group.vehicles[0].documentId} value={i}>{vehicleLabel(group)}</option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden />
          </div>
          {loadError && !extra && <p role="alert">{loadError} <button type="button" className="underline" onClick={load}>Retry</button></p>}
          {selected && multiple && (
            <div className="report-field vin-field">
              <label htmlFor="vin">Warranty or VIN</label>
              <div className="vin-select">
                <select id="vin" required value={documentId} onChange={e => select(e.target.value)}
                  aria-invalid={!!error} aria-describedby={error ? "vehicle-error" : undefined}>
                  <option value="" disabled>Select a warranty</option>
                  {selected.vehicles.map((v, i) => (
                    <option key={v.documentId} value={v.documentId}>
                      {warrantyLabel(v, i + 1)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden />
              </div>
            </div>
          )}
          {selected && !multiple && <p className="vehicle-note">{warrantyLabel(selected.vehicles[0])}</p>}
        </>
      )}
      {check && <VehicleLookup groups={groups} empty={empty} onPick={pick} />}
      {error && <p role="alert" id="vehicle-error">{error}</p>}
    </div>
  );
}

function VehicleLookup({ groups, empty, onPick }: {
  groups: EligibleVehicleGroup[];
  empty: boolean;
  onPick: (doc: Match) => void;
}) {
  const candidates = useMemo(() => new Map(groups.flatMap(group =>
    group.vehicles.map((v, i) => [v.documentId, warrantyLabel(v, group.vehicles.length > 1 ? i + 1 : undefined)] as const)
  )), [groups]);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<VehicleAvailability | null>(null);
  const [error, setError] = useState("");
  const request = useRef(0);

  function invalidate() {
    request.current++;
    setChecking(false);
    setResult(null);
    setError("");
  }

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const [make, model, year] = ["make", "model", "year"].map(key => String(fields.get(key) || "").trim());
    if (!make || !model || (year && (!/^\d{4}$/.test(year) || +year < 1900 || +year > 2100))) {
      setError(!make || !model ? "Enter a make and model." : "Enter a year from 1900 to 2100.");
      form.querySelector<HTMLInputElement>(!make ? "#make" : !model ? "#model" : "#year")?.focus();
      return;
    }
    const id = ++request.current;
    setChecking(true);
    setResult(null);
    setError("");
    try {
      const res = await checkVehicleAvailability(make, model, year);
      if (id === request.current) setResult(res.data);
    } catch (err) {
      if (id === request.current) setError(errorMessage(err, "Could not check this vehicle. Try again."));
    } finally {
      if (id === request.current) setChecking(false);
    }
  }

  return (
    <form className="vehicle-lookup" onChange={invalidate} onSubmit={check} noValidate>
      <p>{empty ? "No certified vehicles yet. Check whether your warranty is waiting for review." : "Check whether a warranty is on file."}</p>
      <div className="lookup-fields">
        <label>Make<input autoFocus={!empty} required id="make" name="make" placeholder="Mack" /></label>
        <label>Model<input required id="model" name="model" placeholder="Anthem" /></label>
        <label>Year <span>(optional)</span><input id="year" name="year" inputMode="numeric" placeholder="2024" /></label>
        <button type="submit" className="secondary" disabled={checking}>
          {checking ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />} Check
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {result && <div role="status" className="vehicle-results">
        <p>{result.message}</p>
        {result.status === "available" && result.documents?.map((match, i) => {
          return <div key={match.documentId}>
            <div>
              <strong>{vehicleLabel(match)}</strong>
              <small>{candidates.get(match.documentId) ?? (result.documents.length > 1 ? `Certified warranty ${i + 1}` : "Certified warranty")}</small>
            </div>
            <button type="button" className="secondary" onClick={() => onPick(match)}>Use this</button>
          </div>;
        })}
        {result.status === "not_found" && <Link href="/upload">Upload your warranty →</Link>}
      </div>}
    </form>
  );
}
