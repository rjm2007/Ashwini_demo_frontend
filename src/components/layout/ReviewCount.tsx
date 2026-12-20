"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";

type Queue = { count?: number; error?: string };
const ReviewContext = createContext<Queue>({});
export const useReviewCount = () => useContext(ReviewContext);

export default function ReviewCount({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [queue, setQueue] = useState<Queue>({});
  const allowed = user?.role === "admin" || user?.role === "reviewer";
  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const load = (fresh = false) => api.get("/review/pending", { fresh })
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error();
        if (!cancelled) setQueue({ count: data.length });
      })
      .catch(err => {
        if (!cancelled) setQueue({ error: String(err.response?.data?.message || "Queue unavailable") });
      });
    load();
    const id = setInterval(() => load(true), 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, [allowed]);
  return <ReviewContext.Provider value={allowed ? queue : {}}>{children}</ReviewContext.Provider>;
}
