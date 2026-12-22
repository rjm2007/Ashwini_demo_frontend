import { Suspense, type ReactNode } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Shell } from "./_workspace/Shell";
import { WorkspaceProvider } from "./_workspace/store";
import "../warranty.css";
import "./workspace.css";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <WorkspaceProvider>
          <Shell>{children}</Shell>
        </WorkspaceProvider>
      </Suspense>
    </ProtectedRoute>
  );
}
