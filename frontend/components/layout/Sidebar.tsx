"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { InstallAppButton } from "@/components/layout/InstallAppButton";

const NAV_ITEMS = [
  { href: "/", label: "Overview", num: "01" },
  { href: "/ask", label: "Ask AI", num: "02" },
  { href: "/compare", label: "Compare", num: "03" },
  { href: "/graph", label: "Graph", num: "04" },
  { href: "/knowledge-base", label: "Corpus", num: "05" },
  { href: "/evaluation", label: "Evaluation", num: "06" },
  { href: "/settings", label: "Settings", num: "07" },
  { href: "/about", label: "Manifesto", num: "08" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { session, signOut } = useAuth();

  return (
    <aside className="relative z-20 w-60 shrink-0 min-h-screen flex flex-col border-r border-[rgba(233,226,211,0.14)] bg-[#070605]/85 backdrop-blur-sm">
      <Link
        href="/"
        className="px-6 py-7 border-b border-[rgba(233,226,211,0.14)] block"
      >
        <div className="nr-serif text-3xl font-light tracking-[-0.03em] text-[#E9E2D3] leading-none">
          Nexus<span className="text-[#E0A04A]">Graph</span>
        </div>
        <div className="mt-2.5 text-[10px] uppercase tracking-[0.34em] text-[#A8A196]">
          Edition I · GraphRAG
        </div>
      </Link>

      <nav className="flex-1 flex flex-col">
        {NAV_ITEMS.map(({ href, label, num }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`h-12 px-6 border-b border-[rgba(233,226,211,0.08)] flex items-center justify-between text-[11px] uppercase tracking-[0.28em] transition-colors duration-300 ${
                active
                  ? "bg-[#0E0C0A] text-[#E0A04A] border-l-2 border-l-[#E0A04A]"
                  : "text-[#A8A196] hover:text-[#E9E2D3] hover:bg-[#0E0C0A]/60"
              }`}
            >
              <span>{label}</span>
              <span className="font-mono text-[10px] tracking-[0.12em] opacity-60">
                {num}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="p-5 border-t border-[rgba(233,226,211,0.14)] space-y-3">
        <InstallAppButton />
        {session && (
          <div className="space-y-2">
            <div className="text-[10px] font-mono text-[#A8A196] truncate">
              {session.email}
            </div>
            <button
              type="button"
              onClick={signOut}
              className="w-full h-9 border border-[rgba(233,226,211,0.16)] text-[10px] uppercase tracking-[0.22em] text-[#A8A196] flex items-center justify-center gap-2 hover:border-[#B04A5C] hover:text-[#B04A5C] transition-colors"
            >
              <LogOut className="size-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
