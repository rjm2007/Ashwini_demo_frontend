"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDefects, getEligibleDefectDocuments, createDefect, checkVehicleAvailability } from "@/lib/api";
import type { CoverageDecision, Defect, EligibleVehicleGroup, VehicleAvailability } from "@/lib/types";
import { ChevronRight, Plus, X, Loader2, AlertCircle, Search, Clock, UploadCloud, CheckCircle2 } from "lucide-react";
import { DecisionBadge, verdicts, verdictKey } from "@/components/defect/Decision";
import "./defects.css";
import MicButton from "@/components/MicButton";
import BandHeader, { SkyButton } from "@/components/layout/BandHeader";

const COLORS = {
  bgPage: "var(--bg-sunk)",
  bgPanel: "var(--bg-surface)",
  border: "var(--border-field)",
  textPrimary: "var(--text-primary)",
  textSecondary: "var(--text-muted)",
  accent: "var(--accent-hover)",
  done: "var(--state-done)",
  gate: "var(--info)",
  failed: "var(--state-failed)",
  muted: "var(--text-muted)",
};

/**
 * "Can't find your vehicle?" — checks one make/model/year against the
 * backend. Certified vehicles can be picked straight away; otherwise the
 * driver is told it is waiting for review / processing, or sent to upload it.
 */
function VehicleAvailabilityChecker({
  defaultOpen,
  onPick,
}: {
  defaultOpen: boolean;
  onPick: (doc: VehicleAvailability["documents"][number]) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<VehicleAvailability | null>(null);
  const [error, setError] = useState("");

  const lookup = useRef(0);
  const invalidate = () => {
    // A result belongs to the exact fields submitted, even while a request is pending.
    lookup.current++;
    setChecking(false);
    setResult(null);
    setError("");
  };

  const check = async () => {
    const request = ++lookup.current;
    if (!make.trim() || !model.trim()) {
      setError("Enter at least the make and model.");
      return;
    }
    setChecking(true);
    setError("");
    setResult(null);
    try {
      const res = await checkVehicleAvailability(make.trim(), model.trim(), year.trim());
      if (request === lookup.current) setResult(res.data);
    } catch (err: any) {
      if (request !== lookup.current) return;
      const m = err?.response?.data?.message;
      setError((Array.isArray(m) ? m.join(", ") : m) || "Couldn't check right now. Try again.");
    } finally {
      if (request === lookup.current) setChecking(false);
    }
  };

  const small = {
    padding: "6px 8px",
    fontSize: 12,
    background: COLORS.bgPage,
    color: COLORS.textPrimary,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 6,
    boxSizing: "border-box" as const,
    minWidth: 0,
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{ background: "none", border: "none", padding: 0, margin: "0 0 14px", fontSize: 12, color: COLORS.accent, cursor: "pointer" }}
      >
        Can&apos;t find your vehicle?
      </button>
    );
  }

  const tone =
    result?.status === "available" ? COLORS.done : result?.status === "not_found" ? COLORS.failed : COLORS.gate;

  return (
    <div style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 10, margin: "0 0 14px", background: COLORS.bgPage }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.textPrimary, marginBottom: 8 }}>
        Can&apos;t find your vehicle? Check if its warranty is in the system.
      </div>
      <form className="check-vehicle" onChange={invalidate}
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
        style={{ display: "flex", gap: 6 }}
      >
        <input aria-label="Make" placeholder="Make" value={make} onChange={(e) => setMake(e.target.value)} style={{ ...small, flex: 1.2 }} />
        <input aria-label="Model" placeholder="Model" value={model} onChange={(e) => setModel(e.target.value)} style={{ ...small, flex: 1.2 }} />
        <input aria-label="Year" placeholder="Year" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))} style={{ ...small, flex: 0.7 }} />
        <button
          type="submit"
          disabled={checking}
          style={{
            display: "flex", alignItems: "center", gap: 4, padding: "6px 10px", fontSize: 12,
            background: "transparent", border: `1px solid ${COLORS.accent}`, borderRadius: 6, color: COLORS.accent,
            cursor: checking ? "not-allowed" : "pointer",
          }}
        >
          {checking ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />} Check
        </button>
      </form>

      {error && <p role="alert" style={{ fontSize: 12, color: COLORS.failed, margin: "8px 0 0" }}>{error}</p>}

      {result && (
        <div role="status" style={{ marginTop: 8, fontSize: 13, color: COLORS.textPrimary }}>
          <div style={{ display: "flex", gap: 6, alignItems: "flex-start", color: tone }}>
            {result.status === "available" ? (
              <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            ) : result.status === "not_found" ? (
              <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            ) : (
              <Clock size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            )}
            <span style={{ lineHeight: 1.45 }}>{result.message}</span>
          </div>

          {result.status === "available" && result.documents.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 6 }}>
              {result.documents.map((d) => (
                <div key={d.documentId} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: COLORS.textSecondary }}>
                    {[d.make, d.model, d.year].filter(Boolean).join(" · ") || d.filename}
                  </span>
                  <button
                    type="button"
                    onClick={() => { onPick(d); invalidate(); setOpen(false); }}
                    style={{ padding: "3px 10px", fontSize: 12, background: COLORS.accent, border: "none", borderRadius: 6, color: "var(--accent-fg)", cursor: "pointer" }}
                  >
                    Use this
                  </button>
                </div>
              ))}
            </div>
          )}

          {result.status === "not_found" && (
            <Link
              href="/upload"
              style={{
                display: "inline-flex", alignItems: "center", gap: 6, marginTop: 8, padding: "5px 10px",
                fontSize: 12, border: `1px solid ${COLORS.accent}`, borderRadius: 6, color: COLORS.accent, textDecoration: "none",
              }}
            >
              <UploadCloud size={13} /> Upload your warranty
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function NewDefectModal({
  groups,
  onClose,
  onCreated
}: {
  groups: EligibleVehicleGroup[];
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const [groupIndex, setGroupIndex] = useState(0);
  const [documentId, setDocumentId] = useState(groups[0]?.vehicles[0]?.documentId || "");
  const [reportedDefect, setReportedDefect] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const mileageInput = useRef<HTMLInputElement>(null);
  const [currentMileage, setCurrentMileage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Set when the driver picks a vehicle from the availability checker that is
  // not in the dropdown list (e.g. it was certified after the page loaded).
  const [pickedLabel, setPickedLabel] = useState("");

  const selectedGroup = groups[groupIndex];

  const onGroupChange = (idx: number) => {
    setGroupIndex(idx);
    setPickedLabel("");
    setDocumentId(groups[idx]?.vehicles[0]?.documentId || "");
  };

  const onPickAvailable = (d: VehicleAvailability["documents"][number]) => {
    const gi = groups.findIndex((g) => g.vehicles.some((v) => v.documentId === d.documentId));
    if (gi >= 0) {
      setGroupIndex(gi);
      setPickedLabel("");
    } else {
      setPickedLabel([d.make, d.model, d.year].filter(Boolean).join(" · ") || d.filename);
    }
    setDocumentId(d.documentId);
    setError("");
  };

  const submit = async () => {
    if (!documentId || reportedDefect.trim().length < 3) {
      setError("Pick a vehicle and describe the defect (at least a few words).");
      return;
    }
    const mileage = currentMileage === "" ? undefined : Number(currentMileage);
    if (mileageInput.current?.validity.badInput ||
        (mileage !== undefined && (!Number.isSafeInteger(mileage) || mileage < 0))) {
      setError("Enter a whole number of miles, zero or higher.");
      mileageInput.current?.focus();
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await createDefect(
        documentId,
        reportedDefect.trim(),
        purchaseDate || undefined,
        mileage
      );
      onCreated(res.data.id);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to create defect.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "8px 10px",
    fontSize: 13,
    background: COLORS.bgPage,
    color: COLORS.textPrimary,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 6,
    boxSizing: "border-box" as const,
  };
  const labelStyle = { display: "block" as const, fontSize: 12, color: COLORS.textSecondary, marginBottom: 4 };

  return (
    <dialog className="report" ref={modal} aria-labelledby="report-title" onCancel={onClose}
      onClick={e => { if (e.target === modal.current) onClose(); }}>
      <div className="report-body">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 id="report-title" style={{ margin: 0, fontSize: 21, color: COLORS.textPrimary }}>Report a defect</h3>
          <button aria-label="Close report" className="icon-button" onClick={onClose} style={{ background: "none", border: "none", color: COLORS.textSecondary, cursor: "pointer" }}>
            <X size={18} />
          </button>
        </div>

        {/* Step 1 — pick the vehicle type. One entry per unique Make/Model/Year. */}
        <label htmlFor="vehicle" style={labelStyle}>Vehicle (make · model · year)</label>
        <select
          id="vehicle" value={pickedLabel ? -1 : groupIndex}
          onChange={(e) => onGroupChange(parseInt(e.target.value, 10))}
          style={{ ...inputStyle, marginBottom: selectedGroup && selectedGroup.vehicles.length > 1 ? 10 : 14 }}
        >
          {pickedLabel && <option value={-1}>{pickedLabel}</option>}
          {groups.length === 0 && <option value={0}>No certified vehicles available</option>}
          {groups.map((g, idx) => (
            <option key={`${g.make}-${g.model}-${g.year}`} value={idx}>
              {[g.make, g.model, g.year].filter(Boolean).join(" · ")}
              {g.vehicles.length > 1 ? ` (${g.vehicles.length} vehicles)` : ""}
            </option>
          ))}
        </select>

        {/* Step 2 — only shown when this Make/Model/Year has more than one VIN behind it. */}
        {!pickedLabel && selectedGroup && selectedGroup.vehicles.length > 1 && (
          <>
            <label htmlFor="vin" style={labelStyle}>Which one? (Standard / VIN)</label>
            <select
              id="vin" value={documentId}
              onChange={(e) => setDocumentId(e.target.value)}
              style={{ ...inputStyle, marginBottom: 14 }}
            >
              {selectedGroup.vehicles.map((v) => {
                const typeLabel = v.warrantyType === "non_standard" ? "Non-Standard" : "Standard";
                const suffix = v.vinSuffix ? ` · ...${v.vinSuffix}` : "";
                return (
                  <option key={v.documentId} value={v.documentId}>
                    {typeLabel}{suffix}
                  </option>
                );
              })}
            </select>
          </>
        )}

        {/* Only one vehicle behind this Make/Model/Year — nothing to pick, just say what it is. */}
        {!pickedLabel && selectedGroup && selectedGroup.vehicles.length === 1 && (
          <p style={{ fontSize: 12, color: COLORS.textSecondary, margin: "6px 0 14px" }}>
            {selectedGroup.vehicles[0].warrantyType === "non_standard" ? "Non-Standard" : "Standard"} warranty
            {selectedGroup.vehicles[0].vinSuffix ? ` · VIN ...${selectedGroup.vehicles[0].vinSuffix}` : ""}
          </p>
        )}

        {pickedLabel && (
          <p style={{ fontSize: 12, color: COLORS.done, margin: "6px 0 14px" }}>
            Using {pickedLabel}
          </p>
        )}

        <VehicleAvailabilityChecker defaultOpen={groups.length === 0} onPick={onPickAvailable} />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <label htmlFor="issue" style={labelStyle}>What's wrong?</label>
          <MicButton
            onTranscribed={(text) =>
              setReportedDefect((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text))
            }
          />
        </div>
        <textarea
          id="issue" value={reportedDefect}
          onChange={(e) => setReportedDefect(e.target.value)}
          rows={3}
          placeholder="Describe the problem or use the microphone…"
          style={{ ...inputStyle, marginBottom: 14, resize: "vertical" }}
        />

        <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <label htmlFor="purchase" style={labelStyle}>Purchase date</label>
            <input type="date" id="purchase" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} style={inputStyle} />
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="mileage" style={labelStyle}>Current mileage</label>
            <input
              type="number"
              id="mileage" ref={mileageInput} min={0} step={1} inputMode="numeric" value={currentMileage}
              onChange={(e) => setCurrentMileage(e.target.value)}
              placeholder="e.g. 145000"
              style={inputStyle}
            />
          </div>
        </div>

        <p style={{ fontSize: 12, color: COLORS.textSecondary, margin: "0 0 14px" }}>
          Both are optional, but without them we can’t check the warranty’s time and mileage limits.
        </p>

        {error && (
          <p role="alert" style={{ fontSize: 12, color: COLORS.failed, margin: "0 0 12px", display: "flex", alignItems: "center", gap: 6 }}>
            <AlertCircle size={14} /> {error}
          </p>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button
            type="button"
            onClick={onClose}
            style={{ padding: "8px 16px", fontSize: 13, background: "transparent", border: `1px solid ${COLORS.border}`, borderRadius: 6, color: COLORS.textSecondary, cursor: "pointer" }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={submit}
            style={{
              display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", fontSize: 13,
              background: COLORS.accent, border: "none", borderRadius: 6, color: "var(--accent-fg)",
              cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : null}
            {submitting ? "Checking…" : "Check coverage"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default function DefectsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<CoverageDecision | null>(null);
  const [search, setSearch] = useState("");
  const [defects, setDefects] = useState<Defect[]>([]);
  const [documents, setDocuments] = useState<EligibleVehicleGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [defectsRes, docsRes] = await Promise.all([getDefects(), getEligibleDefectDocuments()]);
        if (window.location.hash === "#new") {
          setShowModal(true);
          window.history.replaceState(null, "", window.location.pathname);
        }
        setDefects(Array.isArray(defectsRes.data) ? defectsRes.data : (defectsRes.data as any)?.data || []);
        setDocuments(Array.isArray(docsRes.data) ? docsRes.data : (docsRes.data as any)?.data || []);
      } catch (err: any) {
        setError(String(err.response?.data?.message || "Failed to load defects."));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const term = search.trim().toLowerCase();
  const matches = defects.filter(d => (!filter || verdictKey(d.primaryDecision) === filter) &&
    [d.reportedDefect, d.model, d.year, d.make, d.primaryComponent, d.primaryCoverageId].join(" ").toLowerCase().includes(term));

  return (
    <div className="defects">
      <BandHeader
        title="Defect reports"
        subtitle="Check a reported problem against a certified warranty."
        count={loading || error ? undefined : defects.length}
        action={!loading && !error && (
          <SkyButton onClick={() => setShowModal(true)}>
            <Plus size={14} /> New defect
          </SkyButton>
        )}
      />
      {!loading && !error && defects.length > 0 && <div className="report-filters" role="group" aria-label="Filter by decision">
        {(Object.keys(verdicts) as CoverageDecision[]).map(key => {
          const { label, color, Icon } = verdicts[key];
          return <button className="card" key={key} aria-pressed={filter === key} onClick={() => setFilter(filter === key ? null : key)}>
            <Icon style={{ color }} aria-hidden />
            <span><strong className="tnum">{defects.filter(d => verdictKey(d.primaryDecision) === key).length}</strong>{label}</span>
          </button>;
        })}
      </div>}
      <section className="card reports">
        {error ? <div className="notice" role="alert">{error}</div> : loading ? (
          <div className="p-8 animate-breathe" role="status">Loading defect reports…</div>
        ) : defects.length === 0 ? (
          <div className="p-10 text-center">
            <AlertCircle className="mx-auto mb-3 text-[var(--text-muted)]" />
            <h2 className="font-semibold mb-2">No defects reported yet</h2>
            <button className="text-[var(--accent)]" onClick={() => setShowModal(true)}>Report your first defect</button>
          </div>
        ) : <>
          <div className="library-tools">
            <button type="button" onClick={() => { setFilter(null); setSearch(""); }} disabled={!filter && !search}>
              {filter || search ? "Clear filters" : "All reports"}
            </button>
            <span className="tnum" aria-live="polite">{matches.length} of {defects.length}</span>
            <label className="file-search">
              <Search size={16} />
              <input type="search" aria-label="Find a report" placeholder="Find a report" value={search} onChange={e => setSearch(e.target.value)} />
            </label>
          </div>
          {!matches.length && <p className="p-8 text-center">No matching reports</p>}
          {matches.map(d => {
            const { Icon, color } = verdicts[verdictKey(d.primaryDecision)];
            const vehicle = [d.year, d.make, d.model].filter(Boolean).join(" ") || "Unknown vehicle";
            return <Link className="report-row" href={"/defects/" + d.id} key={d.id}>
              <Icon style={{ color }} aria-hidden />
              <div><strong>{d.reportedDefect}</strong>
                <small>{[vehicle, d.warrantyType?.replace(/_/g, " "), d.primaryComponent, d.primaryCoverageId].filter(Boolean).join(" · ")}</small>
              </div>
              {d.createdAt && <time dateTime={d.createdAt}>{new Date(d.createdAt).toLocaleDateString()}</time>}
              <DecisionBadge value={d.primaryDecision} />
              <ChevronRight size={16} aria-hidden />
            </Link>;
          })}
        </>}
      </section>

      {showModal && (
        <NewDefectModal groups={documents} onClose={() => setShowModal(false)} onCreated={(id) => router.push(`/defects/${id}`)} />
      )}
    </div>
  );
}
