"use client";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  Truck,
  CloudUpload,
  Files,
  Library,
  CircleAlert,
  ShieldCheck,
  Inbox,
  LayoutDashboard,
  ChartNoAxesCombined,
  LogOut,
  Menu,
  X,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  ArrowUpRight,
  ChevronRight,
  Ellipsis,
  type LucideIcon,
} from "lucide-react";
import ThemeSwitch from "@/components/ThemeSwitch";
import Brand from "@/components/layout/Brand";

import { useWorkspace } from "./store";
import { Busy, Missing } from "./ui";
type Entry = [string, string, LucideIcon];
const common: Entry[] = [
  ["library", "Warranty Library", Library],
  ["defects", "Defects", CircleAlert],
];
const driver: Entry[] = [
  ["home", "Home", House],
  ["vehicles", "My Vehicles", Truck],
  common[1],
  ["warranties", "My Warranties", Files],
  common[0],
  ["upload", "Upload", CloudUpload],
];
const staff: Entry[] = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["review", "Review queue", ShieldCheck],
  ["support", "Support", Inbox],
  common[1],
  ["analytics", "Analytics", ChartNoAxesCombined],
  ["documents", "Documents", Files],
  common[0],
  ["upload", "Upload", CloudUpload],
];

function PageSearch({ links }: { links: Entry[] }) {
  const { href, staff } = useWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, highlight] = useState(0);
  const [modifier, setModifier] = useState("Ctrl");
  const shortcuts: Entry[] = [["defects/new", "Report a defect", Plus]];
  if (!staff) shortcuts.push(["vehicles/new", "Add vehicle", Plus]);
  const results = [...links, ...shortcuts].filter(([key, label]) =>
    (label + " " + key).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const open = () => {
    setQuery("");
    highlight(0);
    dialog.current.showModal();
    dialog.current.querySelector("input")?.focus();
  };
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier("⌘");
    const shortcut = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  return (
    <>
      <button type="button" className="wa-find" aria-label="Search pages" aria-haspopup="dialog" onClick={open}>
        <Search size={16} />
        <span>Search pages</span>
        <kbd>{modifier} K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="wa-find-dialog"
        aria-label="Search pages"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <div className="wa-find-field">
            <Search size={20} />
            <input
              autoComplete="off"
              aria-label="Search pages and actions"
              placeholder="Search pages and actions"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                highlight(0);
              }}
              onKeyDown={(e) => {
                const items = dialog.current.querySelectorAll("a");
                if (!items.length) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  items[active]?.click();
                }
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                  e.preventDefault();
                  const i = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
                  highlight(i);
                  items[i].scrollIntoView({ block: "nearest" });
                }
              }}
            />
            <button className="icon-button" aria-label="Close search" onClick={() => dialog.current.close()}>
              <X size={19} />
            </button>
          </div>
          <nav aria-label="Search results">
            {results.map(([key, name, Icon], i) => (
              <Link
                href={href(key)}
                key={key}
                onMouseMove={() => highlight(i)}
                data-active={active === i}
                onFocus={() => highlight(i)}
                onClick={() => dialog.current.close()}
              >
                <Icon size={18} />
                {name}
                <ArrowUpRight size={16} />
              </Link>
            ))}
            {!results.length && <p role="status">No matching pages or actions.</p>}
          </nav>
        </div>
      </dialog>
    </>
  );
}
function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
function Account() {
  const { person, reset } = useWorkspace(),
    [open, toggle] = useState(false),
    profile = useRef<HTMLDivElement>(null),
    path = usePathname();
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    toggle(false);
  }, [path]);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!profile.current?.contains(e.target as Node)) toggle(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  function focus(i: number) {
    requestAnimationFrame(() => {
      const items = profile.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
      if (items?.length) items[(i + items.length) % items.length].focus();
    });
  }
  return (
    <div
      className="wa-profile"
      ref={profile}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          toggle(false);
          trigger.current.focus();
        }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          const i = Array.from(profile.current.querySelectorAll('[role="menuitem"]')).indexOf(
            document.activeElement,
          );
          toggle(true);
          focus(e.key === "End" ? -1 : e.key === "Home" ? 0 : e.key === "ArrowDown" ? i + 1 : i < 0 ? -1 : i - 1);
        }
      }}
    >
      <button
        ref={trigger}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={person.name + " · " + person.role + " account"}
        onClick={() => {
          toggle(!open);
          if (!open) focus(0);
        }}
      >
        <span className="wa-avatar">{initials(person.name)}</span>
        <span>
          <strong>{person.name}</strong>
          <small>{person.role}</small>
        </span>
        <ChevronDown size={15} />
      </button>
      {open && (
        <div role="menu" className="wa-pop" aria-label="Account">
          <small>
            {person.name} · {person.role}
          </small>
          <Link role="menuitem" tabIndex={-1} href="/" onClick={reset}>
            <LogOut size={17} />
            Sign out
          </Link>
        </div>
      )}
    </div>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const { screen, staff: isStaff, db, href, reset, role } = useWorkspace(),
    path = usePathname(),
    drawer = useRef<HTMLDialogElement>(null);
  const [compact, collapse] = useState(false);
  useEffect(() => {
    try {
      collapse(localStorage.getItem("warranty-ai.compact") === "true");
    } catch {}
  }, []);
  function toggleSidebar() {
    collapse(!compact);
    try {
      localStorage.setItem("warranty-ai.compact", String(!compact));
    } catch {}
  }
  const links = isStaff ? staff : driver,
    title = links.find((l) => l[0] === screen)?.[1];
  const { allowed, ready, error, refresh, openTickets, id, action } = useWorkspace();
  const nested =
    id &&
    {
      vehicles: id === "new" ? "Add vehicle" : action === "edit" ? "Edit vehicle" : "Vehicle details",
      defects: id === "new" ? "Report a defect" : "Defect details",
      warranties: "Warranty details",
      documents: "Document details",
      library: "Warranty details",
      review: "Warranty review",
    }[screen];
  const count = db.queue.filter((d) => role === "admin" || d.reviewStatus === "in_review").length;
  useLayoutEffect(() => {
    drawer.current.close();
    window.scrollTo(0, 0);
  }, [path]);
  function nav(mobile = false) {
    return (
      <div className="wa-navigation">
        <div className="wa-brand">
          <Link href={href()} onClick={() => drawer.current.close()}>
            <Brand />
          </Link>
          {mobile && (
            <button className="icon-button" aria-label="Close navigation" onClick={() => drawer.current.close()}>
              <X size={18} />
            </button>
          )}
        </div>
        <nav>
          {links.map(([key, name, Icon], i) => (
            <Fragment key={key}>
              {(i === 0 || key === "documents" || key === "warranties") && (
                <div className="wa-nav-label">{i === 0 ? "Workspace" : "Warranties"}</div>
              )}
              <Link
                title={compact && !mobile ? name : undefined}
                aria-label={name}
                href={href(key)}
                aria-current={screen === key ? "page" : undefined}
                onClick={() => drawer.current.close()}
              >
                <Icon size={19} />
                <span className="wa-link-text">{name}</span>
                {key === "review" && (
                  <span title={role === "admin" ? "Pending review and certification" : "Pending review"}>
                    {count}
                  </span>
                )}
                {key === "support" && openTickets != null && <span>{openTickets}</span>}
              </Link>
            </Fragment>
          ))}
        </nav>
        <div className="wa-side-end">
          <Link href="/" onClick={reset} aria-label="Sign out" title="Sign out">
            <LogOut size={18} />
            <span className="wa-link-text">Sign out</span>
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className={"wa wa-shell wa-live " + (isStaff ? "staff" : "driver") + (compact ? " wa-compact" : "")}>
      <aside className="wa-side">{nav()}</aside>
      <dialog
        ref={drawer}
        className="wa-drawer"
        aria-label="Navigation"
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        {nav(true)}
      </dialog>
      <div className="wa-work">
        <header className="wa-top">
          <button
            className="wa-menu icon-button"
            aria-label="Open navigation"
            onClick={() => drawer.current.showModal()}
          >
            <Menu size={21} />
          </button>
          <button
            type="button"
            className="icon-button wa-collapse"
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!compact}
            onClick={toggleSidebar}
          >
            {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <div className="wa-crumb">
            {nested && (
              <>
                <Link href={href(screen)}>{title}</Link>
                <ChevronRight size={14} />
              </>
            )}
            <strong>
              {nested ||
                title ||
                { "api-keys": "API keys", analytics: "Analytics", chat: "Chat" }[screen] ||
                "Page not found"}
            </strong>
          </div>
          <PageSearch links={links} />
          <ThemeSwitch />
          <Account />
        </header>
        <main>
          {!allowed ? (
            <Missing page />
          ) : !ready ? (
            <div role="status" className="wa-line wa-loading">
              <Busy /> Loading…
            </div>
          ) : error ? (
            <section role="alert" className="wa-panel wa-stack">
              <p>{error}</p>
              <button className="wa-btn self-start" onClick={refresh}>
                Try again
              </button>
              <Link className="wa-link" href={href()}>
                Return to workspace
              </Link>
            </section>
          ) : (
            children
          )}
        </main>
      </div>
      {!isStaff && (
        <nav className="wa-bottom" aria-label="Main navigation">
          {[driver[0], driver[1], common[1], common[0]].map(([key, name, Icon]) => (
            <Link href={href(key)} key={key} aria-current={screen === key ? "page" : undefined}>
              <Icon size={20} />
              {name.replace(/My |Warranty /, "")}
            </Link>
          ))}
          <button onClick={() => drawer.current.showModal()}>
            <Ellipsis size={20} />
            More
          </button>
        </nav>
      )}
    </div>
  );
}
