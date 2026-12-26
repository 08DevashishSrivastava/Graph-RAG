"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview", num: "01" },
  { href: "/ask", label: "Ask AI", num: "02" },
  { href: "/compare", label: "Compare", num: "03" },
  { href: "/graph", label: "Graph", num: "04" },
  { href: "/knowledge-base", label: "Corpus", num: "05" },
  { href: "/evaluation", label: "Evaluation", num: "06" },
  { href: "/settings", label: "Settings", num: "07" },
  { href: "/about", label: "Manifesto", num: "08" },
  { href: "/login", label: "Access", num: "09" },
];

export function Sidebar() {
  const pathname = usePathname();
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

      <div className="p-6 border-t border-[rgba(233,226,211,0.14)]">
        <div className="text-[10px] uppercase tracking-[0.34em] text-[#A8A196]">
          Maison Engine
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="size-1.5 rounded-full bg-[#E0A04A] inline-block" />
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#E9E2D3]">
            Localhost · Noir
          </span>
        </div>
      </div>
    </aside>
  );
}
