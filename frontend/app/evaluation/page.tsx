"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";

export default function EvaluationPage() {
  const [data, setData] = useState<{
    has_results: boolean;
    latest: Record<string, unknown> | null;
  } | null>(null);

  useEffect(() => {
    apiGet<{ has_results: boolean; latest: Record<string, unknown> | null }>(
      "/evaluation/results"
    )
      .then(setData)
      .catch(() => setData({ has_results: false, latest: null }));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-14">
        <div className="nr-label mb-3">06 · Scientific Benchmarks</div>
        <h1 className="nr-serif font-light text-[clamp(3rem,7vw,6rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
          Evaluation <span className="text-[#E0A04A]">Ledger.</span>
        </h1>
      </header>

      {!data?.has_results ? (
        <div className="px-6 md:px-12 py-20 border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/60 text-center space-y-3">
          <div className="nr-serif text-3xl text-[#E9E2D3]">No benchmark recorded yet.</div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#A8A196]">
            Generate results/latest/metrics.json to inspect EM, Token F1, and recall.
          </p>
        </div>
      ) : (
        <pre className="p-8 bg-[#0E0C0A] border-b border-[rgba(233,226,211,0.14)] font-mono text-xs text-[#E9E2D3] overflow-auto">
          {JSON.stringify(data.latest, null, 2)}
        </pre>
      )}
    </div>
  );
}
