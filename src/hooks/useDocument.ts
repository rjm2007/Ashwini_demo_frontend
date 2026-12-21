"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "../lib/api";
import type { DocumentDetail, DocumentItem } from "../lib/types";

const TERMINAL_STATUSES = ["processing_complete", "failed"];

/**
 * True when nothing will change without a human acting. `awaiting_certification`
 * is terminal unless the document has just been certified (Act 2 is about to
 * start), in which case we keep polling to pick up the transition.
 */
export function isResting(doc: Pick<DocumentItem, "currentRepository" | "processingStatus">): boolean {
  if (["archived", "rejected"].includes(doc.currentRepository)) return true;
  if (TERMINAL_STATUSES.includes(doc.processingStatus)) return true;
  if (["ready_for_review", "awaiting_certification"].includes(doc.processingStatus)) {
    return doc.currentRepository !== "certified";
  }
  return false;
}

export function useDocument(docId: string) {
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const latest = useRef(0);
  const fetchDoc = useCallback(async (fresh = false) => {
    if (!docId) return;
    const request = ++latest.current;
    try {
      const res = await api.get<DocumentDetail>(`/documents/${docId}`, { fresh });
      if (request !== latest.current) return;
      setDoc(res.data);
      setError(null);
    } catch (err: unknown) {
      if (request !== latest.current) return;
      if ((err as { response?: { status?: number } })?.response?.status === 404) setDoc(null);
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to load document";
      setError(String(msg));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchDoc();
    return () => { latest.current++; };
  }, [fetchDoc]);

  useEffect(() => {
    if (!docId || doc?.id !== docId || isResting(doc)) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(async () => {
        await fetchDoc(true);
        if (!cancelled) schedule();
      }, 3000);
    };
    schedule();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [docId, doc, fetchDoc]);

  return { doc: doc?.id === docId ? doc : null, loading, error, refresh: () => fetchDoc(true) };
}
