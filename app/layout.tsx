import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "OpenTrace — AI-Powered OSINT Intelligence Platform",
  description:
    "Deep, multi-source intelligence investigation on any person, entity, domain, or organization. Powered by AI correlation, public records, and breach exposure analysis.",
  keywords: ["OSINT", "intelligence", "investigation", "breach exposure", "domain intelligence"],
  authors: [{ name: "OpenTrace Intelligence" }],
  openGraph: {
    title: "OpenTrace — AI-Powered OSINT Intelligence Platform",
    description: "Deep intelligence investigation platform. Aggregate public records, correlate identities, visualize relationships.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#070711",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body
        className="min-h-full bg-void text-text-primary antialiased"
        style={{ fontFamily: "'Inter', 'SF Pro Display', system-ui, -apple-system, sans-serif" }}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
