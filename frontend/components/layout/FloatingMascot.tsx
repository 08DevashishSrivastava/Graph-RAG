"use client";

import Link from "next/link";

export function FloatingMascot() {
  return (
    <Link
      href="/ask"
      title="Ask NexusGraph AI"
      className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 group flex items-center gap-3"
    >
      <span className="hidden sm:inline-block opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[#0E0C0A]/95 border border-[rgba(233,226,211,0.14)] px-3 py-2 text-[10px] uppercase tracking-[0.34em] text-[#E0A04A]">
        Ask Nexus
      </span>
      <div className="relative size-11 md:size-14 border border-[#E0A04A]/60 bg-[#0E0C0A] p-0.5 md:p-1 animate-nr-float">
        <img
          src="/ai-mascot.jpg"
          alt="NexusGraph AI Companion"
          className="size-full object-cover grayscale contrast-125 group-hover:grayscale-0 transition-all duration-500"
        />
      </div>
    </Link>
  );
}
