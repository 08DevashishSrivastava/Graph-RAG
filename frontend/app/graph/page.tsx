"use client";

import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";
import { apiGet } from "@/lib/api";

interface GraphNode {
  id: string;
  name: string;
  type: string;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  evidence_spans: string[];
}

export default function GraphPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ nodes: GraphNode[]; edges: GraphEdge[] }>("/graph?limit=80")
      .then((res) => {
        setNodes(res.nodes || []);
        setEdges(res.edges || []);
      })
      .catch(() => {
        setNodes([]);
        setEdges([]);
      });
  }, []);

  useEffect(() => {
    if (!containerRef.current || nodes.length === 0) return;
    const cy = cytoscape({
      container: containerRef.current,
      elements: [
        ...nodes.map((n) => ({
          data: {
            id: n.id,
            label: n.name,
            color: n.type === "PERSON" ? "#E0A04A" : "#E9E2D3",
          },
        })),
        ...edges.map((e) => ({
          data: { id: e.id, source: e.source, target: e.target, label: e.type },
        })),
      ],
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(color)",
            shape: "rectangle",
            width: 16,
            height: 16,
            label: "data(label)",
            "font-size": "10px",
            "font-family": "JetBrains Mono, monospace",
            color: "#E9E2D3",
            "text-valign": "bottom",
            "text-margin-y": 6,
          },
        },
        {
          selector: "edge",
          style: {
            width: 1,
            "line-color": "rgba(233,226,211,0.28)",
            "target-arrow-color": "#E0A04A",
            "target-arrow-shape": "triangle",
            "curve-style": "straight",
            label: "data(label)",
            "font-size": "8px",
            "font-family": "JetBrains Mono, monospace",
            color: "#A8A196",
          },
        },
      ],
      layout: { name: "cose", animate: false },
    });
    cy.on("tap", "node", (evt) => setSelected(evt.target.data("label")));
    return () => cy.destroy();
  }, [nodes, edges]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-14 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="nr-label mb-3">04 · Interactive Topology</div>
          <h1 className="nr-serif font-light text-[clamp(3rem,7vw,6rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
            Graph <span className="text-[#E0A04A]">Explorer.</span>
          </h1>
        </div>
        <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#A8A196]">
          {nodes.length} Nodes · {edges.length} Edges
        </div>
      </header>

      {nodes.length === 0 ? (
        <div className="px-6 md:px-12 py-20 border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/60 text-center space-y-3">
          <div className="nr-serif text-3xl text-[#E9E2D3]">The vessel is empty.</div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#A8A196]">
            Run the HotpotQA ingestion script to populate Neo4j entities and relationships.
          </p>
        </div>
      ) : (
        <div className="border-b border-[rgba(233,226,211,0.14)] bg-[#070605]">
          <div ref={containerRef} className="w-full h-[560px]" />
          {selected && (
            <div className="border-t border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-3 bg-[#0E0C0A] text-xs font-mono uppercase tracking-[0.2em] text-[#A8A196]">
              Selected Entity: <span className="text-[#E0A04A]">{selected}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
