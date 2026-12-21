"use client";

import { ReactNode, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { getUser, logout } from "@/lib/auth";

// A missing or malformed profile would otherwise crash each useAuth consumer.
function readSession() {
  try {
    const token = localStorage.getItem("token");
    const user = getUser();
    if (token && user && ["admin", "reviewer", "user"].includes(user.role)) {
      return { token, role: user.role, id: user.id, email: user.email };
    }
  } catch {
    // Storage can also be blocked by the browser.
  }
  return null;
}

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const session = readSession();
    if (!session) {
      try { logout(); } catch { /* Storage is blocked. */ }
      window.location.replace("/");
      return;
    }
    setChecking(false);

    // Reset the visible workspace and in-memory data after sign-out or an
    // account change in another tab, including browser back/forward restores.
    function reconcile() {
      const next = readSession();
      if (!next) {
        setChecking(true);
        window.location.replace("/");
      } else if (next.token !== session.token || next.role !== session.role ||
        next.id !== session.id || next.email !== session.email) {
        setChecking(true);
        window.location.reload();
      }
    }
    function onStorage(event: StorageEvent) {
      if (!event.key || event.key === "user" || event.key === "token") reconcile();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", reconcile);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", reconcile);
    };
  }, []);

  if (checking) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg-page)"
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 56,
              height: 56,
              background: "var(--accent)",
              borderRadius: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px"
            }}
          >
            <ShieldCheck size={28} color="var(--accent-fg)" />
          </div>
          <p role="status" style={{ fontSize: 14, color: "var(--text-muted)" }}>Checking your session…</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
