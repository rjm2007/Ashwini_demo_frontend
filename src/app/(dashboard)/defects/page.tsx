"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { useRememberReports } from "@/components/layout/RecentReports";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDefects } from "@/lib/api";
import type { CoverageDecision, Defect } from "@/lib/types";
import { ChevronRight, Plus, AlertCircle, Search } from "lucide-react";
import NewDefectDialog from "./NewDefectDialog";
import { errorMessage } from "./formError";
import { DecisionBadge, verdicts, verdictKey } from "@/components/defect/Decision";
import "./defects.css";
import BandHeader from "@/components/layout/BandHeader";

export default function DefectsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<CoverageDecision | null>(null);
  const [search, setSearch] = useState("");
  const [defects, setDefects] = useState<Defect[]>([]);
  const [loading, setLoading] = useState(true);
  useRememberReports(loading ? undefined : defects);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const request = useRef(0);
  const primary = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  function openReport(event: MouseEvent<HTMLButtonElement>) {
    opener.current = event.currentTarget;
    setShowModal(true);
  }

  function closeReport() {
    setShowModal(false);
    // WebKit does not focus buttons on click. A direct #new visit has no opener.
    const target = opener.current?.isConnected ? opener.current : primary.current;
    target?.focus({ preventScroll: true });
    opener.current = null;
  }

  const load = useCallback(async (fresh = false) => {
    const id = ++request.current;
    setLoading(true);
    setError("");
    try {
      const { data } = await getDefects(fresh);
      if (id !== request.current) return;
      const rows = Array.isArray(data) ? data : (data as { data?: Defect[] })?.data;
      if (!Array.isArray(rows)) throw new Error("Invalid defect list");
      setDefects(rows);
    } catch (err) {
      if (id === request.current) setError(errorMessage(err, "Could not load reports. Check your connection and retry."));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    function openFromHash() {
      if (window.location.hash !== "#new") return;
      setShowModal(true);
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    void load();
    return () => {
      request.current++;
      window.removeEventListener("hashchange", openFromHash);
    };
  }, [load]);

  const term = search.trim().toLowerCase();
  const matches = defects.filter(d => (!filter || verdictKey(d.primaryDecision) === filter) &&
    [d.reportedDefect, d.model, d.year, d.make, d.primaryComponent, d.primaryCoverageId].join(" ").toLowerCase().includes(term));

  return (
    <div className="defects">
      <BandHeader
        title="Defect reports"
        count={loading || error ? undefined : defects.length}
        action={
          <button ref={primary} type="button" className="action" onClick={openReport}>
            <Plus size={14} /> New defect
          </button>
        }
      />
      {!loading && !error && defects.length > 0 && <div className="card report-filters" role="group" aria-label="Filter by decision">
        {(Object.keys(verdicts) as CoverageDecision[]).map(key => {
          const { label, color } = verdicts[key];
          return <button key={key} aria-pressed={filter === key} onClick={() => setFilter(filter === key ? null : key)}>
            <strong className="tnum">{defects.filter(d => verdictKey(d.primaryDecision) === key).length}</strong>
            <span><i aria-hidden className="status-point" style={{ color }} />{label}</span>
          </button>;
        })}
      </div>}
      <section className="card reports">
        {error ? <div className="notice" role="alert">{error} <button className="underline" onClick={() => load(true)}>Retry</button></div> : loading ? (
          <div className="p-8 animate-breathe" role="status">Loading defect reports…</div>
        ) : defects.length === 0 ? (
          <div className="p-10 text-center">
            <AlertCircle className="mx-auto mb-3 text-[var(--text-muted)]" />
            <h2 className="font-semibold mb-2">No defects reported yet</h2>
            <button className="text-[var(--accent)]" onClick={openReport}>Report your first defect</button>
          </div>
        ) : <>
          <div className="library-tools">
            <button type="button" onClick={() => { setFilter(null); setSearch(""); }} disabled={!filter && !search}>
              {filter || search ? "Clear filters" : "All reports"}
            </button>
            <span className="tnum" aria-live="polite">{(filter || search) && `${matches.length} of ${defects.length}`}</span>
            <label className="file-search">
              <Search size={16} />
              <input type="search" aria-label="Find a report" placeholder="Find a report" value={search} onChange={e => setSearch(e.target.value)} />
            </label>
          </div>
          {!matches.length && <p className="p-8 text-center">No matching reports</p>}
          {matches.map(d => {
            const vehicle = [d.year, d.make, d.model].filter(Boolean).join(" ") || "Unknown vehicle";
            return <Link className="report-row" href={"/defects/" + d.id} key={d.id}>
              <div><strong>{d.reportedDefect}</strong>
                <small>{[vehicle, d.warrantyType?.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()), d.primaryComponent, d.primaryCoverageId].filter(Boolean).join(" · ")}</small>
              </div>
              {d.createdAt && <time dateTime={d.createdAt}>{new Date(d.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time>}
              <DecisionBadge value={d.primaryDecision} />
              <ChevronRight size={16} aria-hidden />
            </Link>;
          })}
        </>}
      </section>

      {showModal && (
        <NewDefectDialog onClose={closeReport} onCreated={(id) => router.push(`/defects/${id}`)} />
      )}
    </div>
  );
}
