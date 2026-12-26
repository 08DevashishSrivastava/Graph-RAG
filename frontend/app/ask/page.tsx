"use client";

import { useEffect, useState } from "react";
import { apiPost } from "@/lib/api";
import { DocumentUploadPanel } from "@/components/upload/DocumentUploadPanel";
import { DynamicSubgraph } from "@/components/graph/DynamicSubgraph";
import { GlobalEarthMap } from "@/components/graph/GlobalEarthMap";

interface Chunk {
  id: string;
  document_title: string;
  text: string;
  score?: number;
}

interface Relation {
  id: string;
  source_id?: string;
  target_id?: string;
  source_name: string;
  target_name: string;
  type: string;
  evidence_spans?: string[];
}

interface AskResponse {
  request_id: string;
  question: string;
  answer: string;
  citations: string[];
  supporting_chunks: Chunk[];
  relevant_entities: { id: string; name: string; type: string }[];
  relevant_relationships: Relation[];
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

const PIPELINE_STEPS = [
  { id: "norm", label: "Normalize Inquiry" },
  { id: "embed", label: "Embed (384-dim CPU)" },
  { id: "vec", label: "CYPHER 25 Vector SEARCH" },
  { id: "graph", label: "Entity Link & 2-Hop Traversal" },
  { id: "rerank", label: "RRF & Cross-Encoder Rerank" },
  { id: "gen", label: "Grounded Answer & Citation Check" },
];

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<"vector" | "vector_rerank" | "graphrag">("graphrag");
  const [loading, setLoading] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [result, setResult] = useState<AskResponse | null>(null);
  const [history, setHistory] = useState<AskResponse[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) return;
    setStageIdx(0);
    const id = window.setInterval(() => {
      setStageIdx((prev) => (prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev));
    }, 280);
    return () => window.clearInterval(id);
  }, [loading]);

  async function runQuery(q: string) {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiPost<AskResponse>("/ask", {
        question: q.trim(),
        retrieval_mode: mode,
      });
      setResult(res);
      setHistory((prev) =>
        [res, ...prev.filter((h) => h.request_id !== res.request_id)].slice(0, 8)
      );
      setStageIdx(PIPELINE_STEPS.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runQuery(question);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="relative border-b border-[rgba(233,226,211,0.14)] px-4 sm:px-6 md:px-12 py-8 sm:py-14 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-10 size-[380px] rounded-full opacity-15 blur-3xl"
          style={{ background: "radial-gradient(circle, #B04A5C 0%, transparent 70%)" }}
        />
        <div className="relative z-10 max-w-4xl">
          <div className="nr-label mb-2 sm:mb-3">02 · Live Grounded Query Engine</div>
          <h1 className="nr-serif font-light text-[clamp(2.4rem,7vw,6.2rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
            Ask the <span className="text-[#E0A04A]">Graph.</span>
          </h1>
          <p className="text-sm text-[#A8A196] mt-4 max-w-xl leading-relaxed">
            Type any question freely. NexusGraph runs live semantic retrieval, multi-hop
            graph traversal, reranking, and evidence verification in real time.
          </p>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75 px-4 sm:px-6 md:px-12 py-6 sm:py-10 space-y-5 sm:space-y-6"
      >
        <div className="max-w-4xl space-y-6">
          <DocumentUploadPanel compact />
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="nr-label">Open-Ended Inquiry</label>
              {question && (
                <button
                  type="button"
                  onClick={() => setQuestion("")}
                  className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#A8A196] hover:text-[#E0A04A]"
                >
                  Clear
                </button>
              )}
            </div>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={3}
              placeholder="Ask anything..."
              className="w-full border border-[rgba(233,226,211,0.18)] bg-[#070605] px-5 py-4 text-base text-[#E9E2D3] placeholder:text-[#A8A196]/45 outline-none focus:border-[#E0A04A] transition-colors"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="grid grid-cols-3 sm:flex border border-[rgba(233,226,211,0.18)] w-full sm:w-auto">
              {MODES.map((m, idx) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`h-11 sm:h-12 px-2 sm:px-5 text-[9px] sm:text-[11px] uppercase tracking-[0.1em] sm:tracking-[0.22em] transition-colors ${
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
              className="nr-btn nr-btn-primary w-full sm:w-auto disabled:opacity-50"
            >
              {loading ? "Processing Live..." : "Submit Inquiry"}
            </button>
          </div>
        </div>
      </form>

      {/* Live Pipeline Processing Strip */}
      {(loading || result) && (
        <div className="border-b border-[rgba(233,226,211,0.14)] bg-[#070605] px-6 md:px-12 py-6">
          <div className="max-w-5xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#E0A04A]">
                {loading ? "Live Pipeline Processing..." : "Pipeline Completed"}
              </span>
              {result && !loading && (
                <span className="text-[10px] font-mono text-[#9DB5A6]">
                  Total: {result.latency_ms} ms
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {PIPELINE_STEPS.map((st, idx) => {
                const done = !loading && result ? true : idx < stageIdx;
                const active = loading && idx === stageIdx;
                return (
                  <div
                    key={st.id}
                    className={`border px-3 py-2 text-[10px] font-mono uppercase tracking-[0.12em] transition-colors ${
                      active
                        ? "border-[#E0A04A] bg-[#E0A04A]/15 text-[#E0A04A]"
                        : done
                        ? "border-[#9DB5A6]/45 bg-[#0E0C0A] text-[#9DB5A6]"
                        : "border-[rgba(233,226,211,0.12)] bg-[#0E0C0A]/40 text-[#A8A196]/60"
                    }`}
                  >
                    <div className="opacity-70">{String(idx + 1).padStart(2, "0")}</div>
                    <div className="mt-0.5 leading-tight">{st.label}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-4 text-xs font-mono uppercase tracking-[0.18em] text-[#B04A5C]">
          {error}
        </div>
      )}

      {result && (
        <div className="max-w-5xl px-4 sm:px-6 md:px-12 py-8 sm:py-12 space-y-6 sm:space-y-10">
          {/* Final Answer */}
          <div className="border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/85 p-5 sm:p-8 space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(233,226,211,0.14)] pb-4">
              <span className="nr-label">Final Grounded Answer</span>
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

          {/* Live Query-Built Graph + 3D Global Earth */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7">
              <DynamicSubgraph
                nodes={result.relevant_entities}
                edges={result.relevant_relationships
                  .filter((r) => r.source_id && r.target_id)
                  .map((r) => ({
                    id: r.id,
                    source: r.source_id as string,
                    target: r.target_id as string,
                    type: r.type,
                  }))}
                height={340}
                title="Query-Built Knowledge Graph"
              />
            </div>
            <div className="lg:col-span-5">
              <GlobalEarthMap
                entities={result.relevant_entities}
                extraText={[
                  result.question,
                  result.answer,
                  ...result.supporting_chunks.map((c) => c.text),
                ].join(" ")}
                height={340}
                title="Global Earth Locations"
              />
            </div>
          </div>

          {/* Entities + Detailed Relationships */}
          {(result.relevant_entities.length > 0 || result.relevant_relationships.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-[rgba(233,226,211,0.14)] bg-[#070605]">
              <div className="lg:col-span-4 p-6 border-b lg:border-b-0 lg:border-r border-[rgba(233,226,211,0.14)] space-y-4">
                <div className="nr-label">
                  Linked Entities ({result.relevant_entities.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.relevant_entities.map((ent) => (
                    <span
                      key={ent.id}
                      className="text-[11px] font-mono border border-[rgba(233,226,211,0.18)] bg-[#0E0C0A] px-2.5 py-1 text-[#E9E2D3]"
                    >
                      {ent.name}{" "}
                      <span className="text-[#E0A04A] opacity-80">· {ent.type}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-8 p-6 space-y-4">
                <div className="nr-label">
                  Verified Relationships &amp; Evidence ({result.relevant_relationships.length})
                </div>
                <div className="divide-y divide-[rgba(233,226,211,0.1)]">
                  {result.relevant_relationships.map((rel) => (
                    <div key={rel.id} className="py-3 space-y-1">
                      <div className="font-mono text-xs text-[#E9E2D3]">
                        {rel.source_name}{" "}
                        <span className="text-[#E0A04A]">—[{rel.type}]→</span>{" "}
                        {rel.target_name}
                      </div>
                      {rel.evidence_spans && rel.evidence_spans[0] && (
                        <div className="text-[11px] text-[#A8A196] italic">
                          Evidence: &ldquo;{rel.evidence_spans[0]}&rdquo;
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Supporting Passages with Scores */}
          <div className="border border-[rgba(233,226,211,0.14)] bg-[#070605]">
            <div className="px-6 py-3 border-b border-[rgba(233,226,211,0.14)] nr-label">
              Supporting Passages &amp; Scores ({result.supporting_chunks.length})
            </div>
            {result.supporting_chunks.length === 0 ? (
              <div className="p-6 text-xs font-mono uppercase tracking-[0.18em] text-[#A8A196]">
                No chunks retrieved.
              </div>
            ) : (
              <div className="divide-y divide-[rgba(233,226,211,0.1)]">
                {result.supporting_chunks.map((c) => (
                  <div key={c.id} className="p-6 space-y-2 hover:bg-[#0E0C0A] transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="nr-serif text-lg text-[#E9E2D3]">
                        {c.document_title || c.id}
                      </span>
                      <div className="flex items-center gap-2 text-[10px] font-mono">
                        {c.score != null && (
                          <span className="border border-[#9DB5A6]/40 px-2 py-0.5 text-[#9DB5A6]">
                            score {c.score}
                          </span>
                        )}
                        <span className="text-[#E0A04A] border border-[rgba(233,226,211,0.14)] px-2 py-0.5">
                          {c.id}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-[#A8A196] leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Session Query History */}
          {history.length > 1 && (
            <div className="border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75 p-6 space-y-3">
              <div className="nr-label">Session History ({history.length})</div>
              <div className="divide-y divide-[rgba(233,226,211,0.1)]">
                {history.map((h) => (
                  <button
                    type="button"
                    key={h.request_id}
                    onClick={() => setResult(h)}
                    className="w-full py-2.5 flex items-center justify-between gap-4 text-left hover:text-[#E0A04A] transition-colors"
                  >
                    <span className="text-xs text-[#E9E2D3] truncate">{h.question}</span>
                    <span className="text-[10px] font-mono text-[#A8A196] shrink-0">
                      {h.retrieval_mode} · {h.latency_ms} ms
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
