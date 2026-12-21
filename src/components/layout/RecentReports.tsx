"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import type { Defect } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";

type Shortcut = { id: string; vehicle: string; issue: string };
const Recent = createContext<Shortcut[]>([]);
const Remember = createContext<(data: Defect | Defect[]) => void>(() => {});
export const useRecentReports = () => useContext(Recent);

// Reuse reports already returned by the driver’s pages. No extra requests or persistent history.
export function useRememberReports(data: Defect | Defect[] | null | undefined) {
  const remember = useContext(Remember);
  useEffect(() => {
    if (data) remember(data);
  }, [data, remember]);
}

export default function RecentReports({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const driver = user?.role === "user";
  const [recent, setRecent] = useState<Shortcut[]>([]);
  const remember = useCallback((data: Defect | Defect[]) => {
    if (!driver) return;
    const rows = (Array.isArray(data) ? data : [data]).filter(d =>
      d?.id && (!d.createdBy || !user.id || d.createdBy === user.id)
    ).slice(0, 3).map(d => ({
      id: d.id,
      vehicle: [d.year, d.make, d.model].filter(Boolean).join(" ") || "Defect report",
      issue: d.reportedDefect,
    }));
    setRecent(previous => Array.isArray(data) ? rows :
      [...rows, ...previous.filter(row => row.id !== data.id)].slice(0, 3));
  }, [driver, user]);
  return <Remember.Provider value={remember}>
    <Recent.Provider value={driver ? recent : []}>{children}</Recent.Provider>
  </Remember.Provider>;
}
