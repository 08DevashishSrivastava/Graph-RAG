"use client";

import { useState } from "react";
import { apiPost } from "@/lib/api";

interface SystemResult {
  response: {
    answer: string;
    latency_ms: number;
    evidence_status: string;
    citations: string[];
    graph_paths: { nodes: string[]; relation_types: string[] }[];
  };
  exact_match?: number | null;
  token_f1?: number | null;
}

interface CompareResponse {
  question: string;
  vector: SystemResult;
  vector_rerank: SystemResult;
  graphrag: SystemResult;
}

export default function ComparePage() {
  const [question, setQuestion] = useState("");
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CompareResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onCompare(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiPost<CompareResponse>("/compare", {
        question: question.trim(),
        reference_answer: reference.trim() || null,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed");
    } finally {
      setLoading(false);
    }
  }

  const columns: { title: string; code: string; item: SystemResult }[] = data
    ? [
        { code: "A", title: "Plain Vector RAG", item: data.vector },
        { code: "B", title: "Vector + Reranker", item: data.vector_rerank },
        { code: "C", title: "GraphRAG Hybrid", item: data.graphrag },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-4 sm:px-6 md:px-12 py-8 sm:py-14">
        <div className="nr-label mb-2 sm:mb-3">03 · Side-by-Side Benchmark</div>
        <h1 className="nr-serif font-light text-[clamp(2.4rem,7vw,6rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
          Compare <span className="text-[#E0A04A]">Systems.</span>
        </h1>
      </header>

      <form
        onSubmit={onCompare}
        className="border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75 px-4 sm:px-6 md:px-12 py-6 sm:py-10 space-y-4 sm:space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-5xl">
          <div>
            <label className="block nr-label mb-2">Question</label>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Enter a multi-hop or factual question..."
              className="w-full h-12 border border-[rgba(233,226,211,0.18)] bg-[#070605] px-4 text-sm text-[#E9E2D3] placeholder:text-[#A8A196]/50 outline-none focus:border-[#E0A04A]"
            />
          </div>
          <div>
            <label className="block nr-label mb-2">Reference Answer (Optional)</label>
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="For Exact Match / Token F1 scoring..."
              className="w-full h-12 border border-[rgba(233,226,211,0.18)] bg-[#070605] px-4 text-sm text-[#E9E2D3] placeholder:text-[#A8A196]/50 outline-none focus:border-[#E0A04A]"
            />
          </div>
        </div>
        <button type="submit" disabled={loading} className="nr-btn nr-btn-primary disabled:opacity-50">
          {loading ? "Comparing..." : "Run Comparison"}
        </button>
      </form>

      {error && (
        <div className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-4 text-xs font-mono uppercase text-[#B04A5C]">
          {error}
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 border-b border-[rgba(233,226,211,0.14)] bg-[#070605]">
          {columns.map(({ title, code, item }, idx) => (
            <div
              key={title}
              className={`p-8 flex flex-col justify-between gap-8 ${
                idx < 2 ? "border-b md:border-b-0 md:border-r border-[rgba(233,226,211,0.14)]" : ""
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[rgba(233,226,211,0.14)] pb-3">
                  <span className="nr-label">{title}</span>
                  <span className="font-mono text-[10px] border border-[#E0A04A]/50 px-2 py-0.5 text-[#E0A04A]">
                    {code}
                  </span>
                </div>
                <p className="nr-serif text-xl text-[#E9E2D3] leading-relaxed">
                  {item.response.answer}
                </p>
              </div>
              <div className="divide-y divide-[rgba(233,226,211,0.1)] border-y border-[rgba(233,226,211,0.1)] text-[11px] font-mono">
                <div className="py-2 flex justify-between">
                  <span className="text-[#A8A196]">LATENCY</span>
                  <span className="text-[#E9E2D3]">{item.response.latency_ms} MS</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-[#A8A196]">EVIDENCE</span>
                  <span className="uppercase text-[#E0A04A]">{item.response.evidence_status}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-[#A8A196]">CITATIONS</span>
                  <span className="text-[#E9E2D3]">{item.response.citations.length}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-[#A8A196]">GRAPH PATHS</span>
                  <span className="text-[#E9E2D3]">{item.response.graph_paths.length}</span>
                </div>
                {item.exact_match != null && (
                  <div className="py-2 flex justify-between">
                    <span className="text-[#A8A196]">EXACT MATCH</span>
                    <span className="text-[#9DB5A6]">{item.exact_match}</span>
                  </div>
                )}
                {item.token_f1 != null && (
                  <div className="py-2 flex justify-between">
                    <span className="text-[#A8A196]">TOKEN F1</span>
                    <span className="text-[#9DB5A6]">{item.token_f1}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
