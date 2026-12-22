"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
  KeyRound,
  LogOut,
  Menu,
  X,
  RotateCcw,
  Check,
  ArrowRight,
  ChevronDown,
  SlidersHorizontal,
  Ellipsis,
  type LucideIcon,
} from "lucide-react";
import Brand from "@/components/layout/Brand";
import ThemeSwitch from "@/components/ThemeSwitch";
import { people, pending, type Role } from "@/mocks/regularExtended";
import { usePreview } from "./store";
import { Busy } from "./ui";
import { useTask } from "./store";
import "../login.css";
type Entry = [string, string, LucideIcon];
const common: Entry[] = [
  ["library", "Warranty Library", Library],
  ["defects", "Defects", CircleAlert],
];
const driver: Entry[] = [
  ["home", "Home", House],
  ["vehicles", "My Vehicles", Truck],
  ["upload", "Upload", CloudUpload],
  ["warranties", "My Warranties", Files],
  ...common,
];
const staff: Entry[] = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["review", "Review queue", ShieldCheck],
  ["support", "Support", Inbox],
  ["documents", "Documents", Files],
  ["upload", "Upload", CloudUpload],
  ...common,
  ["analytics", "Analytics", ChartNoAxesCombined],
  ["api-keys", "API keys", KeyRound],
];
const roles = Object.keys(people) as Role[];
function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("");
}
export function PreviewLogin({ form = false }: { form?: boolean }) {
  const [role, select] = useState<Role>("user"),
    [forgot, toggle] = useState(false),
    [message, set] = useState("");
  const { busy, run } = useTask(),
    { go } = usePreview();
  return (
    <main className="wa login">
      <section className="login-illustration wa-landscape">
        <Brand />
        <h2>Know what your warranty covers in seconds.</h2>
      </section>
      <section className="login-panel">
        <ThemeSwitch />
        <div className="sign-in">
          <h1>{forgot ? "Reset your password" : "Sign in to Warranty AI"}</h1>
          {!form ? (
            <>
              <p>Choose a sample account to explore the preview.</p>
              <div className="wa-stack tight">
                {roles.map((r) => (
                  <button key={r} className="wa-account" aria-pressed={role === r} onClick={() => select(r)}>
                    <span className="wa-avatar">{initials(people[r].name)}</span>
                    <strong>{people[r].role}</strong>
                    {people[r].name}
                    {role === r && <Check size={18} />}
                  </button>
                ))}
              </div>
              <Link className="wa-btn primary wide" href={"/preview/" + role}>
                Sign in <ArrowRight size={17} />
              </Link>
              <Link className="wa-link mt-5" href="/preview/sign-in">
                Sign in with email
              </Link>
            </>
          ) : (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                if (!/^\S+@\S+\.\S+$/.test(String(data.get("email"))))
                  return set("Enter a valid email address.");
                if (!forgot && !data.get("password")) return set("Enter your password.");
                run(() => (forgot ? set("Check your email for a password reset link.") : go("")));
              }}
            >
              <label htmlFor="mail">Email</label>
              <div className="login-field">
                <input
                  id="mail"
                  type="email"
                  autoComplete="username"
                  name="email"
                  placeholder="alex@example.com"
                />
              </div>
              {!forgot && (
                <>
                  <label htmlFor="pwd">Password</label>
                  <div className="login-field">
                    <input id="pwd" type="password" name="password" autoComplete="current-password" />
                  </div>
                </>
              )}
              {message && (
                <p role="status" className="mt-4">
                  {message}
                </p>
              )}
              <button className="wa-btn primary wide" disabled={busy}>
                {busy && <Busy />}
                {forgot ? "Send reset link" : "Sign in"}
              </button>
              <div className="wa-row mt-5">
                <button
                  className="wa-link"
                  type="button"
                  onClick={() => {
                    toggle(!forgot);
                    set("");
                  }}
                >
                  {forgot ? "Back to sign in" : "Forgot password?"}
                </button>
                <Link href="/preview" className="wa-link">
                  Sample accounts
                </Link>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
function Account() {
  const { person, href, reset } = usePreview(),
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
          focus(
            e.key === "End" ? -1 : e.key === "Home" ? 0 : e.key === "ArrowDown" ? i + 1 : i < 0 ? -1 : i - 1,
          );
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
          <Link role="menuitem" tabIndex={-1} href={href()} onClick={() => toggle(false)}>
            <House size={17} />
            Return to workspace
          </Link>
          <Link role="menuitem" tabIndex={-1} href="/preview" onClick={reset}>
            <LogOut size={17} />
            Sign out
          </Link>
        </div>
      )}
    </div>
  );
}
function Demo() {
  const { role, setControls, reset, go, closeDemo } = usePreview(),
    ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="wa-demo"
        onClick={() => ref.current.showModal()}
        aria-label="Demo controls"
        title="Demo controls"
      >
        <SlidersHorizontal size={16} />
        <span>Demo controls</span>
      </button>
      <dialog
        className="wa-modal wa-tools"
        ref={ref}
        aria-label="Demo controls"
        onClick={(e) => {
          if (e.target === ref.current) closeDemo();
        }}
      >
        <div className="wa-stack">
          <div className="wa-row">
            <h2>Demo controls</h2>
            <button className="icon-button" onClick={closeDemo} aria-label="Close">
              <X size={18} />
            </button>
          </div>
          <div className="wa-stack tight">
            <strong>Preview as</strong>
            <div className="wa-actions">
              {roles.map((r) => (
                <Link
                  className={"wa-btn" + (r === role ? " primary" : "")}
                  key={r}
                  href={"/preview/" + r}
                  onClick={closeDemo}
                >
                  {people[r].role}
                </Link>
              ))}
            </div>
          </div>
          <div ref={setControls} />
          <small>
            Preview only. Files stay on this device. Counts come from sample documents. Checks and messages
            are simulated.
          </small>
          <button
            className="wa-btn"
            onClick={() => {
              reset();
              closeDemo();
              go("");
            }}
          >
            <RotateCcw size={16} />
            Reset preview
          </button>
        </div>
      </dialog>
    </>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const { screen, staff: isStaff, db, href, reset, role } = usePreview(),
    path = usePathname(),
    drawer = useRef<HTMLDialogElement>(null);
  const links = isStaff ? staff.filter(([key]) => key !== "api-keys" || role === "admin") : driver,
    title = links.find((l) => l[0] === screen)?.[1];
  const count = pending(db).filter((d) => role === "admin" || d.reviewStatus === "in_review").length;
  useEffect(() => {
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
            <button
              className="icon-button"
              aria-label="Close navigation"
              onClick={() => drawer.current.close()}
            >
              <X size={18} />
            </button>
          )}
        </div>
        <nav>
          {links.map(([key, name, Icon]) => (
            <Link
              key={key}
              href={href(key)}
              aria-current={screen === key ? "page" : undefined}
              onClick={() => drawer.current.close()}
            >
              <Icon size={19} />
              {name}
              {key === "review" && (
                <span title={role === "admin" ? "Pending review and certification" : "Pending review"}>
                  {count}
                </span>
              )}
              {key === "support" && <span>{db.tickets.filter((t) => t.status === "open").length}</span>}
            </Link>
          ))}
        </nav>
        <div className="wa-side-end">
          <Link href="/preview" onClick={reset}>
            <LogOut size={18} />
            Sign out
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className={"wa wa-shell wa-mock " + (isStaff ? "staff" : "driver")}>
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
          <div className="wa-crumb">
            <strong>{title || "Page not found"}</strong>
          </div>
          <ThemeSwitch />
          <Account />
        </header>
        <main>{children}</main>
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
      <Demo />
    </div>
  );
}
