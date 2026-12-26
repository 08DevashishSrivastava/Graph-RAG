"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";

export default function KnowledgeBasePage() {
  const [stats, setStats] = useState<{
    documents: number;
    chunks: number;
    entities: number;
    relations: number;
  } | null>(null);

  useEffect(() => {
    apiGet<{ documents: number; chunks: number; entities: number; relations: number }>("/stats")
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  const rows = [
    { label: "Documents", value: stats?.documents ?? 0 },
    { label: "Chunks", value: stats?.chunks ?? 0 },
    { label: "Entities", value: stats?.entities ?? 0 },
    { label: "Relations", value: stats?.relations ?? 0 },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-14">
        <div className="nr-label mb-3">05 · Shared Benchmark Corpus</div>
        <h1 className="nr-serif font-light text-[clamp(3rem,7vw,6rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
          The <span className="text-[#E0A04A]">Corpus.</span>
        </h1>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75">
        {rows.map((r, idx) => (
          <div
            key={r.label}
            className={`px-6 md:px-10 py-10 ${
              idx < 3 ? "border-r border-[rgba(233,226,211,0.14)]" : ""
            }`}
          >
            <div className="text-[10px] uppercase tracking-[0.34em] text-[#A8A196]">
              {r.label}
            </div>
            <div className="nr-serif text-5xl font-light text-[#E9E2D3] mt-3 tabular-nums">
              {r.value}
            </div>
          </div>
        ))}
      </div>

      <div className="px-6 md:px-12 py-12 space-y-4">
        <div className="nr-label">Explicit Ingestion Command</div>
        <pre className="border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A] p-6 font-mono text-xs text-[#E9E2D3] overflow-x-auto">
          docker compose exec backend python scripts/ingest_hotpotqa.py --split smoke --sample-size 5 --seed 42
        </pre>
      </div>
    </div>
  );
}
