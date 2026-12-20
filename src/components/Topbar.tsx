"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Menu, Search, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { navigation } from "./Sidebar";

const details: Record<string, string> = {
  documents: "Warranty", review: "Review document", defects: "Coverage check",
  "call-logs": "Call details",
};

export default function Topbar({ openMenu }: { openMenu: () => void }) {
  const { user } = useAuth();
  const [, route, id] = usePathname().split("/");
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const groups = navigation(user?.role);
  const items = groups.flatMap(g => g.items);
  const group = groups.find(g => g.items.some(i => i.href === "/" + route));
  const title = items.find(i => i.href === "/" + route)?.title || (route === "chat" ? "Warranty" : "Fixyee");
  const results = items.filter(i => i.title.toLowerCase().includes(query.trim().toLowerCase()));

  function openSearch() {
    setQuery("");
    setIndex(0);
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        openSearch();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (dialog.current?.open) document.getElementById("option-" + index)?.scrollIntoView({ block: "nearest" });
  }, [index, query]);
  const name = user?.email?.split("@")[0] || "";
  return <header className="topbar">
    <button className="icon-button menu-trigger" aria-label="Open navigation" onClick={openMenu}><Menu size={20} /></button>
    <nav aria-label="Breadcrumb">
      {id && details[route] ? <><Link href={"/" + route}>{title}</Link><ChevronRight size={14} />{details[route]}</> : <>{group && <span className="crumb-group">{group.label}<ChevronRight size={14} /></span>}{title}</>}
    </nav>
    <button className="search-trigger" aria-label="Search pages" onClick={openSearch}>
      <Search size={16} /><span>Search pages</span><kbd>⌘ K</kbd>
    </button>
    <Link className="account" aria-label="Account settings" title={user?.email} href="/settings">
      <span className="avatar">{(name || user?.role || "•").slice(0, 2).toUpperCase()}</span>
      <span className="account-name">{name}<small>{user?.role === "user" ? "Driver" : user?.role}</small></span>
    </Link>
    <dialog className="palette" ref={dialog} aria-label="Search pages"
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="palette-input">
        <Search size={18} />
        <input role="combobox" aria-expanded="true" aria-label="Search pages" aria-controls="page-results"
          aria-activedescendant={results.length ? "option-" + index : undefined}
          placeholder="Go to a page…" value={query}
          onChange={e => { setQuery(e.target.value); setIndex(0); }}
          onKeyDown={e => {
            if (!results.length) return;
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
