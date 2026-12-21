"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import Sidebar, { navigation } from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import ProtectedRoute from "@/components/ProtectedRoute";
import RecentReports from "@/components/layout/RecentReports";
import ReviewCount from "@/components/layout/ReviewCount";
import "./shell.css";

// Mirror sidebar visibility on direct navigation, before mounting data-fetching pages.
function AccessiblePage({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const route = usePathname().split("/")[1];
  if (!user) return null;
  if (route !== "chat" && !navigation(user.role).some(group => group.items.some(item => item.href === "/" + route))) {
    return <div className="notice m-6">This page is unavailable. <Link className="underline" href="/documents">Go to documents</Link></div>;
  }
  return <>{children}</>;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDialogElement>(null);
  const [compact, setCompact] = useState(false);
  const pathname = usePathname();
  useEffect(() => { menu.current?.close(); }, [pathname]);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1080px)");
    function onResize() {
      if (!mobile.matches) menu.current?.close();
    }
    mobile.addEventListener("change", onResize);
    return () => mobile.removeEventListener("change", onResize);
  }, []);
  return (
    <ProtectedRoute>
      <ReviewCount><RecentReports>
        <div className="workspace">
          <a className="skip" href="#content">Skip to content</a>
          <aside className={compact ? "sidebar compact" : "sidebar"}>
            <Sidebar compact={compact} toggle={() => setCompact(!compact)} />
          </aside>
          <dialog ref={menu} className="drawer" aria-label="Navigation"
            onClick={e => { if (e.target === menu.current) menu.current.close(); }}>
            <div className="sidebar"><Sidebar close={() => menu.current?.close()} /></div>
          </dialog>
          <div className="workspace-body">
            <Topbar openMenu={() => menu.current?.showModal()} />
            <main id="content" tabIndex={-1}><AccessiblePage>{children}</AccessiblePage></main>
          </div>
        </div>
      </RecentReports></ReviewCount>
    </ProtectedRoute>
  );
}
