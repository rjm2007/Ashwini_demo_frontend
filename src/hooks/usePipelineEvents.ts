"use client";

import { useEffect, useRef, useState } from "react";
import { getDocumentEvents } from "../lib/api";
import type { PipelineEvent } from "../lib/types";

const TERMINAL_STATES_ACT1 = ["ready_for_review", "awaiting_certification"];
const TERMINAL_STATES_ACT2 = ["processing_complete", "failed"];

function normalizeEvent(raw: Record<string, unknown>): PipelineEvent {
  return {
    id: String(raw.id ?? ""),
    document_id: String(raw.document_id ?? raw.documentId ?? ""),
    act: Number(raw.act) as 1 | 2,
    stage: String(raw.stage ?? ""),
    step_key: String(raw.step_key ?? raw.stepKey ?? ""),
    step_label: String(raw.step_label ?? raw.stepLabel ?? ""),
    status: (raw.status as PipelineEvent["status"]) || "idle",
    detail: (raw.detail as Record<string, unknown>) || {},
    duration_ms: raw.duration_ms != null ? Number(raw.duration_ms) : raw.durationMs != null ? Number(raw.durationMs) : null,
    sequence: Number(raw.sequence ?? 0),
    created_at: String(raw.created_at ?? raw.createdAt ?? "")
  };
}

function act2Started(events: PipelineEvent[]): boolean {
  return events.some((e) => e.act === 2);
}

const POLL_MS = 2000;

/**
 * Poll only while the pipeline can still move. `awaiting_certification` is a
 * resting state (it waits for a human) unless the document is being certified
 * right now or Act 2 has already started.
 */
function shouldPoll(processingStatus: string, events: PipelineEvent[], certifying: boolean): boolean {
  if (!processingStatus) return false; // document not loaded yet — the effect re-runs once it is
  if (TERMINAL_STATES_ACT2.includes(processingStatus)) return false;
  if (TERMINAL_STATES_ACT1.includes(processingStatus) && !certifying && !act2Started(events)) return false;
  return true;
}

export function usePipelineEvents(docId: string, processingStatus: string, certifying = false, repository?: string) {
  const [events, setEvents] = useState<PipelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const eventsRef = useRef<PipelineEvent[]>([]);

  useEffect(() => {
    setEvents([]);
    eventsRef.current = [];
    setError("");
    setLoading(!!docId);
  }, [docId]);

  useEffect(() => {
    if (!docId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const fetchEvents = async () => {
      try {
        const res = await getDocumentEvents(docId);
        const normalized = (Array.isArray(res.data) ? res.data : []).map((e) =>
          normalizeEvent(e as unknown as Record<string, unknown>)
        );
        if (!cancelled) {
          eventsRef.current = normalized;
          setEvents(normalized);
          setError("");
          setLoading(false);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(String(err.response?.data?.message || "Could not load processing events."));
          setLoading(false);
        }
      }
    };

    // One fetch, then schedule the next only while polling is still needed.
    // A terminal status means no timer is ever created.
    const tick = async () => {
      await fetchEvents();
      if (cancelled) return;
      if (repository === "archived" || repository === "rejected") return;
      if (shouldPoll(processingStatus, eventsRef.current, certifying)) {
        timer = setTimeout(tick, POLL_MS);
      }
    };
    tick();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [docId, processingStatus, certifying, repository]);

  return { events, loading, error };
}
