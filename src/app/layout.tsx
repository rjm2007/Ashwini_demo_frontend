import "./globals.css";
import { ReactNode } from "react";

export const metadata = { title: "Warranty AI", description: "Truck warranty review and coverage checks" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        {/* Restore appearance before the first paint, including sign-in and direct links. */}
        <script dangerouslySetInnerHTML={{ __html:
          'try{if(localStorage.getItem("warranty-ai.theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}'
        }} />
        <link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* Open the (far away) API connection early, so the first data request doesn't pay for it. */}
        {process.env.NEXT_PUBLIC_API_URL && <link rel="preconnect" href={process.env.NEXT_PUBLIC_API_URL} crossOrigin="anonymous" />}
        {process.env.NEXT_PUBLIC_API_URL && <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_API_URL} />}
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
