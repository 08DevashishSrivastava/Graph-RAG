# NexusGraph AI — Architecture

**Tagline:** Beyond Retrieval. Connected Intelligence.

NexusGraph AI is an explainable multi-hop Graph Retrieval-Augmented Generation (GraphRAG) system designed as a **modular monolith** optimized for CPU-based inference (Intel Core 5 210H, 16 GB RAM, Windows 11 + Docker Desktop).

## High-Level System Architecture

```mermaid
flowchart LR
    subgraph Frontend["Next.js 15 App Router (TypeScript + Tailwind)"]
        UI[Dashboard / Ask / Compare / Graph / KB / Eval]
    end

    subgraph Backend["FastAPI Modular Monolith (Python 3.12)"]
        API[Versioned REST API /api/v1]
        RET[Retrieval Engine: Vector / Rerank / GraphRAG]
        GEN[Grounded Answer Generator + Citations]
        ING[Ingestion & HotpotQA Pipeline]
        EXT[LLM Structured Extraction + Cache]
        RES[Entity Resolution]
        EVAL[Scientific Evaluation Engine]
    end

    subgraph Storage["Storage Layer"]
        NEO[(Neo4j 2026+ Community\nVector + Full-Text + Graph)]
        SQL[(SQLite / JSONL\nExtraction Cache & Checkpoints)]
    end

    subgraph Models["Models"]
        EMB[all-MiniLM-L6-v2\n384-dim CPU]
        RR[ms-marco-MiniLM-L-6-v2\nCross-Encoder CPU]
        LLM[Gemini API\nProvider Abstraction]
    end

    UI <-->|JSON / HTTP| API
    API --> RET
    API --> ING
    API --> EVAL
    RET --> NEO
    RET --> EMB
    RET --> RR
    RET --> GEN
    GEN --> LLM
    ING --> EXT
    EXT --> SQL
    EXT --> LLM
    ING --> RES
    RES --> NEO
    EVAL --> RET
```

## Graph Database Schema

```text
(:Document {id, title, source, content_hash})
    -[:HAS_CHUNK]->
(:Chunk {id, document_id, text, sentence_ids, embedding, content_hash})
    -[:MENTIONS]->
(:Entity {id, name, normalized_name, type, aliases, embedding})
    -[:REL {id, type, evidence_chunk_ids, evidence_spans}]->
(:Entity)
```

## Indexing Pipeline

1. **Dataset Download**: HotpotQA distractor dataset via Hugging Face `datasets` (deterministic random seed).
2. **Cleaning & Deduplication**: Stable SHA-256 content hashes for documents and paragraphs.
3. **Sentence-Aware Chunking**: Preserves `document_id`, `sentence_ids` for exact supporting-fact mapping.
4. **Embedding Generation**: Batched `sentence-transformers/all-MiniLM-L6-v2` (384-dim, normalized for cosine similarity).
5. **Structured Extraction**: Fixed entity taxonomy (`PERSON`, `ORGANIZATION`, `LOCATION`, `WORK`, `EVENT`, `DATE`, `CONCEPT`, `OTHER`) and relation taxonomy with verbatim evidence span validation. Cached in SQLite keyed by `(content_hash, model_id, prompt_version)`.
6. **Entity Resolution**: Unicode/case/punctuation normalization, alias lookup, type compatibility, fuzzy (`RapidFuzz`) + embedding similarity, conservative thresholds.
7. **Idempotent Neo4j Ingestion**: Parameterized Cypher `MERGE` with uniqueness constraints, full-text index, and 384-dim cosine vector index.

## Query Pipeline (3 Retrieval Modes)

- **System A — Plain Vector RAG**: Embed question → Neo4j vector `SEARCH` top-k → deduplicate → grounded LLM answer.
- **System B — Vector RAG + Reranker**: Vector top-N candidates → Cross-Encoder (`ms-marco-MiniLM-L-6-v2`) → top-k → grounded LLM answer.
- **System C — GraphRAG**: Vector candidates + Question Entity Extraction & Linking (alias + fuzzy + embedding) → Bounded 1–2 hop graph traversal (fan-out capped) → RRF fusion → Cross-Encoder reranking → evidence-backed graph triples & paths → grounded LLM answer.

## Security & Reliability

- Parameterized Cypher everywhere (no raw string interpolation of user input).
- Prompt-injection resistant system prompts treating retrieved chunks as untrusted data.
- Admin token protection (`X-Admin-Token`) for ingestion and evaluation mutation endpoints.
- Strict citation ID validation against retrieved chunk IDs.
- Graceful fallback to vector retrieval when entity linking fails (exposed via `fallback_status`).
