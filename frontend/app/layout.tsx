import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CursorGlow } from "@/components/layout/CursorGlow";
import { FloatingWebBg } from "@/components/layout/FloatingWebBg";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "NexusGraph — Beyond Retrieval. Connected Intelligence.",
  description: "Explainable Multi-Hop Graph Retrieval-Augmented Generation System",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "NexusGraph",
  },
};

export const viewport: Viewport = {
  themeColor: "#070605",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="min-h-screen bg-[#070605] text-[#E9E2D3] overflow-x-hidden">
        <FloatingWebBg />
        <CursorGlow />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
