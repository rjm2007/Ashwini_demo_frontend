"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Files, UploadCloud, Settings, KeyRound, LogOut, PanelLeftClose,
  PanelLeftOpen, CircleAlert, Phone, History, ShieldCheck, ChartNoAxesCombined, X, type LucideIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { logout } from "@/lib/auth";
import Brand from "./layout/Brand";
import { useReviewCount } from "./layout/ReviewCount";

type Item = { href: string; icon: LucideIcon; title: string; roles?: string[] };
const groups: { label: string; items: Item[] }[] = [
  { label: "Workspace", items: [
    { href: "/dashboard", icon: LayoutDashboard, title: "Dashboard" },
    { href: "/documents", icon: Files, title: "Documents" },
    { href: "/upload", icon: UploadCloud, title: "Upload" },
  ] },
  { label: "Coverage", items: [
    { href: "/defects", icon: CircleAlert, title: "Defects" },
    { href: "/review", icon: ShieldCheck, title: "Review queue", roles: ["admin", "reviewer"] },
    { href: "/analytics", icon: ChartNoAxesCombined, title: "Analytics", roles: ["admin", "reviewer"] },
  ] },
  { label: "Voice", items: [
    { href: "/call", icon: Phone, title: "Voice call" },
    { href: "/call-logs", icon: History, title: "Call logs" },
  ] },
  { label: "Account", items: [
    { href: "/settings", icon: Settings, title: "Settings", roles: ["admin"] },
    { href: "/api-keys", icon: KeyRound, title: "API keys", roles: ["admin"] },
  ] },
];

export function navigation(role: string) {
  return groups.map(group => ({ ...group, items: group.items.filter(i => !i.roles || i.roles.includes(role)) }));
}

export default function Sidebar({ compact, toggle, close }: { compact?: boolean; toggle?: () => void; close?: () => void }) {
  const { user } = useAuth();
  const { count } = useReviewCount();
  const path = usePathname();
  return <>
    <div className="side-head">
      <Brand compact={compact} />
      {close && <button className="icon-button" aria-label="Close navigation" onClick={close}><X size={19} /></button>}
    </div>
    <nav aria-label="Main">
      {navigation(user?.role).map(group => <section key={group.label}>
        {!compact && <h2 className="eyebrow">{group.label}</h2>}
        {group.items.map(({ href, icon: Icon, title }) => (
          <Link key={href} href={href} onClick={close} title={title} aria-label={title}
            aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
            <Icon size={18} strokeWidth={1.8} />
            {!compact && title}
            {!compact && href === "/review" && !!count && <span className="queue-count tnum">{count}</span>}
          </Link>
        ))}
      </section>)}
    </nav>
    {!compact && <div aria-hidden className="side-bridge" />}
    <div className="side-foot">
      {toggle && <button className="icon-button" onClick={toggle} aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}>
        {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
      </button>}
      <button aria-label="Sign out" title="Sign out" onClick={() => { logout(); window.location.href = "/"; }}>
        <LogOut size={17} />{!compact && "Sign out"}
      </button>
    </div>
  </>;
}
