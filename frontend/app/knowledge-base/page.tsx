"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import { DocumentUploadPanel } from "@/components/upload/DocumentUploadPanel";

interface DocItem {
  id: string;
  title: string;
  source: string;
  chunk_count: number;
}

export default function KnowledgeBasePage() {
  const [stats, setStats] = useState<{
    documents: number;
    chunks: number;
    entities: number;
    relations: number;
  } | null>(null);
  const [docs, setDocs] = useState<DocItem[]>([]);

  function refresh() {
    apiGet<{ documents: number; chunks: number; entities: number; relations: number }>("/stats")
      .then(setStats)
      .catch(() => setStats(null));
    apiGet<{ documents: DocItem[] }>("/documents")
      .then((res) => setDocs(res.documents || []))
      .catch(() => setDocs([]));
  }

  useEffect(() => {
    refresh();
  }, []);

  const rows = [
    { label: "Documents", value: stats?.documents ?? 0 },
    { label: "Chunks", value: stats?.chunks ?? 0 },
    { label: "Entities", value: stats?.entities ?? 0 },
    { label: "Relations", value: stats?.relations ?? 0 },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-4 sm:px-6 md:px-12 py-8 sm:py-14">
        <div className="nr-label mb-2 sm:mb-3">05 · Shared Corpus &amp; Uploads</div>
        <h1 className="nr-serif font-light text-[clamp(2.4rem,7vw,6rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
          The <span className="text-[#E0A04A]">Corpus.</span>
        </h1>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75">
        {rows.map((r, idx) => (
          <div
            key={r.label}
            className={`px-4 sm:px-6 md:px-10 py-6 sm:py-10 ${
              idx < 3 ? "border-r border-[rgba(233,226,211,0.14)]" : ""
            }`}
          >
            <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.34em] text-[#A8A196]">
              {r.label}
            </div>
            <div className="nr-serif text-3xl sm:text-5xl font-light text-[#E9E2D3] mt-2 sm:mt-3 tabular-nums">
              {r.value}
            </div>
          </div>
        ))}
      </div>

      {/* Upload & Scan PDF / Document */}
      <section className="px-6 md:px-12 py-12 border-b border-[rgba(233,226,211,0.14)]">
        <div className="max-w-5xl">
          <DocumentUploadPanel onUploaded={() => refresh()} />
        </div>
      </section>

      {/* Indexed Documents List */}
      <section className="px-6 md:px-12 py-12 border-b border-[rgba(233,226,211,0.14)] bg-[#070605]">
        <div className="max-w-5xl space-y-5">
          <div className="nr-label">Indexed Documents ({docs.length})</div>
          {docs.length === 0 ? (
            <div className="border border-[rgba(233,226,211,0.14)] p-8 text-xs font-mono uppercase tracking-[0.2em] text-[#A8A196]">
              No documents indexed yet.
            </div>
          ) : (
            <div className="border border-[rgba(233,226,211,0.14)] divide-y divide-[rgba(233,226,211,0.1)]">
              {docs.map((d) => {
                const isUpload = d.source === "user_upload";
                return (
                  <div
                    key={d.id}
                    className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#0E0C0A] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-[9px] font-mono uppercase tracking-[0.2em] border px-2 py-0.5 ${
                          isUpload
                            ? "border-[#E0A04A] text-[#E0A04A]"
                            : "border-[rgba(233,226,211,0.2)] text-[#9DB5A6]"
                        }`}
                      >
                        {isUpload ? "User PDF" : "Reference"}
                      </span>
                      <span className="nr-serif text-xl text-[#E9E2D3]">{d.title}</span>
                    </div>
                    <span className="text-[10px] font-mono text-[#A8A196]">
                      {d.chunk_count} chunk{d.chunk_count === 1 ? "" : "s"} · {d.id}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
