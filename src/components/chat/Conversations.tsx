"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import api from "@/lib/api";

type Session = { id: string; title?: string; createdAt?: string; lastMessageAt?: string };

export default function Conversations({ selected }: { selected?: string }) {
  const [sessions, setSessions] = useState<Session[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/query/sessions").then(({ data }) => {
      if (active) setSessions(Array.isArray(data) ? data : []);
    }).catch(err => {
      if (active) setError(String(err.response?.data?.message || "Could not load conversations."));
    });
    return () => { active = false; };
  }, [selected]);
  return <aside className={selected ? "conversation-list hidden md:flex" : "conversation-list flex"}>
    <header>
      <h1 className="font-semibold">Conversations</h1>
      <Link className="action" href="/chat/new"><Plus size={15} />New chat</Link>
    </header>
    {error ? <p role="alert" className="notice">{error}</p>
      : !sessions ? <p className="p-4 animate-breathe" role="status">Loading chats…</p>
      : !sessions.length ? <p className="p-4 text-[var(--text-muted)]">No conversations yet</p>
      : sessions.map(s => {
        const date = s.lastMessageAt || s.createdAt;
        return <Link key={s.id} href={"/chat/" + s.id} aria-current={selected === s.id ? "page" : undefined}>
          <p className="truncate">{s.title || "Untitled chat"}</p>
          {date && <time className="text-xs text-[var(--text-muted)]" dateTime={date}>{new Date(date).toLocaleString()}</time>}
        </Link>;
      })}
  </aside>;
}
