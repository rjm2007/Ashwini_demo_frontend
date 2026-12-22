"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useParams, usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  initialStore,
  people,
  finishReading,
  pinLimit,
  pinError,
  type Store,
  type Role,
} from "@/mocks/regularExtended";

type Context = {
  db: Store;
  setDb: Dispatch<SetStateAction<Store>>;
  notify: (text: string) => void;
  notifyOnArrival: (route: string, text: string) => void;
  reset: () => void;
  controls: HTMLElement;
  setControls: (v: HTMLElement) => void;
  closeDemo: () => void;
  ready: boolean;
};
const Data = createContext<Context>(null);
const key = "warranty.mock.owner.v3";
function save(k: string, data: unknown) {
  try {
    if (data === null) sessionStorage.removeItem(k);
    else sessionStorage.setItem(k, JSON.stringify(data));
  } catch {}
}
function load<T>(k: string, fallback: T): T {
  try {
    return JSON.parse(sessionStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function PreviewProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState(initialStore),
    [ready, start] = useState(false),
    [message, set] = useState("");
  const [controls, setControls] = useState<HTMLElement>(null);
  const arrival = useRef<{ route: string; message: string }>();
  const route = usePathname() + "?" + useSearchParams().toString();
  useEffect(() => {
    setDb(load(key, initialStore()));
    start(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    save(key, db);
    const list = db.documents.filter((d) => d.readyAt && d.processingStatus === "processing");
    const timers = list.map((d) =>
      setTimeout(
        () => setDb((prev) => finishReading(prev, d.documentId)),
        Math.max(0, d.readyAt - Date.now()),
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [db, ready]);
  useEffect(() => {
    const next = arrival.current;
    arrival.current = undefined;
    set(next && next.route === route.split("?")[0] ? next.message : "");
  }, [route]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => set(""), 4000);
      return () => clearTimeout(t);
    }
  }, [message]);
  function reset() {
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith(key))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch {}
    setDb(initialStore());
    set("");
  }
  function closeDemo() {
    controls?.closest("dialog")?.close();
  }
  return (
    <Data.Provider
      value={{
        db,
        setDb,
        ready,
        notify: (s) => set(s.replace(/[.!]+$/, "") + "."),
        notifyOnArrival: (route, message) => {
          arrival.current = { route, message };
        },
        reset,
        setControls,
        controls,
        closeDemo,
      }}
    >
      {ready ? (
        children
      ) : (
        <div role="status" className="p-6">
          Loading…
        </div>
      )}
      {message && (
        <div role="status" className="wa-toast">
          {message}
        </div>
      )}
    </Data.Provider>
  );
}

export function usePreview() {
  const ctx = useContext(Data),
    { path = [] } = useParams<{ path: string[] }>();
  const router = useRouter();
  const role = (Object.hasOwn(people, path[0]) ? path[0] : "user") as Role;
  const href = (screen = "") =>
    "/preview/" + role + (!screen || screen === "home" || screen === "dashboard" ? "" : "/" + screen);
  const go = (screen: string, message?: string) => {
    const route = href(screen);
    if (message) ctx.notifyOnArrival(route, message);
    router.push(route);
  };
  function pin(id: string) {
    const pinned = ctx.db.pins[role].includes(id);
    if (!pinned && ctx.db.pins[role].length >= pinLimit) return ctx.notify(pinError);
    ctx.setDb((prev) => {
      const list = prev.pins[role];
      if (!pinned && (list.length >= pinLimit || list.includes(id))) return prev;
      return {
        ...prev,
        pins: { ...prev.pins, [role]: pinned ? list.filter((x) => x !== id) : [id, ...list] },
      };
    });
    ctx.notify(pinned ? "Warranty unpinned" : "Warranty pinned");
  }
  return {
    ...ctx,
    role,
    staff: role !== "user",
    person: people[role],
    href,
    go,
    pin,
    screen: path[1] || (role === "user" ? "home" : "dashboard"),
    id: path[2],
    action: path[3],
  };
}
export function DemoSlot({ children }: { children: ReactNode }) {
  const { controls } = usePreview();
  return controls ? createPortal(children, controls) : null;
}
export function useTask() {
  const [busy, set] = useState(false),
    timer = useRef<number>();
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      timer.current = undefined;
    },
    [],
  );
  function run(work: () => void) {
    if (timer.current != null) return;
    set(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      set(false);
      work();
    }, 1150);
  }
  return { busy, run };
}
export function useDraft<T>(name: string, initial: T) {
  const { role } = usePreview();
  const k = key + "." + role + "." + name;
  const [data, update] = useState<T>(() => load(k, initial));
  function write(value: T) {
    update(value);
    save(k, value);
  }
  function clear() {
    save(k, null);
    update(initial);
  }
  return [data, write, clear] as const;
}
// Only IDs and selections go in the URL. Text, VINs and descriptions stay in this tab.
export function useFlow() {
  const params = useSearchParams();
  function change(patch: Record<string, string | number>, replace = false) {
    const next = new URLSearchParams(window.location.search);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)));
    window.history[replace ? "replaceState" : "pushState"](null, "", "?" + next);
    if (!replace) window.scrollTo(0, 0);
  }
  return { params, change };
}
