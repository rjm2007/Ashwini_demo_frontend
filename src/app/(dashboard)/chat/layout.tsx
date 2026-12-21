"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

// Drivers (role "user") never see /chat or /chat/[sessionId]: they ask about
// their truck through a defect. Render nothing until the role is known so the
// page does not flash before the redirect.
export default function ChatLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const isStaff = user?.role === "admin" || user?.role === "reviewer";

  useEffect(() => {
    if (user && !isStaff) router.replace("/defects");
  }, [user, isStaff, router]);

  if (!isStaff) return null;
  return <>{children}</>;
}
