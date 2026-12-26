import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { CursorGlow } from "@/components/layout/CursorGlow";
import { FloatingWebBg } from "@/components/layout/FloatingWebBg";
import { FloatingMascot } from "@/components/layout/FloatingMascot";

export const metadata: Metadata = {
  title: "NexusGraph — Beyond Retrieval. Connected Intelligence.",
  description: "Explainable Multi-Hop Graph Retrieval-Augmented Generation System",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen bg-[#070605] text-[#E9E2D3] overflow-x-hidden">
        <FloatingWebBg />
        <CursorGlow />
        <Sidebar />
        <main className="relative z-10 flex-1 min-w-0 bg-transparent">{children}</main>
        <FloatingMascot />
      </body>
    </html>
  );
}
