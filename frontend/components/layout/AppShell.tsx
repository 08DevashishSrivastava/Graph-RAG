"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  GitCompare,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  X,
} from "lucide-react";
import { AuthProvider, useAuth } from "@/components/auth/AuthContext";
import { LoginScreen } from "@/components/auth/AuthGate";
import { Sidebar } from "@/components/layout/Sidebar";
import { FloatingMascot } from "@/components/layout/FloatingMascot";
import { InstallAppButton } from "@/components/layout/InstallAppButton";

const MOBILE_TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/ask", label: "Ask", icon: MessageSquare },
  { href: "/graph", label: "Graph", icon: Network },
  { href: "/knowledge-base", label: "Corpus", icon: BookOpen },
];

const MORE_LINKS = [
  { href: "/compare", label: "Compare Systems", num: "03", icon: GitCompare },
  { href: "/evaluation", label: "Evaluation Ledger", num: "06", icon: BarChart3 },
  { href: "/settings", label: "Settings", num: "07", icon: Menu },
  { href: "/about", label: "Manifesto", num: "08", icon: Menu },
];

function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const { session, ready, signOut } = useAuth();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (!ready) {
    return (
      <div className="relative z-10 min-h-screen w-full flex items-center justify-center bg-[#070605]">
        <div className="nr-label animate-pulse">Initializing NexusGraph...</div>
      </div>
    );
  }

  // Always show Login screen first before entering the app
  if (!session) {
    return <LoginScreen />;
  }

  return (
    <div className="relative z-10 flex min-h-screen w-full">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex">
        <Sidebar />
      </div>

      {/* Main column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 h-14 px-4 border-b border-[rgba(233,226,211,0.14)] bg-[#070605]/95 backdrop-blur-md flex items-center justify-between gap-2">
          <Link href="/" className="nr-serif text-2xl font-light text-[#E9E2D3] leading-none">
            Nexus<span className="text-[#E0A04A]">Graph</span>
          </Link>
          <div className="flex items-center gap-2">
            <InstallAppButton compact />
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="size-9 border border-[rgba(233,226,211,0.18)] flex items-center justify-center text-[#E9E2D3]"
            >
              <Menu className="size-4" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 min-w-0 pb-20 md:pb-0">{children}</main>

        {/* Mobile Bottom Tab Bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 border-t border-[rgba(233,226,211,0.16)] bg-[#070605]/95 backdrop-blur-md grid grid-cols-5">
          {MOBILE_TABS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-1 text-[9px] uppercase tracking-[0.16em] border-r border-[rgba(233,226,211,0.08)] transition-colors ${
                  active ? "bg-[#0E0C0A] text-[#E0A04A]" : "text-[#A8A196]"
                }`}
              >
                <Icon className="size-4" />
                <span>{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center justify-center gap-1 text-[9px] uppercase tracking-[0.16em] text-[#A8A196]"
          >
            <Menu className="size-4" />
            <span>More</span>
          </button>
        </nav>
      </div>

      {/* Mobile Slide-Over Menu Drawer */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="flex-1 bg-black/70"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="w-72 bg-[#070605] border-l border-[rgba(233,226,211,0.16)] flex flex-col">
            <div className="h-14 px-5 border-b border-[rgba(233,226,211,0.14)] flex items-center justify-between">
              <span className="nr-label">Menu</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="text-[#A8A196] hover:text-[#E9E2D3]"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 flex flex-col">
              {MORE_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className="h-12 px-5 border-b border-[rgba(233,226,211,0.08)] flex items-center justify-between text-[11px] uppercase tracking-[0.22em] text-[#E9E2D3]"
                >
                  <span>{item.label}</span>
                  <span className="font-mono text-[10px] text-[#E0A04A]">{item.num}</span>
                </Link>
              ))}
            </div>
            <div className="p-5 border-t border-[rgba(233,226,211,0.14)] space-y-3">
              <div className="text-[10px] font-mono text-[#A8A196] truncate">
                {session.email}
              </div>
              <InstallAppButton />
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  signOut();
                }}
                className="w-full h-10 border border-[rgba(233,226,211,0.18)] text-[10px] uppercase tracking-[0.24em] text-[#E9E2D3] flex items-center justify-center gap-2 hover:border-[#B04A5C] hover:text-[#B04A5C]"
              >
                <LogOut className="size-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <FloatingMascot />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </AuthProvider>
  );
}
