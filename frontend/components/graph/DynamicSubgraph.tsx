"use client";

import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";

export interface SubgraphNode {
  id: string;
  name: string;
  type?: string;
}

export interface SubgraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
}

interface DynamicSubgraphProps {
  nodes: SubgraphNode[];
  edges: SubgraphEdge[];
  height?: number;
  title?: string;
}

export function DynamicSubgraph({
  nodes,
  edges,
  height = 360,
  title = "Dynamic Knowledge Graph",
}: DynamicSubgraphProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || nodes.length === 0) return;

    const validIds = new Set(nodes.map((n) => n.id));
    const safeEdges = edges.filter((e) => validIds.has(e.source) && validIds.has(e.target));

    const cy = cytoscape({
      container: containerRef.current,
      elements: [
        ...nodes.map((n) => ({
          data: {
            id: n.id,
            label: n.name,
            color:
              n.type === "PERSON"
                ? "#E0A04A"
                : n.type === "LOCATION"
                ? "#9DB5A6"
                : n.type === "WORK"
                ? "#B04A5C"
                : "#E9E2D3",
          },
        })),
        ...safeEdges.map((e) => ({
          data: { id: e.id, source: e.source, target: e.target, label: e.type },
        })),
      ],
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(color)",
            shape: "rectangle",
            width: 14,
            height: 14,
            label: "data(label)",
            "font-size": "10px",
            "font-family": "JetBrains Mono, monospace",
            color: "#E9E2D3",
            "text-background-color": "#070605",
            "text-background-opacity": 0.85,
            "text-background-padding": "2px",
            "text-valign": "bottom",
            "text-margin-y": 6,
          },
        },
        {
          selector: "edge",
          style: {
            width: 1.2,
            "line-color": "rgba(233,226,211,0.32)",
            "target-arrow-color": "#E0A04A",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
            label: "data(label)",
            "font-size": "7.5px",
            "font-family": "JetBrains Mono, monospace",
            color: "#A8A196",
            "text-background-color": "#070605",
            "text-background-opacity": 0.85,
            "text-background-padding": "1px",
            "text-rotation": "autorotate",
          },
        },
      ],
      layout: {
        name: "cose",
        animate: false,
        padding: 40,
        nodeRepulsion: () => 18000,
        idealEdgeLength: () => 120,
      },
    });

    cy.on("tap", "node", (evt) => {
      setSelected(`${evt.target.data("label")}`);
    });
    return () => cy.destroy();
  }, [nodes, edges]);

  return (
    <div className="border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A] flex flex-col">
      <div className="px-5 py-3 border-b border-[rgba(233,226,211,0.14)] flex items-center justify-between gap-2">
        <span className="nr-label">{title}</span>
        <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#A8A196]">
          {nodes.length} Nodes · {edges.length} Edges
        </span>
      </div>

      {nodes.length === 0 ? (
        <div
          className="flex items-center justify-center bg-[#070605] text-xs font-mono uppercase tracking-[0.2em] text-[#A8A196]"
          style={{ height }}
        >
          No graph subgraph returned for this query.
        </div>
      ) : (
        <div ref={containerRef} className="w-full bg-[#070605]" style={{ height }} />
      )}

      <div className="border-t border-[rgba(233,226,211,0.14)] px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#A8A196]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="size-2 bg-[#E0A04A] inline-block" /> Person
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 bg-[#9DB5A6] inline-block" /> Location
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 bg-[#B04A5C] inline-block" /> Work
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 bg-[#E9E2D3] inline-block" /> Org / Concept
          </span>
        </div>
        {selected && <span className="text-[#E0A04A]">Selected: {selected}</span>}
      </div>
    </div>
  );
}
