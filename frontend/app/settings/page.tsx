"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";

export default function SettingsPage() {
  const [cfg, setCfg] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    apiGet<Record<string, unknown>>("/config/public")
      .then(setCfg)
      .catch(() => setCfg(null));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-14">
        <div className="nr-label mb-3">07 · Public Runtime Config</div>
        <h1 className="nr-serif font-light text-[clamp(3rem,7vw,6rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
          <span className="text-[#E0A04A]">Settings.</span>
        </h1>
      </header>

      {cfg ? (
        <dl className="grid grid-cols-1 sm:grid-cols-2 border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75">
          {Object.entries(cfg).map(([k, v]) => (
            <div
              key={k}
              className="px-6 md:px-10 py-6 border-b border-r border-[rgba(233,226,211,0.14)]"
            >
              <dt className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#A8A196]">
                {k}
              </dt>
              <dd className="text-sm font-mono text-[#E9E2D3] mt-2">{String(v)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="px-6 md:px-12 py-20 text-center text-xs font-mono uppercase tracking-[0.2em] text-[#E0A04A]">
          Connect backend API to inspect public configuration.
        </div>
      )}
    </div>
  );
}
