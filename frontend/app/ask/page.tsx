"use client";

import { useState } from "react";
import { apiPost } from "@/lib/api";

interface Chunk {
  id: string;
  document_title: string;
  text: string;
  score?: number;
}

interface AskResponse {
  request_id: string;
  answer: string;
  citations: string[];
  supporting_chunks: Chunk[];
  relevant_entities: { id: string; name: string; type: string }[];
  graph_paths: { nodes: string[]; relation_types: string[] }[];
  retrieval_mode: string;
  evidence_status: string;
  latency_ms: number;
  fallback_status?: string | null;
}

const MODES: { id: "vector" | "vector_rerank" | "graphrag"; label: string }[] = [
  { id: "vector", label: "Vector RAG" },
  { id: "vector_rerank", label: "Vector + Rerank" },
  { id: "graphrag", label: "GraphRAG" },
];

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<"vector" | "vector_rerank" | "graphrag">("graphrag");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AskResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiPost<AskResponse>("/ask", {
        question: question.trim(),
        retrieval_mode: mode,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="relative border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-14 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-10 size-[380px] rounded-full opacity-15 blur-3xl"
          style={{ background: "radial-gradient(circle, #B04A5C 0%, transparent 70%)" }}
        />
        <div className="relative z-10 max-w-4xl">
          <div className="nr-label mb-3">02 · Grounded Query Engine</div>
          <h1 className="nr-serif font-light text-[clamp(3rem,7vw,6.2rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
            Ask the <span className="text-[#E0A04A]">Graph.</span>
          </h1>
          <p className="text-sm text-[#A8A196] mt-4 max-w-xl leading-relaxed">
            Query the indexed HotpotQA knowledge graph with strictly validated citations,
            real multi-hop paths, and transparent fallback reporting.
          </p>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75 px-6 md:px-12 py-10 space-y-6"
      >
        <div className="max-w-4xl space-y-6">
          <div>
            <label className="block nr-label mb-3">Inquiry</label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              placeholder="In which country was the director of Inception born?"
              className="w-full border border-[rgba(233,226,211,0.18)] bg-[#070605] px-5 py-4 text-base text-[#E9E2D3] placeholder:text-[#A8A196]/50 outline-none focus:border-[#E0A04A] transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex border border-[rgba(233,226,211,0.18)]">
              {MODES.map((m, idx) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`h-12 px-5 text-[11px] uppercase tracking-[0.22em] transition-colors ${
                    idx > 0 ? "border-l border-[rgba(233,226,211,0.18)]" : ""
                  } ${
                    mode === m.id
                      ? "bg-[#E9E2D3] text-[#070605]"
                      : "bg-transparent text-[#A8A196] hover:text-[#E9E2D3]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="nr-btn nr-btn-primary disabled:opacity-50"
            >
              {loading ? "Retrieving..." : "Submit Inquiry"}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-4 text-xs font-mono uppercase tracking-[0.18em] text-[#B04A5C]">
          {error}
        </div>
      )}

      {result && (
        <div className="max-w-4xl px-6 md:px-12 py-12 space-y-10">
          <div className="border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/85 p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(233,226,211,0.14)] pb-4">
              <span className="nr-label">Generated Answer</span>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em]">
                <span className="border border-[rgba(233,226,211,0.18)] px-2.5 py-1 text-[#A8A196]">
                  {result.retrieval_mode}
                </span>
                <span className="border border-[#E0A04A]/50 px-2.5 py-1 text-[#E0A04A]">
                  {result.evidence_status}
                </span>
                <span className="border border-[rgba(233,226,211,0.18)] px-2.5 py-1 text-[#9DB5A6]">
                  {result.latency_ms} ms
                </span>
              </div>
            </div>

            <p className="nr-serif text-2xl md:text-3xl font-light text-[#E9E2D3] leading-[1.35]">
              {result.answer}
            </p>

            {result.fallback_status && (
              <div className="border border-[#E0A04A]/35 bg-[#070605] px-4 py-2.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#E0A04A]">
                Fallback: {result.fallback_status}
              </div>
            )}
          </div>

          {result.graph_paths.length > 0 && (
            <div className="border border-[rgba(233,226,211,0.14)] bg-[#070605]">
              <div className="px-6 py-3 border-b border-[rgba(233,226,211,0.14)] nr-label">
                Retrieved Graph Paths ({result.graph_paths.length})
              </div>
              <div className="divide-y divide-[rgba(233,226,211,0.1)]">
                {result.graph_paths.map((p, i) => (
                  <div key={i} className="px-6 py-3 font-mono text-xs text-[#E9E2D3]">
                    {p.nodes[0]}{" "}
                    <span className="text-[#E0A04A]">—[{p.relation_types[0]}]→</span>{" "}
                    {p.nodes[1]}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border border-[rgba(233,226,211,0.14)] bg-[#070605]">
            <div className="px-6 py-3 border-b border-[rgba(233,226,211,0.14)] nr-label">
              Supporting Passages ({result.supporting_chunks.length})
            </div>
            {result.supporting_chunks.length === 0 ? (
              <div className="p-6 text-xs font-mono uppercase tracking-[0.18em] text-[#A8A196]">
                No chunks retrieved.
              </div>
            ) : (
              <div className="divide-y divide-[rgba(233,226,211,0.1)]">
                {result.supporting_chunks.map((c) => (
                  <div key={c.id} className="p-6 space-y-2 hover:bg-[#0E0C0A] transition-colors">
                    <div className="flex items-center justify-between gap-4">
                      <span className="nr-serif text-lg text-[#E9E2D3]">
                        {c.document_title || c.id}
                      </span>
                      <span className="text-[10px] font-mono text-[#E0A04A] border border-[rgba(233,226,211,0.14)] px-2 py-0.5">
                        {c.id}
                      </span>
                    </div>
                    <p className="text-sm text-[#A8A196] leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
