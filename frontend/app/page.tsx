"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { Hero3DGraph } from "@/components/graph/Hero3DGraph";
import { DemoWalkthrough } from "@/components/layout/DemoWalkthrough";

interface HealthData {
  status: string;
  neo4j_connected: boolean;
  neo4j_message: string;
  llm_provider: string;
  embedding_model: string;
}

interface StatsData {
  documents: number;
  chunks: number;
  entities: number;
  relations: number;
  entity_type_distribution: { type: string; count: number }[];
}

export default function OverviewPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([apiGet<HealthData>("/health"), apiGet<StatsData>("/stats")])
      .then(([h, s]) => {
        setHealth(h);
        setStats(s);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Backend unreachable"));
  }, []);

  const metrics = [
    { label: "Indexed Documents", value: stats?.documents ?? "—" },
    { label: "Text Chunks", value: stats?.chunks ?? "—" },
    { label: "Graph Entities", value: stats?.entities ?? "—" },
    { label: "Relationships", value: stats?.relations ?? "—" },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Noir Hero */}
      <section className="relative border-b border-[rgba(233,226,211,0.14)] px-4 sm:px-6 md:px-12 py-10 sm:py-16 md:py-24 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 size-[520px] rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, #E0A04A 0%, transparent 70%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 -left-24 size-[420px] rounded-full opacity-15 blur-3xl"
          style={{ background: "radial-gradient(circle, #9DB5A6 0%, transparent 70%)" }}
        />

        <div className="relative z-10 max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7 space-y-6">
            <div className="nr-label">01 · Explainable Multi-Hop GraphRAG</div>
            <h1 className="nr-serif font-light text-[clamp(2.5rem,8.5vw,7.5rem)] leading-[0.88] tracking-[-0.04em] text-[#E9E2D3]">
              Beyond
              <span className="block text-[#E0A04A] pl-[0.18em] sm:pl-[0.3em]">Retrieval.</span>
            </h1>
            <p className="text-sm md:text-base text-[#A8A196] leading-[1.7] max-w-xl font-light">
              Transform unstructured documents into a connected knowledge graph. Combine
              semantic vector search, bounded multi-hop traversal, cross-encoder reranking,
              and strictly grounded LLM citations in a cinematic research workbench.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link href="/ask" className="nr-btn nr-btn-primary">
                Enter Ask AI
              </Link>
              <Link href="/graph" className="nr-btn nr-btn-ghost">
                Explore Graph
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Hero3DGraph />
          </div>
        </div>
      </section>

      {error && (
        <div className="border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A] px-6 md:px-12 py-4 flex items-center gap-3">
          <span className="size-1.5 rounded-full bg-[#E0A04A]" />
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#A8A196]">
            Backend Notice: {error}
          </span>
        </div>
      )}

      {/* Ruled Telemetry Band */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75">
        {metrics.map((m, idx) => (
          <div
            key={m.label}
            className={`px-4 sm:px-6 md:px-10 py-6 sm:py-10 ${
              idx < 3 ? "border-r border-[rgba(233,226,211,0.14)]" : ""
            } ${idx < 2 ? "border-b lg:border-b-0 border-[rgba(233,226,211,0.14)]" : ""}`}
          >
            <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.34em] text-[#A8A196]">
              {m.label}
            </div>
            <div className="nr-serif text-3xl sm:text-5xl md:text-6xl font-light text-[#E9E2D3] mt-2 sm:mt-3 tabular-nums">
              {m.value}
            </div>
          </div>
        ))}
      </section>

      {/* Editorial Showcase + Connectivity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 border-b border-[rgba(233,226,211,0.14)]">
        <div className="lg:col-span-6 border-b lg:border-b-0 lg:border-r border-[rgba(233,226,211,0.14)] bg-[#070605]">
          <div className="relative overflow-hidden border-b border-[rgba(233,226,211,0.14)]">
            <img
              src="/hero-graph.jpg"
              alt="NexusGraph Knowledge Architecture"
              className="w-full h-64 object-cover grayscale contrast-125 hover:grayscale-0 transition-all duration-700"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070605] via-transparent to-transparent"
            />
          </div>
          <div className="px-6 md:px-10 py-8 flex items-end justify-between gap-4">
            <div>
              <div className="nr-label">02 · Architecture</div>
              <h2 className="nr-serif text-3xl text-[#E9E2D3] mt-2">
                Connected Intelligence
              </h2>
            </div>
            <Link
              href="/compare"
              className="text-[11px] uppercase tracking-[0.26em] text-[#E0A04A] hover:text-[#E9E2D3] transition-colors"
            >
              Compare →
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 px-6 md:px-10 py-10 bg-[#0E0C0A]/75 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="nr-label">03 · System Connectivity</div>
            <div className="divide-y divide-[rgba(233,226,211,0.14)] border-y border-[rgba(233,226,211,0.14)]">
              <div className="py-4 flex items-center justify-between text-xs">
                <span className="uppercase tracking-[0.24em] text-[#A8A196]">
                  Neo4j Database
                </span>
                <span
                  className={`font-mono uppercase tracking-[0.14em] ${
                    health?.neo4j_connected ? "text-[#9DB5A6]" : "text-[#E0A04A]"
                  }`}
                >
                  {health ? (health.neo4j_connected ? "Connected" : "Disconnected") : "Checking"}
                </span>
              </div>
              <div className="py-4 flex items-center justify-between text-xs">
                <span className="uppercase tracking-[0.24em] text-[#A8A196]">
                  LLM Provider
                </span>
                <span className="font-mono text-[#E9E2D3]">
                  {health?.llm_provider ?? "—"}
                </span>
              </div>
              <div className="py-4 flex items-center justify-between text-xs">
                <span className="uppercase tracking-[0.24em] text-[#A8A196]">
                  Embedding Model
                </span>
                <span className="font-mono text-[#E9E2D3] truncate max-w-[240px]">
                  {health?.embedding_model ?? "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#A8A196]">
            FastAPI · Neo4j 2026 · Next.js 15 · Supabase Configured
          </div>
        </div>
      </section>

      {/* Entity Type Distribution */}
      {stats && stats.entity_type_distribution.length > 0 && (
        <section className="px-6 md:px-12 py-12 border-b border-[rgba(233,226,211,0.14)] bg-[#070605]">
          <div className="nr-label mb-6">04 · Entity Taxonomy</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-l border-[rgba(233,226,211,0.14)]">
            {stats.entity_type_distribution.map((row) => (
              <div
                key={row.type}
                className="p-5 border-r border-b border-[rgba(233,226,211,0.14)] flex items-baseline justify-between"
              >
                <span className="text-[11px] uppercase tracking-[0.24em] text-[#A8A196]">
                  {row.type}
                </span>
                <span className="nr-serif text-3xl text-[#E9E2D3]">{row.count}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Demo Walkthrough */}
      <DemoWalkthrough />

      {/* Subtle Giant Wordmark Footer */}
      <footer className="px-4 sm:px-6 md:px-12 py-10 sm:py-16 text-center overflow-hidden">
        <div
          aria-hidden="true"
          className="nr-serif font-light text-[clamp(2.4rem,13vw,11rem)] leading-[0.82] tracking-[-0.04em] select-none"
          style={{
            background: "linear-gradient(180deg, rgba(233,226,211,0.16) 0%, rgba(224,160,74,0.42) 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          NexusGraph
        </div>
      </footer>
    </div>
  );
}
