<div align="center">

# NexusGraph AI

**Beyond Retrieval. Connected Intelligence.**

*An Explainable Multi-Hop Graph Retrieval-Augmented Generation (GraphRAG) System*

![Python](https://img.shields.io/badge/Python-3.12-E0A04A?style=flat-square&labelColor=070605)
![FastAPI](https://img.shields.io/badge/FastAPI-Modular_Monolith-E0A04A?style=flat-square&labelColor=070605)
![Next.js](https://img.shields.io/badge/Next.js-15_App_Router-E9E2D3?style=flat-square&labelColor=070605)
![Neo4j](https://img.shields.io/badge/Neo4j-2026_Community-9DB5A6?style=flat-square&labelColor=070605)
![Supabase](https://img.shields.io/badge/Auth-Supabase-B04A5C?style=flat-square&labelColor=070605)
![License](https://img.shields.io/badge/Budget-Zero_Cost_Local-E9E2D3?style=flat-square&labelColor=070605)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Core Capabilities](#core-capabilities)
- [System Architecture](#system-architecture)
- [Indexing Pipeline](#indexing-pipeline)
- [Multi-Hop Query Pipeline](#multi-hop-query-pipeline)
- [Knowledge Graph Schema](#knowledge-graph-schema)
- [Project Roadmap](#project-roadmap)
- [UI Design System (Noir)](#ui-design-system-noir)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Quick Start (Windows PowerShell)](#quick-start-windows-powershell)
- [Environment Variables](#environment-variables)
- [Dataset & Scientific Evaluation](#dataset--scientific-evaluation)
- [Testing & Security](#testing--security)
- [Documentation Links](#documentation-links)
- [Limitations & Future Work](#limitations--future-work)

---

## Overview

Traditional Retrieval-Augmented Generation (RAG) relies solely on flat vector similarity search. When a question requires connecting facts spread across **multiple documents** (*multi-hop reasoning*), plain vector retrieval often misses the bridging context.

**NexusGraph AI** transforms unstructured documents (HotpotQA distractor benchmark) into a deduplicated **Neo4j knowledge graph** and unifies:

1. **Semantic Vector Retrieval** (`all-MiniLM-L6-v2`, 384-dim cosine similarity)
2. **Entity Linking & Bounded 1–2 Hop Graph Traversal**
3. **Reciprocal Rank Fusion (RRF)** to merge vector and graph candidates
4. **Cross-Encoder Reranking** (`ms-marco-MiniLM-L-6-v2`)
5. **Grounded LLM Generation** with strict citation ID validation and prompt-injection resistance

Every answer returns:
- Concise grounded final answer
- Validated chunk citations & expandable supporting passages
- Actual retrieved graph entities, relationships, and multi-hop paths
- Retrieval mode (`vector`, `vector_rerank`, `graphrag`)
- Evidence sufficiency status (`sufficient`, `partial`, `insufficient`, `conflicting`)
- Latency (`ms`), token usage, and transparent fallback status

---

## Core Capabilities

| Capability | Description |
|---|---|
| **3 Comparable Retrieval Systems** | Plain Vector RAG (A), Vector + Cross-Encoder Reranker (B), and Hybrid GraphRAG (C) |
| **Explainable Citations** | Every returned citation ID is post-validated against the actually retrieved context chunks |
| **Evidence-Verified Extraction** | LLM-extracted relations are rejected unless their verbatim `evidence_span` exists in the source chunk |
| **Conservative Entity Resolution** | Unicode/case/punctuation normalization, alias lookup, entity-type compatibility, and RapidFuzz matching |
| **SQLite Extraction Cache** | Checkpoints every chunk by `sha256(content_hash + model_id + prompt_version)` to save free-tier LLM quota |
| **CPU-Optimized Inference** | Lazy-loaded singleton models tuned for Intel Core 5 / 16 GB RAM without requiring a GPU |
| **Provider Abstraction** | Swap between Google Gemini (default), Groq, Ollama, or deterministic Mock mode via `.env` |
| **Noir Research UI** | 9-page Next.js 15 App Router frontend with smoke flow-field canvas, 3D rotating topology, and Cytoscape.js |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend — Next.js 15 App Router (Port 3000)"]
        UI["Noir Research UI\nOverview · Ask AI · Compare · Graph\nCorpus · Evaluation · Settings · Manifesto · Access"]
        VIS["Interactive Layer\nSmoke Flow-Field Canvas · 3D Graph Topology · Cytoscape.js"]
        UI --- VIS
    end

    subgraph Auth["Authentication (Optional)"]
        SUP["Supabase Auth\nEmail / Password"]
    end

    subgraph Backend["Backend — FastAPI Modular Monolith (Port 8000)"]
        API["Versioned REST API (/api/v1)"]
        SEC["Security Middleware\nCORS · Admin Token · Pydantic Validation"]
        RET["Retrieval Pipeline\nSystem A / System B / System C"]
        FUS["Reciprocal Rank Fusion (RRF)"]
        GEN["Grounded Answer Generator\nStrict Citation Validation"]
        ING["HotpotQA Ingestion & Chunking"]
        EXT["Structured LLM Extraction"]
        RES["Entity Resolution Engine"]
        EVAL["Scientific Evaluation\nEM · Token F1 · SF Recall · Bootstrap CI"]
    end

    subgraph Models["Local CPU Models (Lazy Singleton)"]
        EMB["all-MiniLM-L6-v2\n384-dim Embeddings"]
        RR["ms-marco-MiniLM-L-6-v2\nCross-Encoder Reranker"]
    end

    subgraph LLM["LLM Provider Layer"]
        GEM["Google Gemini\n(Primary)"]
        ALT["Groq / Ollama / Mock\n(Configurable)"]
    end

    subgraph Storage["Persistence Layer"]
        NEO[("Neo4j 2026 Community\nGraph + Full-Text + Vector Index")]
        SQL[("SQLite Cache\nExtractions · Failures · Jobs")]
    end

    UI <-->|"HTTP / JSON"| API
    UI -.->|"Auth Token"| SUP
    API --> SEC
    SEC --> RET
    SEC --> ING
    SEC --> EVAL
    RET --> EMB
    RET --> NEO
    RET --> FUS
    FUS --> RR
    RR --> GEN
    GEN --> GEM
    GEN -.-> ALT
    ING --> EXT
    EXT --> SQL
    EXT --> GEM
    ING --> RES
    RES --> NEO
    EVAL --> RET
```

---

## Indexing Pipeline

```mermaid
flowchart LR
    A["HotpotQA Distractor\n(HF Datasets)"] --> B["Clean & Deduplicate\n(SHA-256 Content Hash)"]
    B --> C["Sentence-Aware Chunking\n(Preserve sentence_ids)"]
    C --> D["Batch Embeddings\n(all-MiniLM-L6-v2, 384d)"]
    C --> E["Structured Extraction\n(Fixed Taxonomy + Cache)"]
    E --> F["Evidence Span Check\n(Reject Fabricated Edges)"]
    F --> G["Entity Resolution\n(Type + Alias + RapidFuzz)"]
    D --> H[("Neo4j Upsert\nIdempotent MERGE")]
    G --> H
    H --> I["Indexes Ready\nVector + Full-Text + Constraints"]
```

> **Data Isolation Rule:** Benchmark questions, ground-truth answers, and supporting-fact labels are stored strictly in `data/evaluation/` and are **never** attached to indexed documents or chunks.

---

## Multi-Hop Query Pipeline

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js Frontend
    participant API as FastAPI /api/v1/ask
    participant Emb as all-MiniLM-L6-v2
    participant Neo as Neo4j 2026
    participant RR as Cross-Encoder
    participant LLM as Gemini Provider

    User->>UI: Submit question + mode (graphrag)
    UI->>API: POST /api/v1/ask
    API->>Emb: Encode question (384-dim)
    Emb-->>API: Query vector
    API->>Neo: Modern Vector SEARCH (top-K chunks)
    Neo-->>API: Vector candidates
    API->>Neo: Full-text entity lookup
    Neo-->>API: Seed entities
    alt Entities linked
        API->>Neo: Bounded 1-2 hop expansion (capped fan-out)
        Neo-->>API: Neighbors, relations & evidence chunks
        API->>API: Reciprocal Rank Fusion (RRF)
    else Linking empty
        API->>API: Graceful fallback to vector candidates
    end
    API->>RR: Rerank (question, chunk) pairs
    RR-->>API: Sorted top-k chunks
    API->>LLM: Grounded prompt (untrusted data rules)
    LLM-->>API: JSON {answer, citations, evidence_status}
    API->>API: Post-validate citation IDs
    API-->>UI: Answer + citations + graph paths + latency
    UI-->>User: Render answer, passages & paths
```

---

## Knowledge Graph Schema

```mermaid
erDiagram
    DOCUMENT ||--o{ CHUNK : HAS_CHUNK
    CHUNK }o--o{ ENTITY : MENTIONS
    ENTITY }o--o{ ENTITY : REL

    DOCUMENT {
        string id UK
        string title
        string source
        string content_hash
    }
    CHUNK {
        string id UK
        string document_id
        string text
        string_array sentence_ids
        float_array embedding "384-dim cosine"
        string content_hash
    }
    ENTITY {
        string id UK
        string name
        string normalized_name
        string type "PERSON|ORG|LOC|WORK|EVENT|DATE|CONCEPT|OTHER"
        string_array aliases
        float_array embedding
    }
    REL {
        string id UK
        string type "BORN_IN|LOCATED_IN|DIRECTED_BY|..."
        string_array evidence_chunk_ids
        string_array evidence_spans
    }
```

---

## Project Roadmap

```mermaid
flowchart LR
    P0["Phase 0\nArchitecture &\nDocker"] --> P1["Phase 1\nHotpotQA &\nChunking"]
    P1 --> P2["Phase 2\nEmbeddings &\nVector RAG"]
    P2 --> P3["Phase 3\nKG Extraction\n& SQLite Cache"]
    P3 --> P4["Phase 4\nEntity\nResolution"]
    P4 --> P5["Phase 5\nNeo4j Schema\n& Vector SEARCH"]
    P5 --> P6["Phase 6\nHybrid Graph\nRetrieval & RRF"]
    P6 --> P7["Phase 7\nReranker &\nCitations"]
    P7 --> P8["Phase 8\nQuestion\nDecomposition"]
    P8 --> P9["Phase 9\nScientific\nEvaluation"]
    P9 --> P10["Phase 10\nNoir UI &\nSupabase Auth"]
    P10 --> P11["Phase 11\nFull Test Suite\n& Benchmarks"]
    P11 --> P12["Phase 12\nCloud Deploy\n(AuraDB + Vercel)"]
```

| Phase | Milestone | Status |
|---|---|---|
| **0–5** | Architecture, Docker, HotpotQA loader, Embeddings, Extraction + Cache, Entity Resolution, Neo4j schema | Implemented |
| **6–7** | Hybrid GraphRAG traversal, RRF fusion, Cross-Encoder reranking, Grounded Answer Generator | Implemented |
| **8** | Optional bounded multi-step question decomposition | Planned |
| **9** | Evaluation metrics (EM, Token F1, SF Recall, Paired Bootstrap CI) | Implemented (Runner script next) |
| **10** | Full 9-page Noir frontend, smoke canvas, 3D topology, Cytoscape.js, Supabase Login | Implemented |
| **11** | Run full pytest suite + live HotpotQA 20/100 question benchmarks | Pending |
| **12** | Public deployment (Vercel + Python host + Neo4j AuraDB Free) | Pending |

---

## UI Design System (Noir)

The frontend follows a minimalist **Noir** editorial design language:

| Token | Hex | Purpose |
|---|---|---|
| `--nr-black` | `#070605` | Page canvas background |
| `--nr-ink` | `#0E0C0A` | Raised panels & cards |
| `--nr-bone` | `#E9E2D3` | Primary typography & smoke particles (84%) |
| `--nr-mute` | `#A8A196` | Secondary copy & metadata |
| `--nr-amber` | `#E0A04A` | Single primary accent & amber smoke particles (16%) |
| `--nr-line` | `rgba(233,226,211,0.14)` | Structural 1px hairline dividers |
| `--nr-sage` | `#9DB5A6` | Top-note atmospheric glow & positive states |
| `--nr-rose` | `#B04A5C` | Heart-note atmospheric glow & error states |

- **Typography**: Italic serif display (`Cormorant Garamond` / `Playfair Display` fallback stack) paired with uppercase tracked-out sans labels (`0.34em`) and monospace telemetry.
- **Interactive Canvas**: Half-resolution flow-field smoke simulation with 240px tangential pointer swirl and particle respawns, plus a rotating 3D graph topology and Cytoscape.js subgraph explorer.

---

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React, Cytoscape.js, Recharts, Zod
- **Backend**: Python 3.12, FastAPI, Pydantic v2, Pydantic Settings, Uvicorn, Official Neo4j Driver, HTTPX, RapidFuzz, Tenacity, Pytest
- **AI Models (CPU-friendly)**: `sentence-transformers/all-MiniLM-L6-v2` (384-dim), `cross-encoder/ms-marco-MiniLM-L-6-v2`, Google Gemini (`GEMINI_MODEL`)
- **Databases**: Neo4j 2026 Community Edition (Docker), SQLite (extraction cache & job checkpoints), Supabase (optional Auth)
- **Infrastructure**: Docker Compose, separate backend/frontend Dockerfiles, persistent volumes

---

## Project Structure

```text
Graph-RAG/
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app & /api/v1 routes
│   │   ├── config.py                  # Pydantic Settings configuration
│   │   ├── database/
│   │   │   ├── neo4j_client.py        # Schema, MERGE, vector SEARCH, bounded expansion
│   │   │   └── cache.py               # SQLite extraction cache & job persistence
│   │   ├── providers/llm.py           # Gemini / Groq / Ollama / Mock abstraction
│   │   ├── ingestion/hotpotqa.py      # Dataset download, dedup & sentence chunking
│   │   ├── extraction/extractor.py    # Structured KG extraction + evidence validation
│   │   ├── entity_resolution/resolver.py # Conservative type-aware entity resolution
│   │   ├── retrieval/
│   │   │   ├── fusion.py              # Reciprocal Rank Fusion (RRF)
│   │   │   └── pipeline.py            # Vector, Vector+Rerank & GraphRAG pipelines
│   │   ├── generation/answer_generator.py # Grounded answers & citation validation
│   │   ├── evaluation/metrics.py      # EM, Token F1, SF Recall, Bootstrap CI
│   │   ├── services/models.py         # Lazy singleton CPU embedding & reranker
│   │   ├── schemas/models.py          # Pydantic request/response schemas
│   │   ├── security/auth.py           # Admin token protection
│   │   └── utils/text.py              # Normalization & stable hashing
│   ├── scripts/ingest_hotpotqa.py     # Explicit CLI ingestion script
│   ├── tests/test_core.py             # Deterministic unit tests
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── app/
│   │   ├── page.tsx                   # 01 Overview (Hero, 3D Graph, Telemetry)
│   │   ├── ask/page.tsx               # 02 Ask AI Workbench
│   │   ├── compare/page.tsx           # 03 Side-by-Side Comparison
│   │   ├── graph/page.tsx             # 04 Interactive Cytoscape.js Graph Explorer
│   │   ├── knowledge-base/page.tsx    # 05 Shared Corpus Summary
│   │   ├── evaluation/page.tsx        # 06 Scientific Evaluation Ledger
│   │   ├── settings/page.tsx          # 07 Safe Public Config
│   │   ├── about/page.tsx             # 08 System Manifesto
│   │   └── login/page.tsx             # 09 Supabase Authentication
│   ├── components/
│   │   ├── layout/                    # Sidebar, FloatingWebBg, CursorGlow, FloatingMascot
│   │   └── graph/Hero3DGraph.tsx      # 3D rotating knowledge graph sphere
│   ├── lib/api.ts                     # Fetch helpers
│   ├── public/                        # Generated 3D hero artwork & companion mascot
│   ├── package.json
│   └── Dockerfile
├── docs/
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── TECHNICAL_DECISIONS.md
│   └── INTERVIEW_GUIDE.md
├── docker-compose.yml
├── .env.example                       # Safe placeholders only
├── .gitignore                         # Excludes .env, .env.local, caches & secrets
├── run.md                             # Beginner-friendly Windows PowerShell guide
└── README.md
```

---

## API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Neo4j connectivity, LLM provider, model status |
| `GET` | `/api/v1/stats` | Public | Document, chunk, entity, relation counts & taxonomy |
| `GET` | `/api/v1/config/public` | Public | Safe read-only runtime configuration |
| `POST` | `/api/v1/ask` | Public | Query using `vector`, `vector_rerank`, or `graphrag` |
| `POST` | `/api/v1/compare` | Public | Run all 3 systems side by side (+ optional EM/F1) |
| `GET` | `/api/v1/graph` | Public | Bounded subgraph (`limit`, `entity_type`) |
| `GET` | `/api/v1/graph/entities` | Public | Full-text entity search |
| `POST` | `/api/v1/ingestion/jobs` | Admin | Queue ingestion job (`X-Admin-Token`) |
| `GET` | `/api/v1/ingestion/jobs/{id}` | Public | Inspect ingestion job status |
| `POST` | `/api/v1/evaluation/jobs` | Admin | Queue evaluation job (`X-Admin-Token`) |
| `GET` | `/api/v1/evaluation/results` | Public | Load `results/latest/metrics.json` |

---

## Quick Start (Windows PowerShell)

### 1. Clone & Configure Environment

```powershell
git clone https://github.com/08DevashishSrivastava/Graph-RAG.git
cd Graph-RAG
Copy-Item .env.example .env
```

Edit `.env` and add your `GEMINI_API_KEY` (and optional Supabase URL/key).

### 2. Start Services

**Option A — Docker Compose (Recommended):**
```powershell
docker compose up --build
```

**Option B — Local Dev (Neo4j in Docker, App on Host):**
```powershell
# Start Neo4j
docker compose up -d neo4j

# Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

### 3. Ingest Smoke Dataset (5 Questions)

```powershell
python backend\scripts\ingest_hotpotqa.py --split smoke --sample-size 5 --seed 42
```

### 4. Open Local URLs

- **Frontend**: `http://localhost:3000`
- **Backend API**: `http://localhost:8000`
- **Swagger Docs**: `http://localhost:8000/docs`
- **Neo4j Browser**: `http://localhost:7474`

---

## Environment Variables

> **Security Note:** Real `.env` and `frontend/.env.local` files are strictly excluded via [`.gitignore`](.gitignore) and are never pushed to GitHub. Only [`.env.example`](.env.example) is tracked.

| Variable | Description | Default |
|---|---|---|
| `NEO4J_URI` | Neo4j Bolt URI | `bolt://neo4j:7687` |
| `NEO4J_USERNAME` | Neo4j user | `neo4j` |
| `NEO4J_PASSWORD` | Neo4j password | *(set in `.env`)* |
| `LLM_PROVIDER` | `gemini` \| `groq` \| `ollama` \| `mock` | `gemini` |
| `GEMINI_API_KEY` | Google AI Studio API key | *(set in `.env`)* |
| `GEMINI_MODEL` | Gemini model supporting JSON output | `gemini-2.5-flash` |
| `ADMIN_API_TOKEN` | Token protecting mutation endpoints | *(change in `.env`)* |
| `NEXT_PUBLIC_API_URL` | FastAPI base URL for frontend | `http://localhost:8000/api/v1` |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional Supabase project URL | *(set in `.env.local`)* |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional Supabase publishable key | *(set in `.env.local`)* |

---

## Dataset & Scientific Evaluation

- **Primary Benchmark**: HotpotQA distractor split (deterministic seeds).
- **Controlled Splits**: Smoke (`5` questions), Development (`20`), Full (`100–200`).
- **Metrics**: HotpotQA-normalized Exact Match (EM), Token-level F1, sentence-level supporting-fact recall, all-support recall, P50/P95 latency, and paired bootstrap 95% confidence intervals.
- **Fairness**: All three retrieval systems share the exact same corpus, embedding model, LLM generator, and context token budget.

---

## Testing & Security

- **Run unit tests:**
  ```powershell
  python -m pytest backend/tests/test_core.py -v
  ```
- **Security Controls:**
  - Parameterized Cypher queries everywhere (no user input interpolated into Cypher)
  - Prompt-injection resistant system prompts treating retrieved chunks as untrusted data
  - Strict citation ID post-validation
  - Admin token protection (`X-Admin-Token`) & `PUBLIC_DEMO_MODE` switch
  - Environment-based secret management with `.env` / `.env.local` excluded in `.gitignore`

---

## Documentation Links

- [Architecture Specification](docs/ARCHITECTURE.md)
- [Implementation Plan & Checklist](docs/IMPLEMENTATION_PLAN.md)
- [Technical Decisions (Hinglish)](docs/TECHNICAL_DECISIONS.md)
- [Technical Interview Guide](docs/INTERVIEW_GUIDE.md)
- [Beginner Run Guide (`run.md`)](run.md)

---

## Limitations & Future Work

- Public cloud deployment (Vercel + Python backend + Neo4j AuraDB Free) is pending credential setup.
- Controlled HotpotQA corpus is designed for reproducible multi-hop benchmarking, not open-web search.
- Upcoming milestones: multi-step question decomposition runner, PDF/TXT document upload, full scientific benchmark tables with Recharts visualizations, and GitHub Actions CI.

---

<div align="center">
  <sub>Built as an explainable, research-oriented GraphRAG workbench · <strong>NexusGraph AI</strong></sub>
</div>
