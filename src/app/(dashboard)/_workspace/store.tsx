"use client";
import {
  createContext,
  use,
  useCallback,
  useMemo,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { getUser, logout } from "@/lib/auth";
import { clearApiCache, warrantiesApi as api, apiMessage } from "@/lib/api";
import { label, reading, type Role } from "@/lib/warranty";
import { emptyStore, loadWorkspace } from "./load";

const Data = createContext<ReturnType<typeof useData>>(null);
const prefix = "warranty.draft.";
function useData() {
  const [profile] = useState(() => getUser() as { id: string; role: Role; name: string; email: string });
  const role = profile.role,
    staff = role !== "user",
    person = {
      ...profile,
      name: profile.name || profile.email,
      role: staff ? (role === "admin" ? "Admin" : "Reviewer") : "Driver",
    };
  const router = useRouter(),
    path = usePathname(),
    params = useSearchParams(),
    edit = params.get("edit");
  const [, route, id, action] = path.split("/");
  const screen = !staff && route === "dashboard" ? "home" : !staff && route === "documents" ? "warranties" : route;
  const allowed = !(
    (staff && ["vehicles", "warranties"].includes(screen)) ||
    (!staff && ["review", "support", "analytics", "api-keys", "chat"].includes(screen)) ||
    (screen === "api-keys" && role !== "admin")
  );
  const [snapshot, show] = useState(() => ({ path: "", db: emptyStore(), error: "" }));
  const [message, notify] = useState("");
  const [openTickets, setTotal] = useState<number>();
  // The count endpoint also sends the newest ticket body. Keep it out of polling and unrelated refreshes.
  const refreshTicketCount = useCallback(async () => {
    if (!staff) return;
    try {
      setTotal((await api.tickets("open", 1, 1)).total);
    } catch {
      setTotal(undefined);
    }
  }, [staff]);
  useEffect(() => {
    let here = true;
    queueMicrotask(() => {
      if (here) void refreshTicketCount();
    });
    return () => {
      here = false;
    };
  }, [refreshTicketCount, screen === "support"]);
  const sequence = useRef(0),
    arrival = useRef<string>(),
    routeKey = path + "?" + (edit || "");
  const read = useCallback(async () => {
    try {
      const db = await loadWorkspace(role, screen, id, edit);
      return { path: routeKey, db, error: "" };
    } catch (error) {
      return { path: routeKey, db: emptyStore(), error: apiMessage(error) };
    }
  }, [role, screen, id, routeKey, edit]);
  // Suspend the App Router transition, keeping the current screen mounted until
  // its replacement has data. Only share requests across retries of this render.
  const [pending] = useState(() => new Map<string, ReturnType<typeof read>>());
  if (allowed && snapshot.path && snapshot.path !== routeKey) {
    if (!pending.has(routeKey)) pending.set(routeKey, read());
    show(use(pending.get(routeKey)));
  }
  const refresh = useCallback(async () => {
    if (!allowed) return;
    const request = ++sequence.current;
    const next = await read();
    if (request === sequence.current) show(next);
  }, [allowed, read]);
  useEffect(() => {
    pending.clear();
    notify(arrival.current || "");
    arrival.current = undefined;
    let here = true;
    if (!snapshot.path) {
      queueMicrotask(() => {
        if (here) void refresh();
      });
    }
    return () => {
      here = false;
      sequence.current++;
    };
  }, [refresh]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 5000);
      return () => clearTimeout(t);
    }
  }, [message]);
  const { db } = snapshot;
  useEffect(() => {
    if (snapshot.path !== routeKey || snapshot.error) return;
    const active =
      db.documents.some((d) => d.reviewStatus !== "archived" && d.reviewStatus !== "rejected" && reading(d)) ||
      Object.values(db.warranties).some((w) => reading(w.regular) || w.extended.some(reading)) ||
      (["review", "dashboard"].includes(screen) && db.queue.some(reading));
    if (active) {
      const t = setTimeout(refresh, 5000);
      return () => clearTimeout(t);
    }
  }, [snapshot, routeKey, db, refresh, screen]);
  const href = (target = "") => {
    if (["", "dashboard", "home"].includes(target)) return "/dashboard";
    // Carry list filters only between a list and its detail pages, never into forms.
    const [section, detail] = target.split("/");
    if (section === screen && !target.includes("?") && id !== "new" && detail !== "new" &&
        ["documents", "library", "warranties", "review", "defects"].includes(section)) {
      const query = params.toString();
      if (query) return "/" + target + "?" + query;
    }
    return "/" + target;
  };
  function go(target: string, toast?: string) {
    arrival.current = toast;
    router.push(href(target));
  }
  function reset() {
    clearApiCache();
    logout();
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith(prefix + profile.id + "."))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch {}
  }
  async function pin(documentId: string) {
    const remove = db.pinIds.includes(documentId);
    try {
      await api.pin(documentId, remove);
      notify(remove ? "Warranty unpinned." : "Warranty pinned.");
    } finally {
      const pinned = await api.pins();
      show((prev) =>
        prev.path !== routeKey
          ? prev
          : { ...prev, db: { ...prev.db, pinned, pinIds: pinned.map((d) => d.documentId) } },
      );
    }
  }
  // Only show a unit ID when the make, model and year cannot distinguish two saved vehicles.
  const ambiguousVehicles = useMemo(() => {
    const seen = new Set<string>(),
      duplicates = new Set<string>();
    for (const vehicle of db.vehicles) {
      if (vehicle.vin || vehicle.nickname) continue;
      const name = label(vehicle);
      if (seen.has(name)) duplicates.add(name);
      seen.add(name);
    }
    return duplicates;
  }, [db.vehicles]);
  return {
    ambiguousVehicles,
    role,
    staff,
    openTickets,
    refreshTicketCount,
    screen,
    id,
    action,
    person,
    db,
    href,
    go,
    notify,
    reset,
    pin,
    refresh,
    message,
    allowed,
    error: snapshot.error,
    ready: snapshot.path === routeKey,
  };
}
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const data = useData();
  return (
    <Data.Provider value={data}>
      {children}
      {data.message && (
        <div role="status" className="wa-toast">
          {data.message}
        </div>
      )}
    </Data.Provider>
  );
}
export function useWorkspace() {
  return useContext(Data);
}
export function useTask() {
  const { notify } = useWorkspace();
  const [busy, set] = useState(false);
  const lock = useRef(false);
  async function run(work: () => unknown) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    notify("");
    try {
      await work();
    } catch (e) {
      notify(apiMessage(e));
    } finally {
      set(false);
      lock.current = false;
    }
  }
  return { busy, run };
}
export function useDraft<T>(name: string, initial: T) {
  const { person } = useWorkspace();
  const key = prefix + person.id + "." + name;
  const [data, update] = useState<T>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  function write(next: T) {
    update(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  function clear() {
    try {
      sessionStorage.removeItem(key);
    } catch {}
    update(initial);
  }
  return [data, write, clear] as const;
}
// Replace the current history entry so Back restores the list in one navigation.
export function useListFilter<T extends string | number | boolean>(key: string, fallback: T) {
  const { params, change } = useFlow();
  const raw = params.get(key);
  const initial = raw == null ? fallback
    : typeof fallback === "boolean" ? raw === "true"
    : typeof fallback === "number" ? (Number.isSafeInteger(+raw) && +raw > 0 ? +raw : fallback)
    : raw;
  const [value, set] = useState<T>(initial as T);
  function update(next: T) {
    set(next);
    change({ [key]: next === fallback ? "" : String(next) }, true);
  }
  return [value, update] as const;
}

export function useFlow() {
  const params = useSearchParams();
  function change(patch: Record<string, string | number>, replace = false) {
    const next = new URLSearchParams(window.location.search);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)));
    window.history[replace ? "replaceState" : "pushState"](null, "", window.location.pathname + (next.size ? "?" + next : ""));
    if (!replace) window.scrollTo(0, 0);
  }
  return { params, change };
}
