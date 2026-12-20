"use client";

import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";
import type { DocumentDetail } from "../lib/types";

const TERMINAL_STATUSES = ["processing_complete", "failed"];

/**
 * True when nothing will change without a human acting. `awaiting_certification`
 * is terminal unless the document has just been certified (Act 2 is about to
 * start), in which case we keep polling to pick up the transition.
 */
function isResting(doc: DocumentDetail): boolean {
  if (TERMINAL_STATUSES.includes(doc.processingStatus)) return true;
  if (doc.processingStatus === "awaiting_certification") {
    return doc.currentRepository !== "certified";
  }
  return false;
}

export function useDocument(docId: string) {
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDoc = useCallback(async (fresh = false) => {
    if (!docId) return;
    try {
      const res = await api.get<DocumentDetail>(`/documents/${docId}`, { fresh });
      setDoc(res.data);
      setError(null);
    } catch (err: unknown) {
      if ((err as { response?: { status?: number } })?.response?.status === 404) setDoc(null);
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to load document";
      setError(String(msg));
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    setLoading(true);
    fetchDoc();
  }, [fetchDoc]);

  useEffect(() => {
    if (!docId || !doc) return;
    if (isResting(doc)) return;

    const interval = setInterval(() => fetchDoc(true), 3000); // live while processing
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, doc?.processingStatus, doc?.currentRepository, fetchDoc]);

  return { doc: doc?.id === docId ? doc : null, loading, error, refresh: () => fetchDoc(true) };
}
