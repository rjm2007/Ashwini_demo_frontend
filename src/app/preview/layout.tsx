import { notFound } from "next/navigation";
import { PreviewProvider } from "./store";
import "../warranty.css";
import "./preview.css";

export const metadata = { robots: { index: false, follow: false } };

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  // Deliberately outside the authenticated shell. That shell starts live data subscriptions.
  if (process.env.NODE_ENV !== "development") notFound();
  return <PreviewProvider>{children}</PreviewProvider>;
}
