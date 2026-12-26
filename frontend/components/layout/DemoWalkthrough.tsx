"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, RotateCcw } from "lucide-react";

interface Step {
  num: string;
  label: string;
  title: string;
  duration: string;
  description: string;
  terminal: string[];
  accentTag: string;
  ctaHref: string;
  ctaLabel: string;
}

const DEMO_STEPS: Step[] = [
  {
    num: "01",
    label: "Ingest & Embed",
    title: "From raw documents to 384-dim vectors.",
    duration: "00:00 — 00:06",
    description:
      "Unstructured passages are cleaned, hashed for deduplication, chunked on sentence boundaries, and embedded locally with all-MiniLM-L6-v2 on CPU.",
    terminal: [
      "$ python backend/scripts/seed_demo.py",
      "✓ Neo4j schema ready (constraints + fulltext + vector index)",
      "✓ Embedded 4 chunks with sentence-transformers/all-MiniLM-L6-v2",
      "→ Documents: 4   Chunks: 4   Dimensions: 384 (cosine)",
    ],
    accentTag: "Phase 01 · Corpus",
    ctaHref: "/knowledge-base",
    ctaLabel: "Open Corpus",
  },
  {
    num: "02",
    label: "Resolve Graph",
    title: "Conservative, evidence-verified entities.",
    duration: "00:06 — 00:12",
    description:
      "Extracted relations must include an exact verbatim evidence span from the source chunk. Entities merge only when normalized names, aliases, and types agree.",
    terminal: [
      "Audit: total_canonical_entities = 10, total_relations = 9",
      "Merged: 'Christopher Nolan' (2x exact_normalized_name, score 1.0)",
      "Merged: 'London' (exact_normalized_name, score 1.0)",
      "Merged: 'Syncopy' (exact_normalized_name, score 1.0)",
    ],
    accentTag: "Phase 02 · Taxonomy",
    ctaHref: "/graph",
    ctaLabel: "Inspect Graph",
  },
  {
    num: "03",
    label: "Vector Search",
    title: "Modern CYPHER 25 semantic lookup.",
    duration: "00:12 — 00:18",
    description:
      "When you submit a question, NexusGraph embeds it and executes Neo4j 2026's native VECTOR INDEX SEARCH clause to retrieve top semantic passages.",
    terminal: [
      'QUERY: "In which country was the director of Inception born?"',
      "CYPHER 25 MATCH (c:Chunk) SEARCH c IN (VECTOR INDEX chunk_embedding_idx)",
      "  [1] Inception           score = 0.8866",
      "  [2] Christopher Nolan   score = 0.7112",
    ],
    accentTag: "Phase 03 · Retrieval",
    ctaHref: "/ask",
    ctaLabel: "Try Ask AI",
  },
  {
    num: "04",
    label: "Multi-Hop Path",
    title: "Traverse facts across documents.",
    duration: "00:18 — 00:24",
    description:
      "Seed entities expand via bounded 1–2 hop graph traversal with capped fan-out, surfacing bridging facts that flat vector search alone can miss.",
    terminal: [
      "SEED ENTITY: Inception (WORK)",
      "  Inception —[DIRECTED_BY]→ Christopher Nolan",
      "    └─ evidence: \"directed by Christopher Nolan\"",
      "  Inception —[RELATED_TO]→ Warner Bros. Pictures",
      "    └─ evidence: \"distributed by Warner Bros. Pictures\"",
    ],
    accentTag: "Phase 04 · Traversal",
    ctaHref: "/graph",
    ctaLabel: "View Paths",
  },
  {
    num: "05",
    label: "Rerank & Cite",
    title: "Grounded answers in 121 ms (warm).",
    duration: "00:24 — 00:30",
    description:
      "Reciprocal Rank Fusion merges vector and graph candidates, the Cross-Encoder reranks them, and the LLM answers using only validated chunk citations.",
    terminal: [
      "POST /api/v1/compare → HTTP 200 OK",
      "  fallback_status: null  (0 errors)",
      "  latency_ms: 121.51 ms  (GraphRAG warm query)",
      "  pytest: 7 passed in 4.14s",
    ],
    accentTag: "Phase 05 · Compare",
    ctaHref: "/compare",
    ctaLabel: "Compare Systems",
  },
];

const STEP_DURATION_MS = 5500;

export function DemoWalkthrough() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const tickMs = 50;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (tickMs / STEP_DURATION_MS) * 100;
        if (next >= 100) {
          setActive((curr) => (curr + 1) % DEMO_STEPS.length);
          return 0;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [playing]);

  const step = DEMO_STEPS[active];

  function jumpTo(idx: number) {
    setActive(idx);
    setProgress(0);
  }

  function handleRestart() {
    setActive(0);
    setProgress(0);
    setPlaying(true);
  }

  return (
    <section
      id="demo"
      className="border-b border-[rgba(233,226,211,0.14)] bg-[#070605] px-4 sm:px-6 md:px-12 py-12 sm:py-16 md:py-24"
    >
      <div className="max-w-6xl space-y-10">
        {/* Section header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3">
            <div className="nr-label">05 · Interactive Demo Walkthrough</div>
            <h2 className="nr-serif font-light text-[clamp(2rem,5.5vw,4.5rem)] leading-[0.95] tracking-[-0.03em] text-[#E9E2D3]">
              How It <span className="text-[#E0A04A]">Works.</span>
            </h2>
          </div>

          <div className="flex items-center border border-[rgba(233,226,211,0.18)]">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="h-12 px-5 flex items-center gap-2.5 text-[11px] uppercase tracking-[0.26em] bg-[#E0A04A] text-[#070605] hover:bg-[#E9E2D3] transition-colors"
            >
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              <span>{playing ? "Pause" : "Play"}</span>
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart walkthrough"
              className="h-12 px-4 border-l border-[rgba(233,226,211,0.18)] text-[#A8A196] hover:text-[#E9E2D3] transition-colors"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Video-style player stage */}
        <div className="border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]">
          {/* Top chrome */}
          <div className="px-6 py-3 border-b border-[rgba(233,226,211,0.14)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#E0A04A]">
              {step.accentTag}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#A8A196]">
              {step.duration} · Live Verified Run
            </span>
          </div>

          {/* Main stage body */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5 p-5 sm:p-8 md:p-10 border-b lg:border-b-0 lg:border-r border-[rgba(233,226,211,0.14)] flex flex-col justify-between gap-6 sm:gap-8">
              <div className="space-y-3 sm:space-y-4">
                <div className="nr-serif text-4xl sm:text-6xl font-light text-[#E0A04A]/85 leading-none">
                  {step.num}
                </div>
                <h3 className="nr-serif text-2xl sm:text-3xl md:text-4xl font-light text-[#E9E2D3] leading-[1.08]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#A8A196] leading-[1.75]">
                  {step.description}
                </p>
              </div>
              <Link href={step.ctaHref} className="nr-btn nr-btn-ghost w-fit">
                {step.ctaLabel} →
              </Link>
            </div>

            <div className="lg:col-span-7 p-5 sm:p-8 md:p-10 bg-[#070605] flex flex-col justify-center">
              <div className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#A8A196] mb-3 sm:mb-4">
                Real Output Trace
              </div>
              <div className="border border-[rgba(233,226,211,0.12)] bg-[#0E0C0A] p-4 sm:p-6 space-y-2 font-mono text-[11px] sm:text-xs md:text-[13px] leading-relaxed overflow-x-auto">
                {step.terminal.map((line, i) => (
                  <div
                    key={`${active}-${i}`}
                    className={
                      line.startsWith("$") || line.startsWith("QUERY:") || line.startsWith("SEED")
                        ? "text-[#E0A04A]"
                        : line.includes("✓") || line.includes("passed")
                        ? "text-[#9DB5A6]"
                        : "text-[#E9E2D3]"
                    }
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Hairline progress rail */}
          <div className="h-[2px] w-full bg-[rgba(233,226,211,0.12)] relative overflow-hidden">
            <div
              className="h-full bg-[#E0A04A] transition-[width] duration-75 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Chapter selector strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 border-t border-[rgba(233,226,211,0.14)]">
            {DEMO_STEPS.map((s, idx) => {
              const isCurrent = idx === active;
              return (
                <button
                  type="button"
                  key={s.num}
                  onClick={() => jumpTo(idx)}
                  className={`px-4 py-4 text-left border-r border-b sm:border-b-0 last:border-r-0 border-[rgba(233,226,211,0.14)] transition-colors ${
                    isCurrent
                      ? "bg-[#E9E2D3] text-[#070605]"
                      : "bg-transparent text-[#A8A196] hover:text-[#E9E2D3] hover:bg-[#070605]"
                  }`}
                >
                  <div className="text-[10px] font-mono opacity-70">{s.num}</div>
                  <div className="text-[11px] uppercase tracking-[0.18em] mt-1">
                    {s.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
