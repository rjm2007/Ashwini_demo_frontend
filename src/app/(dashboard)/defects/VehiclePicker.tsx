import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import VehicleSearch, { type Choice } from "./VehicleSearch";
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
  const returnFocus = useRef(false);
  const selected = index && index !== "extra" ? groups[Number(index)] : undefined;

  const choices = useMemo(() => {
    const rows: Choice[] = groups.map((group, i) => ({
      value: String(i), label: vehicleLabel(group),
      title: [group.make, group.model].filter(Boolean).join(" "), year: group.year,
      detail: group.vehicles.length > 1 ? group.vehicles.length + " warranties" : undefined,
    }));
    if (extra) rows.push({
      value: "extra", label: vehicleLabel(extra), year: extra.year,
      title: [extra.make, extra.model].filter(Boolean).join(" ") || "Certified vehicle",
    });
    const order = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    return rows.sort((a, b) => order.compare(a.title, b.title) || (b.year ?? 0) - (a.year ?? 0));
  }, [groups, extra]);
  const warranties = useMemo(() => selected?.vehicles.map((vehicle, i) => {
    const label = warrantyLabel(vehicle, i + 1);
    return { value: vehicle.documentId, title: label, label };
  }) ?? [], [selected]);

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
    returnFocus.current = true;
  }

  const empty = !loading && !loadError && !groups.length && !extra;
  const check = searching || empty;
  const multiple = (selected?.vehicles.length ?? 0) > 1;
  useLayoutEffect(() => {
    // Restore focus as the lookup closes, before the user can start editing another field.
    if (!check && returnFocus.current) {
      returnFocus.current = false;
      document.getElementById("vehicle")?.focus();
    }
  }, [check]);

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
          <VehicleSearch id="vehicle" value={index} options={choices}
            placeholder={loading ? "Loading certified vehicles…" : loadError && !extra ? "Vehicle list unavailable" : "Search make, model or year"}
            disabled={loading || !choices.length} invalid={!!error && !multiple}
            onChange={value => {
              setIndex(value);
              const group = value && value !== "extra" ? groups[Number(value)] : undefined;
              select(value === "extra" ? extra?.documentId || "" :
                group?.vehicles.length === 1 ? group.vehicles[0].documentId : "");
            }} />
          {loadError && !extra && <p role="alert">{loadError} <button type="button" className="underline" onClick={load}>Retry</button></p>}
          {selected && multiple && (
            <div className="report-field vin-field">
              <label htmlFor="vin">Warranty or VIN</label>
              <VehicleSearch key={index} id="vin" value={documentId} options={warranties}
                placeholder="Search VIN or warranty type" invalid={!!error} onChange={select} />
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
