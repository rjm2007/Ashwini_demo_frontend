"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Trash2,
  CircleX,
  Clock,
  FileWarning,
  Flag,
  Info,
  LoaderCircle,
  Shield,
  ShieldCheck,
  ShieldQuestion,
  ShieldX,
} from "lucide-react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  Pin,
  PinOff,
  Search,
  Truck,
  X,
} from "lucide-react";
import { pinLimit, pinError, decisions, type Asset, type Kind, type Warranty } from "@/lib/warranty";
import { warrantiesApi } from "@/lib/api";
import { useWorkspace, useTask } from "./store";

export function To({
  to,
  children,
  className = "",
  title,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const { href } = useWorkspace();
  return (
    <Link className={className} href={href(to)} prefetch={false} title={title}>
      {children}
    </Link>
  );
}
export function Head({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <header className="wa-head">
      <div>
        <h1>{title}</h1>
        {hint && <p>{hint}</p>}
      </div>
      {children}
    </header>
  );
}
export function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <To to={to} className="wa-back">
      <ArrowLeft size={16} />
      {children}
    </To>
  );
}
export function KindBadge({ kind }: { kind: Kind }) {
  return kind === "regular" ? (
    <span className="wa-badge">Regular</span>
  ) : (
    <span className="wa-badge extended">
      <LockKeyhole size={13} /> Extended · Private
    </span>
  );
}
export function AssetIcon({ asset, size = 18 }: { asset: Asset; size?: number }) {
  return asset === "truck" ? (
    <Truck size={size} />
  ) : (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 16V6h18v10h-9m9 0h2M16 16v3M2 16h2" />
      <circle cx="7" cy="17" r="2.5" />
    </svg>
  );
}
export function AssetLabel({ asset }: { asset: Asset | null }) {
  if (!asset) return null;
  return (
    <span className="wa-asset">
      <AssetIcon asset={asset} />
      {asset === "truck" ? "Truck" : "Trailer"}
    </span>
  );
}
export function Busy() {
  return <LoaderCircle aria-label="Working" className="wa-spin" size={17} />;
}
const states = {
  reading: [Busy, "neutral", "Reading…"],
  private: [LockKeyhole, "private", "Private · Ready to use"],
  ready: [Check, "ready", "Ready to use"],
  in_review: [Clock, "amber", "Pending review"],
  reviewer_approved: [Shield, "blue", "Waiting for admin"],
  certified: [ShieldCheck, "green", "Certified"],
  rejected: [CircleX, "red", "Rejected"],
  failed: [FileWarning, "failed", "Could not be read"],
  archived: [Trash2, "neutral", "Deleted"],
  flag: [Flag, "red", "Check type"],
  COVERED: [ShieldCheck, "green", decisions.COVERED],
  POSSIBLY_COVERED: [ShieldQuestion, "amber", decisions.POSSIBLY_COVERED],
  NOT_COVERED: [ShieldX, "red", decisions.NOT_COVERED],
  INFORMATION_ONLY: [Info, "neutral", decisions.INFORMATION_ONLY],
} as const;
export function StatusChip({ state, children }: { state: keyof typeof states; children?: ReactNode }) {
  const [Icon, tone, name] = states[state] ?? [Info, "neutral", "No decision"];
  return (
    <span className={"wa-chip " + tone}>
      <Icon size={16} />
      {children || name}
    </span>
  );
}
export function VinMismatchWarning({ mismatch }: { mismatch?: boolean }) {
  if (!mismatch) return null;
  return (
    <div className="wa-warning" role="alert">
      <Info size={17} />
      This plan names a different VIN than your truck. Check that you uploaded the right plan.
    </div>
  );
}

export function NotReviewed() {
  const id = useId();
  return (
    <span className="wa-review-hint">
      <button type="button" aria-describedby={id} onClick={(e) => e.currentTarget.focus()}
        onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.blur(); }}>
        not reviewed yet
      </button>
      <span id={id} role="tooltip">Only you can use it until our team reviews it.</span>
    </span>
  );
}

export function Status({ doc }: { doc: Warranty }) {
  const { staff } = useWorkspace();
  const state =
    doc.reviewStatus === "archived" || doc.reviewStatus === "rejected"
      ? doc.reviewStatus
      : doc.processingStatus === "failed"
        ? "failed"
        : !doc.usable
          ? "reading"
          : doc.reviewStatus === "private"
            ? "private"
            : !staff && doc.reviewStatus !== "certified"
              ? "ready"
              : doc.reviewStatus;
  return (
    <StatusChip state={state}>
      {!staff &&
        (state === "rejected"
          ? "Rejected by our team"
          : state === "ready"
            ? <>Ready to use · <NotReviewed /></>
            : state === "certified" ? "Certified · Ready to use" : null)}
    </StatusChip>
  );
}
export function PinButton({ id, home = false, prompt = false }: { id: string; home?: boolean; prompt?: boolean }) {
  const { db, pin } = useWorkspace(),
    { busy, run } = useTask();
  const pinned = db.pinIds.includes(id),
    limit = !pinned && db.pinIds.length >= pinLimit;
  const Icon = pinned && home ? PinOff : Pin;
  return (
    <button
      type="button"
      className="wa-btn"
      disabled={busy || limit}
      title={limit ? pinError : pinned ? "Unpin" : "Pin"}
      aria-pressed={pinned}
      onClick={() => run(() => pin(id))}
    >
      {busy ? <Busy /> : <Icon size={15} fill={pinned && !home ? "currentColor" : "none"} />}
      {limit ? "Pin limit reached" : pinned ? (home ? "Unpin" : "Pinned") : prompt ? "Pin it" : "Pin"}
    </button>
  );
}
export function ReadFailureActions({
  documentId,
  vehicleId,
  vehicle,
  primary = false,
}: {
  documentId?: string;
  vehicleId?: string;
  vehicle: string;
  primary?: boolean;
}) {
  const path = "upload?step=2&kind=regular" + (vehicleId ? "&vehicleId=" + vehicleId : "");
  return (
    <div className="wa-actions">
      <To className={primary ? "wa-btn primary" : "wa-link"} to={path}>
        Upload a clear copy
      </To>
      <Support
        id={documentId}
        context={
          "My upload of the maker's warranty for " +
          vehicle +
          " could not be read. Can you help me with this file?"
        }
      />
    </div>
  );
}
export function Support({ context, id }: { context: string; id?: string }) {
  const { busy, run } = useTask();
  const [open, toggle] = useState(false),
    [note, set] = useState(""),
    [sent, done] = useState(false);
  const close = () => {
    if (!busy) toggle(false);
  };
  return (
    <>
      <button
        type="button"
        className="wa-link"
        onClick={() => {
          toggle(true);
          done(false);
          set("");
        }}
      >
        Contact support
      </button>
      {open && (
        <Modal title="Contact support" close={close}>
          {sent ? (
            <>
              <p role="status">Sent. Our team will get back to you by email.</p>
              <button className="wa-btn" onClick={close}>
                Done
              </button>
            </>
          ) : (
            <>
              {context && <p className="wa-muted">{context}</p>}
              <label>
                Message
                <textarea required minLength={5} value={note} rows={5} disabled={busy} onChange={(e) => set(e.target.value)} aria-describedby="support-hint" />
                <small id="support-hint">Enter at least 5 characters.</small>
              </label>
              <div className="wa-footer">
                <button className="wa-btn" onClick={close} disabled={busy}>
                  Cancel
                </button>
                <button
                  className="wa-btn primary"
                  disabled={note.trim().length < 5 || busy}
                  onClick={() =>
                    run(async () => {
                      await warrantiesApi.contact([context, note.trim()].filter(Boolean).join("\n\n"), id);
                      done(true);
                    })
                  }
                >
                  {busy && <Busy />}Send
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const { message } = useWorkspace();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className="wa-modal"
    >
      <div className="wa-stack">
        <div className="wa-row">
          <h2>{title}</h2>
          <button aria-label="Close" type="button" className="icon-button" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
        {message && (
          <p role="alert" className="wa-error">
            {message}
          </p>
        )}
      </div>
    </dialog>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Search make, model or year",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="wa-search">
      <Search size={18} />
      <input
        type="search"
        value={value}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
export function AssetTabs({
  value,
  onChange,
  all = false,
}: {
  value: string;
  onChange: (value: Asset | "") => void;
  all?: boolean;
}) {
  const values: (Asset | "")[] = all ? ["", "truck", "trailer"] : ["truck", "trailer"];
  return (
    <div className="wa-tabs" role="group" aria-label="Vehicle type">
      {values.map((v) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {v ? <AssetLabel asset={v} /> : "All"}
        </button>
      ))}
    </div>
  );
}
export function Pages({
  total,
  limit,
  page,
  set,
}: {
  total: number;
  limit: number;
  page: number;
  set: (n: number) => void;
}) {
  const count = Math.ceil(total / limit);
  if (count <= 1) return null;
  return (
    <div className="wa-pages">
      <button
        className="wa-btn mini"
        aria-label="Previous page"
        onClick={() => set(page - 1)}
        disabled={page <= 1}
      >
        <ChevronLeft size={18} />
      </button>
      {page} of {count}
      <button
        className="wa-btn mini"
        aria-label="Next page"
        onClick={() => set(page + 1)}
        disabled={page >= count}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
export function Steps({ items, step }: { items: string[]; step: number }) {
  return (
    <ol className="wa-steps">
      {items.map((name, i) => (
        <li key={name} aria-current={i === step ? "step" : undefined} className={i <= step ? "active" : ""}>
          <span>{i < step ? <Check size={16} /> : i + 1}</span>
          {name}
        </li>
      ))}
    </ol>
  );
}
export function Missing({ page = false }: { page?: boolean }) {
  return (
    <section className="wa-panel wa-stack">
      <h1>Page not found</h1>
      <p>{page ? "We couldn't find this page." : "This warranty isn't available."}</p>
      <To to="" className="wa-btn primary self-start">
        Go to Home
      </To>
    </section>
  );
}
