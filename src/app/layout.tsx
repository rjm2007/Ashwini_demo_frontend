import "./globals.css";
import { ReactNode } from "react";

export const metadata = { title: "Fixyee Warranty", description: "Truck warranty review and coverage checks" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* Open the (far away) API connection early, so the first data request doesn't pay for it. */}
        {process.env.NEXT_PUBLIC_API_URL && <link rel="preconnect" href={process.env.NEXT_PUBLIC_API_URL} crossOrigin="anonymous" />}
        {process.env.NEXT_PUBLIC_API_URL && <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_API_URL} />}
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
