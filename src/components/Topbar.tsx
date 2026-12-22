"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { logout } from "@/lib/auth";
import { ChevronDown, ChevronRight, LogOut, Menu, Search, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import ThemeSwitch from "./ThemeSwitch";
import WorkspaceGuide from "./WorkspaceGuide";
import { navigation } from "./Sidebar";

const details: Record<string, string> = {
  documents: "Warranty", review: "Review document", defects: "Coverage check",
};

export default function Topbar({ openMenu }: { openMenu: () => void }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [, route, id] = pathname.split("/");
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const account = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { setExpanded(false); }, [pathname]);
  useEffect(() => {
    if (!expanded) return;
    function outside(event: Event) {
      if (!account.current?.contains(event.target as Node)) setExpanded(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExpanded(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);

  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [isMac, setIsMac] = useState(false);
  const groups = navigation(user?.role);
  const items = groups.flatMap(g => g.items);
  const group = groups.find(g => g.items.some(i => i.href === "/" + route));
  const title = items.find(i => i.href === "/" + route)?.title || (route === "chat" ? "Warranty" : "Warranty AI");
  const results = items.filter(i => i.title.toLowerCase().includes(query.trim().toLowerCase()));

  function openSearch() {
    setExpanded(false);
    setQuery("");
    setIndex(0);
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
  }
  useEffect(() => { dialog.current?.close(); }, [pathname]);
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && !e.isComposing && e.key.toLowerCase() === "k") {
        if (!dialog.current?.open && document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
        e.preventDefault();
        if (!e.repeat) {
          if (dialog.current?.open) dialog.current.close();
          else openSearch();
        }
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (dialog.current?.open) document.getElementById("option-" + index)?.scrollIntoView({ block: "nearest" });
  }, [index, query]);
  const name = typeof user?.email === "string" ? user.email.split("@")[0] : "";
  const roleLabel = user?.role === "user" ? "Driver" : user?.role;
  const showName = name && name.toLowerCase() !== roleLabel?.toLowerCase();
  return <header className="topbar">
    <button className="icon-button menu-trigger" aria-label="Open navigation" aria-haspopup="dialog" onClick={openMenu}><Menu size={20} /></button>
    <nav aria-label="Breadcrumb">
      {id && details[route] ? <><Link href={"/" + route}>{title}</Link><ChevronRight size={14} />{details[route]}</> : <>{group && <span className="crumb-group">{group.label}<ChevronRight size={14} /></span>}{title}</>}
    </nav>
    <button className="search-trigger" aria-label="Search pages" aria-keyshortcuts="Meta+k Control+k" aria-haspopup="dialog" onClick={openSearch}>
      <Search size={16} /><span>Search pages</span><kbd>{isMac ? "⌘ K" : "Ctrl K"}</kbd>
    </button>
    <WorkspaceGuide route={route} detail={!!id} role={user?.role} />
    <ThemeSwitch />
    <div className="account" ref={account}>
      <button type="button" className="account-trigger" ref={trigger} aria-expanded={expanded}
        aria-controls="account-actions" aria-label={`Account options for ${user?.email ?? name}`}
        onClick={() => setExpanded(value => !value)}>
        <span className="avatar">{(name || user?.role || "•").slice(0, 2).toUpperCase()}</span>
        <span className="account-name">{showName ? <>{name}<small>{roleLabel}</small></> : <span className="capitalize">{roleLabel}</span>}</span>
        <ChevronDown size={15} aria-hidden />
      </button>
      <div id="account-actions" className="account-actions" hidden={!expanded}>
        <p>{user?.email}<small className="capitalize">{roleLabel}</small></p>
        <button type="button" onClick={() => { logout(); window.location.replace("/"); }}><LogOut size={16}/>Sign out</button>
      </div>
    </div>
    <dialog className="palette" ref={dialog} aria-label="Search pages"
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="palette-input">
        <Search size={18} />
        <input role="combobox" aria-expanded="true" aria-label="Search pages" aria-controls="page-results"
          aria-activedescendant={results.length ? "option-" + index : undefined}
          placeholder="Go to a page…" value={query}
          onChange={e => { setQuery(e.target.value); setIndex(0); }}
          onKeyDown={e => {
            if (!results.length || e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setIndex((index + results.length + (e.key === "ArrowUp" ? -1 : 1)) % results.length);
            } else if (e.key === "Enter" && results[index]) {
              dialog.current?.close();
              router.push(results[index].href);
            }
          }} />
        <button className="icon-button" onClick={() => dialog.current?.close()} aria-label="Close search"><X size={17} /></button>
      </div>
      <div id="page-results" role="listbox" aria-label="Pages">
        {results.map(({ href, icon: Icon, title }, i) =>
          <Link id={"option-" + i} key={href} href={href} role="option" tabIndex={-1} aria-selected={i === index}
            onClick={() => dialog.current?.close()}><Icon size={17} />{title}</Link>)}
      </div>
      {!results.length && <p className="p-4" role="status">No matching pages</p>}
    </dialog>
  </header>;
}
