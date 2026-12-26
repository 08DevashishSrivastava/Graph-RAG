"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { FileText, Upload } from "lucide-react";
import { API_BASE } from "@/lib/api";

export interface UploadReport {
  status: string;
  document_id: string;
  title: string;
  source: string;
  page_count: number;
  chunks_created: number;
  entities_created: number;
  relations_created: number;
  extraction_mode: string;
  summary: {
    filename: string;
    page_count: number;
    word_count: number;
    char_count: number;
    sentence_count: number;
    top_keywords: string[];
    preview: string;
  };
  top_entities: { id: string; name: string; type: string }[];
}

interface Props {
  onUploaded?: (report: UploadReport) => void;
  compact?: boolean;
}

export function DocumentUploadPanel({ onUploaded, compact = false }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<UploadReport | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`${API_BASE}/documents/upload`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const text = await res.text();
        let detail = text;
        try {
          detail = JSON.parse(text).detail || text;
        } catch {
          // keep raw text
        }
        throw new Error(detail || `Upload failed (${res.status})`);
      }
      const data = (await res.json()) as UploadReport;
      setReport(data);
      onUploaded?.(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`border transition-colors ${
          dragging
            ? "border-[#E0A04A] bg-[#E0A04A]/10"
            : "border-[rgba(233,226,211,0.18)] bg-[#0E0C0A]/75"
        } ${compact ? "p-5" : "p-8 md:p-10"}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,.md"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="size-11 border border-[rgba(233,226,211,0.18)] bg-[#070605] flex items-center justify-center shrink-0 text-[#E0A04A]">
              <Upload className="size-5" />
            </div>
            <div className="space-y-1">
              <div className="nr-label">
                {compact ? "Attach Your Document" : "Upload & Scan Document"}
              </div>
              <p className="text-sm text-[#A8A196] max-w-xl">
                Drop a <span className="text-[#E9E2D3]">.pdf, .txt,</span> or{" "}
                <span className="text-[#E9E2D3]">.md</span> file (max 15 MB). NexusGraph
                extracts its text, embeds every chunk into Neo4j, links entities, and
                combines it with the reference corpus on every query.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="nr-btn nr-btn-primary disabled:opacity-50"
          >
            {uploading ? "Scanning & Indexing..." : "Select PDF / Doc"}
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-[#B04A5C]/50 bg-[#0E0C0A] px-5 py-3 text-xs font-mono text-[#B04A5C]">
          {error}
        </div>
      )}

      {report && (
        <div className="border border-[#9DB5A6]/45 bg-[#0E0C0A]/90 p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[rgba(233,226,211,0.14)] pb-4">
            <div className="flex items-center gap-3">
              <FileText className="size-5 text-[#9DB5A6]" />
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#9DB5A6]">
                  Scan Complete · Indexed Into Neo4j
                </div>
                <div className="nr-serif text-2xl text-[#E9E2D3] mt-0.5">
                  {report.title}
                </div>
              </div>
            </div>
            <Link href="/ask" className="nr-btn nr-btn-ghost">
              Ask About This Doc →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 border-t border-l border-[rgba(233,226,211,0.14)]">
            {[
              { label: "Pages", value: report.page_count },
              { label: "Words", value: report.summary.word_count },
              { label: "Chunks", value: report.chunks_created },
              { label: "Entities", value: report.entities_created },
              { label: "Relations", value: report.relations_created },
            ].map((item) => (
              <div
                key={item.label}
                className="p-4 border-r border-b border-[rgba(233,226,211,0.14)]"
              >
                <div className="text-[9px] uppercase tracking-[0.26em] text-[#A8A196]">
                  {item.label}
                </div>
                <div className="nr-serif text-3xl text-[#E9E2D3] mt-1 tabular-nums">
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {report.summary.top_keywords.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-[0.26em] text-[#A8A196]">
                Key Terms Detected
              </div>
              <div className="flex flex-wrap gap-2">
                {report.summary.top_keywords.map((kw) => (
                  <span
                    key={kw}
                    className="text-[11px] font-mono border border-[rgba(233,226,211,0.16)] bg-[#070605] px-2.5 py-1 text-[#E0A04A]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {report.top_entities.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-[0.26em] text-[#A8A196]">
                Extracted Entities Added to Graph
              </div>
              <div className="flex flex-wrap gap-2">
                {report.top_entities.map((ent) => (
                  <span
                    key={ent.id}
                    className="text-[11px] font-mono border border-[rgba(233,226,211,0.16)] bg-[#070605] px-2.5 py-1 text-[#E9E2D3]"
                  >
                    {ent.name} <span className="text-[#9DB5A6]">· {ent.type}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-[0.26em] text-[#A8A196]">
              Extracted Text Preview
            </div>
            <p className="text-xs text-[#A8A196] leading-relaxed bg-[#070605] border border-[rgba(233,226,211,0.12)] p-4">
              {report.summary.preview}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
