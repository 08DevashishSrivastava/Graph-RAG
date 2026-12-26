"use client";

import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { DynamicSubgraph, SubgraphEdge, SubgraphNode } from "@/components/graph/DynamicSubgraph";
import { GlobalEarthMap } from "@/components/graph/GlobalEarthMap";

interface AskGraphResponse {
  answer: string;
  relevant_entities: SubgraphNode[];
  relevant_relationships: {
    id: string;
    source_id: string;
    target_id: string;
    type: string;
  }[];
  supporting_chunks: { text: string }[];
  latency_ms: number;
}

export default function GraphPage() {
  const [nodes, setNodes] = useState<SubgraphNode[]>([]);
  const [edges, setEdges] = useState<SubgraphEdge[]>([]);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState<string>("");
  const [loading, setLoading] = useState(false);

  function loadFullGraph() {
    setActiveQuery(null);
    setAnswerText("");
    apiGet<{ nodes: SubgraphNode[]; edges: SubgraphEdge[] }>("/graph?limit=120")
      .then((res) => {
        setNodes(res.nodes || []);
        setEdges(res.edges || []);
      })
      .catch(() => {
        setNodes([]);
        setEdges([]);
      });
  }

  useEffect(() => {
    loadFullGraph();
  }, []);

  async function handleQuery(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) {
      loadFullGraph();
      return;
    }
    setLoading(true);
    try {
      const res = await apiPost<AskGraphResponse>("/ask", {
        question: query.trim(),
        retrieval_mode: "graphrag",
      });
      const entNodes = res.relevant_entities || [];
      const relEdges: SubgraphEdge[] = (res.relevant_relationships || []).map((r) => ({
        id: r.id,
        source: r.source_id,
        target: r.target_id,
        type: r.type,
      }));
      setNodes(entNodes);
      setEdges(relEdges);
      setActiveQuery(query.trim());
      setAnswerText(
        [res.answer, ...(res.supporting_chunks || []).map((c) => c.text)].join(" ")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-4 sm:px-6 md:px-12 py-8 sm:py-14 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="nr-label mb-2 sm:mb-3">04 · Interactive Topology &amp; Global Earth</div>
          <h1 className="nr-serif font-light text-[clamp(2.4rem,7vw,6rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
            Graph <span className="text-[#E0A04A]">Explorer.</span>
          </h1>
          <p className="text-sm text-[#A8A196] mt-3 max-w-2xl">
            Ask a question to dynamically rebuild the knowledge graph around it and plot every
            connected place on the rotating 3D Global Earth.
          </p>
        </div>
        <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#A8A196]">
          {nodes.length} Nodes · {edges.length} Edges
        </div>
      </header>

      {/* Query-to-Graph Bar */}
      <form
        onSubmit={handleQuery}
        className="border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75 px-4 sm:px-6 md:px-12 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type any question to rebuild the graph & locate on Earth..."
          className="flex-1 min-w-0 w-full h-11 sm:h-12 border border-[rgba(233,226,211,0.18)] bg-[#070605] px-4 text-sm text-[#E9E2D3] placeholder:text-[#A8A196]/50 outline-none focus:border-[#E0A04A]"
        />
        <button type="submit" disabled={loading} className="nr-btn nr-btn-primary w-full sm:w-auto disabled:opacity-50">
          {loading ? "Building..." : "Build Graph"}
        </button>
        {activeQuery && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              loadFullGraph();
            }}
            className="nr-btn nr-btn-ghost"
          >
            Full Graph
          </button>
        )}
      </form>

      {activeQuery && (
        <div className="border-b border-[rgba(233,226,211,0.14)] bg-[#070605] px-6 md:px-12 py-3 text-[11px] font-mono uppercase tracking-[0.18em] text-[#E0A04A]">
          Active Query Subgraph: &ldquo;{activeQuery}&rdquo;
        </div>
      )}

      {/* Side-by-side Knowledge Graph + 3D Global Earth */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 px-4 sm:px-6 md:px-12 py-6 sm:py-10">
        <div className="xl:col-span-7 min-w-0">
          <DynamicSubgraph
            nodes={nodes}
            edges={edges}
            height={360}
            title={activeQuery ? "Query Knowledge Graph" : "Full Neo4j Knowledge Graph"}
          />
        </div>
        <div className="xl:col-span-5 min-w-0">
          <GlobalEarthMap
            entities={nodes}
            extraText={answerText}
            height={360}
            title="Global Earth Locations"
          />
        </div>
      </div>
    </div>
  );
}
