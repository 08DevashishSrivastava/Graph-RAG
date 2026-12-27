<div align="center">

<img src="frontend/public/hero-graph.jpg" alt="NexusGraph AI — 3D Knowledge Graph Architecture" width="100%" />

<br />
demo link - https://graph-rag-7bcg.vercel.app/

# NexusGraph AI

**Beyond Retrieval. Connected Intelligence.**

*An Explainable Multi-Hop Graph Retrieval-Augmented Generation (GraphRAG) Platform with PDF Scanning, Query-Built Graphs, and Interactive 3D Global Earth*

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-E0A04A?style=flat-square&labelColor=070605)](https://graph-rag-w4bj.vercel.app/)
[![Python](https://img.shields.io/badge/Python-3.12-E0A04A?style=flat-square&labelColor=070605)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Modular_Monolith-E0A04A?style=flat-square&labelColor=070605)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-15_App_Router-E9E2D3?style=flat-square&labelColor=070605)](https://nextjs.org/)
[![Neo4j](https://img.shields.io/badge/Neo4j-2026_CYPHER_25-9DB5A6?style=flat-square&labelColor=070605)](https://neo4j.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_&_Locations-B04A5C?style=flat-square&labelColor=070605)](https://supabase.com/)
[![Tests](https://img.shields.io/badge/pytest-7%2F7_passing-9DB5A6?style=flat-square&labelColor=070605)](#verified-local-test-results)

### Live Demo

**[NexusGraph — Beyond Retrieval. Connected Intelligence.](https://graph-rag-w4bj.vercel.app/)**

<br />

<img src="frontend/public/ai-mascot.jpg" alt="NexusGraph AI Companion" width="140" />

</div>

---

## Table of Contents

- [Overview](#overview)
- [What Makes NexusGraph Different](#what-makes-nexusgraph-different)
- [System Architecture](#system-architecture)
- [Indexing & PDF Upload Pipeline](#indexing--pdf-upload-pipeline)
- [Multi-Hop Query Pipeline](#multi-hop-query-pipeline)
- [Knowledge Graph Schema](#knowledge-graph-schema)
- [Sample Test Questions (12 Multi-Field Cases)](#sample-test-questions-12-multi-field-cases)
- [Project Roadmap](#project-roadmap)
- [Noir UI Design System](#noir-ui-design-system)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Quick Start (Windows PowerShell)](#quick-start-windows-powershell)
- [Supabase Setup (Auth & Live Locations)](#supabase-setup-auth--live-locations)
- [Environment Variables](#environment-variables)
- [Verified Local Test Results](#verified-local-test-results)
- [Documentation Links](#documentation-links)
- [Security & Limitations](#security--limitations)

---

## Overview

Traditional Retrieval-Augmented Generation (RAG) relies solely on flat vector similarity search. When a question requires connecting facts distributed across **multiple documents** (*multi-hop reasoning*), plain vector retrieval often misses the bridging context.

**NexusGraph AI** transforms unstructured documents and user-uploaded PDFs into a unified **Neo4j 2026 knowledge graph**, combining:

1. **Semantic Vector Retrieval** (`all-MiniLM-L6-v2`, 384-dim cosine similarity via `CYPHER 25 SEARCH`)
2. **Lucene-Safe Entity Linking & Bounded 1–2 Hop Graph Traversal**
3. **Reciprocal Rank Fusion (RRF)** to merge vector and graph candidates
4. **Cross-Encoder Reranking** (`ms-marco-MiniLM-L-6-v2`)
5. **Grounded Answer Generation** (Google Gemini primary, plus automatic `local-extractive:v1` fallback when no API key is set) with strict citation ID validation

Every response includes:
- Grounded final answer & evidence sufficiency status (`sufficient`, `partial`, `insufficient`, `conflicting`)
- Validated chunk citations, similarity/rerank scores & expandable passages
- **Query-Built Dynamic Knowledge Graph** (Cytoscape.js) with linked entities & verbatim relationship evidence spans
- **Interactive 3D Global Earth** plotting geographic entities, geodesic arcs, and optional live GPS user location
- Retrieval mode, latency (`ms`), token usage & transparent fallback reporting

---

## What Makes NexusGraph Different

| Feature | Details |
|---|---|
| **3 Comparable Retrieval Systems** | Plain Vector RAG (`A`), Vector + Cross-Encoder Reranker (`B`), and Hybrid GraphRAG (`C`) side-by-side on `/compare` |
| **PDF / Document Upload & Scan** | Drag-and-drop `.pdf`, `.txt`, or `.md` on `/knowledge-base` or `/ask` — indexed into the same Neo4j graph so queries analyze **both** your PDF and reference docs |
| **Query-Built Subgraph** | Typing any question on `/ask` or `/graph` dynamically rebuilds the Cytoscape.js knowledge graph around its real entities and relations |
| **3D Global Earth + Live GPS** | Drag-to-rotate canvas globe with pulsing amber location pins, geodesic arcs, and **Share Live Location** persisted to Supabase (`public.user_locations`) |
| **Interactive Walkthrough Player** | Video-style 5-chapter **How It Works** demo player (`Play / Pause / Restart`) using verified live outputs |
| **Zero-Cost Offline Fallback** | `local-extractive:v1` extracts factual sentences from retrieved chunks when no `GEMINI_API_KEY` is configured — ignores placeholder keys automatically |
| **Evidence-Verified Extraction** | Relations are rejected unless their verbatim `evidence_span` exists in the original chunk |
| **SQLite Extraction Cache** | Persistent cache keyed by `sha256(content_hash + model_id + prompt_version)` to preserve free-tier LLM quota |
| **Noir Editorial UI** | 9-page Next.js 15 frontend with bone/amber smoke flow-field canvas, cursor glow, 3D rotating topology, and floating companion mascot |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend — Next.js 15 App Router (Port 3000)"]
        UI["Noir Research Workbench (9 Pages)\nOverview · Ask AI · Compare · Graph · Corpus\nEvaluation · Settings · Manifesto · Access"]
        VIS["Visual Layer\nSmoke Flow-Field · 3D Topology · Cytoscape.js\n3D Global Earth · How-It-Works Walkthrough"]
        UI --- VIS
    end

    subgraph Cloud["Supabase (Optional Cloud Services)"]
        AUTH["Supabase Auth\nSign In / Create Account"]
        LOC[("public.user_locations\nLive GPS Coordinates")]
    end

    subgraph Backend["Backend — FastAPI Modular Monolith (Port 8000)"]
        API["Versioned REST API (/api/v1)"]
        SEC["Security & Validation\nCORS · Pydantic v2 · Admin Token"]
        RET["Retrieval Engine\nVector · Rerank · Hybrid GraphRAG"]
        FUS["Reciprocal Rank Fusion (RRF)"]
        GEN["Grounded Answer Generator\nCitation Check + Extractive Fallback"]
        UP["PDF / TXT / MD Ingestion\npypdf · Chunking · Heuristic/LLM Extract"]
        RES["Entity Resolution\nType-Aware + Alias + RapidFuzz"]
        EVAL["Scientific Evaluation\nEM · Token F1 · SF Recall · Bootstrap CI"]
    end

    subgraph Models["Local CPU Models (Lazy Singleton)"]
        EMB["all-MiniLM-L6-v2\n384-dim Embeddings"]
        RR["ms-marco-MiniLM-L-6-v2\nCross-Encoder Reranker"]
    end

    subgraph LLM["LLM Provider Layer"]
        GEM["Google Gemini\n(Primary)"]
        EXT["local-extractive:v1\n(Offline Fallback)"]
    end

    subgraph Storage["Primary Storage"]
        NEO[("Neo4j 2026 Community\nCYPHER 25 Vector + Full-Text + Graph")]
        SQL[("SQLite Cache\nExtractions · Failures · Jobs")]
    end

    UI <-->|"HTTP / JSON"| API
    UI -.->|"Auth"| AUTH
    API -.->|"Save / Read GPS"| LOC
    API --> SEC
    SEC --> RET
    SEC --> UP
    SEC --> EVAL
    RET --> EMB
    RET --> NEO
    RET --> FUS
    FUS --> RR
    RR --> GEN
    GEN --> GEM
    GEN -.-> EXT
    UP --> EMB
    UP --> RES
    UP --> SQL
    RES --> NEO
    EVAL --> RET
```

---

## Indexing & PDF Upload Pipeline

```mermaid
flowchart LR
    A["Reference Corpus\n(HotpotQA / Multi-Field Seed)"] --> C["Clean & Deduplicate\n(SHA-256 Hash)"]
    B["User Upload\n(.pdf / .txt / .md, ≤15 MB)"] --> C
    C --> D["Sentence-Aware Chunking\n(Preserve sentence_ids)"]
    D --> E["Batch Embeddings\n(all-MiniLM-L6-v2, 384d)"]
    D --> F["Entity & Relation Extraction\n(LLM or Local Heuristic)"]
    F --> G["Evidence Span Verification\n(Reject Fabricated Edges)"]
    G --> H["Entity Resolution\n(Type + Alias + RapidFuzz)"]
    E --> I[("Neo4j 2026 Upsert\nIdempotent MERGE")]
    H --> I
    I --> J["Shared Unified Index\nUser PDF + Reference Docs"]
```

---

## Multi-Hop Query Pipeline

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js (/ask or /graph)
    participant API as FastAPI /api/v1/ask
    participant Emb as all-MiniLM-L6-v2
    participant Neo as Neo4j 2026
    participant RR as Cross-Encoder
    participant Gen as Gemini / Extractive

    User->>UI: Type open-ended question (or click PDF + ask)
    UI->>API: POST /api/v1/ask
    API->>Emb: Encode question (384-dim)
    Emb-->>API: Query vector
    API->>Neo: CYPHER 25 VECTOR INDEX SEARCH (top-K chunks)
    Neo-->>API: Vector candidates (user PDF + reference)
    API->>Neo: Lucene-sanitized full-text entity lookup
    Neo-->>API: Seed entities
    alt Entities linked
        API->>Neo: Bounded 1-2 hop traversal (capped fan-out)
        Neo-->>API: Subgraph entities, relations & evidence spans
        API->>API: Reciprocal Rank Fusion (RRF)
    else No entity match
        API->>API: Graceful fallback to vector candidates
    end
    API->>RR: Rerank (question, chunk) pairs
    RR-->>API: Sorted top-k evidence chunks
    API->>Gen: Generate grounded answer + citations
    Gen-->>API: JSON {answer, citations, evidence_status}
    API-->>UI: Answer + citations + subgraph + latency
    UI-->>User: Render Answer, Cytoscape Graph & 3D Global Earth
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
        string source "local_demo_seed | hotpotqa_distractor | user_upload"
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
        string type "BORN_IN|LOCATED_IN|DIRECTED_BY|CREATED_BY|..."
        string_array evidence_chunk_ids
        string_array evidence_spans
    }
```

---

## Sample Test Questions (12 Multi-Field Cases)

Paste any question below into **`http://localhost:3000/ask`** (with **GRAPHRAG** selected) or **`http://localhost:3000/graph`** (**Build Graph**) to verify grounded answers, dynamic graph construction, and **3D Global Earth** pins across all seeded fields:

| # | Field | Question to Paste | Expected Answer Facts | Global Earth Pin(s) |
| --- | --- | --- | --- | --- |
| 1 | **Cinema + Geo (Multi-Hop)** | `In which country was the director of Inception born?` | Christopher Nolan directed Inception, was born in London, capital of England & the United Kingdom. | `London`, `United Kingdom`, `England` |
| 2 | **Cinema** | `What production company produced both Inception and Interstellar?` | Syncopy (founded by Christopher Nolan and Emma Thomas). | `London` |
| 3 | **AI & LLMs** | `Who introduced the Transformer architecture and in what paper?` | Researchers at Google Brain in 2017, in "Attention Is All You Need". | — |
| 4 | **GraphRAG** | `Where does NexusGraph AI store embeddings and verified entities?` | Inside Neo4j, using 384-dimensional embeddings, RRF, and a Cross-Encoder. | — |
| 5 | **Space & Tech (Multi-Hop)** | `Where was the founder of SpaceX born and educated?` | Elon Musk was born in Pretoria, South Africa and studied at University of Pennsylvania. | `South Africa`, `Pretoria`, `University of Pennsylvania`, `California` |
| 6 | **Medicine & Biology** | `Who pioneered CRISPR-Cas9 gene editing and where did she work?` | Jennifer Doudna at UC Berkeley and Emmanuelle Charpentier (2020 Nobel Prize in Chemistry). | `UC Berkeley` |
| 7 | **Architecture & History** | `Where is the Taj Mahal located and who commissioned it?` | In Agra, India (Yamuna River), commissioned in 1632 by Shah Jahan. | `Taj Mahal`, `Agra`, `India` |
| 8 | **Cybersecurity & CS** | `Who published the RSA algorithm and what secures modern HTTPS?` | Ron Rivest, Adi Shamir, and Leonard Adleman at MIT (1977); public-key cryptography inside TLS. | `MIT` |
| 9 | **Literature** | `Where was the Globe Theatre located and which tragedies did William Shakespeare write?` | London; Hamlet, Macbeth, and Romeo and Juliet. | `Globe Theatre`, `London`, `Stratford-upon-Avon` |
| 10 | **Science** | `Where was Albert Einstein born and where did he work?` | Born in Ulm, Germany (1879); worked at Princeton University in New Jersey. | `Germany`, `Ulm`, `Princeton University`, `New Jersey` |
| 11 | **Economics** | `How do supply and demand determine prices in competitive markets?` | Prices rise when demand exceeds supply and fall when supply exceeds demand until equilibrium. | — |
| 12 | **Climate & Energy** | `How does solar energy convert sunlight into electricity?` | Using photovoltaic panels or concentrated solar thermal systems to reduce emissions. | — |

---

## Project Roadmap

```mermaid
flowchart LR
    P0["Phase 0\nArchitecture\n& Docker"] --> P1["Phase 1\nCorpus & PDF\nIngestion"]
    P1 --> P2["Phase 2\nEmbeddings &\nCYPHER 25 Search"]
    P2 --> P3["Phase 3\nKG Extraction &\nSQLite Cache"]
    P3 --> P4["Phase 4\nEntity\nResolution"]
    P4 --> P5["Phase 5\nHybrid GraphRAG\n& RRF Fusion"]
    P5 --> P6["Phase 6\nReranker &\nExtractive Fallback"]
    P6 --> P7["Phase 7\nNoir UI & 3D\nGlobal Earth"]
    P7 --> P8["Phase 8\nSupabase Auth &\nLive Locations"]
    P8 --> P9["Phase 9\nFull HotpotQA\nBenchmarks"]
    P9 --> P10["Phase 10\nCloud Deploy\n(AuraDB + Vercel)"]
```

| Milestone | Status |
|---|---|
| Neo4j 2026 (`CYPHER 25`) + Vector/Full-Text indexes + Multi-field seed corpus | Complete & Verified |
| PDF / TXT / MD upload, detailed scan report & unified cross-corpus indexing | Complete & Verified |
| Hybrid GraphRAG, RRF, Cross-Encoder, citation check & `local-extractive:v1` fallback | Complete & Verified |
| 9-page Noir UI, smoke canvas, 3D topology, Cytoscape subgraph, walkthrough player | Complete |
| 3D Global Earth location pins + live GPS + Supabase persistence | Complete (SQL schema provided) |
| Full HotpotQA 20/100 question evaluation run & cloud deployment | Pending |

---

## Noir UI Design System

| Token | Hex | Usage |
|---|---|---|
| `--nr-black` | `#070605` | Page canvas background |
| `--nr-ink` | `#0E0C0A` | Raised panels & cards |
| `--nr-bone` | `#E9E2D3` | Primary typography & smoke flow-field (84%) |
| `--nr-mute` | `#A8A196` | Secondary copy & metadata |
| `--nr-amber` | `#E0A04A` | Single primary accent, CTAs, active pins & smoke (16%) |
| `--nr-line` | `rgba(233,226,211,0.14)` | Structural 1px hairline dividers |
| `--nr-sage` | `#9DB5A6` | Continents, locations & verified status |
| `--nr-rose` | `#B04A5C` | Live user GPS pin & error states |

---

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React, Cytoscape.js, HTML5 Canvas (Smoke Flow-Field, 3D Topology, 3D Global Earth)
- **Backend**: Python 3.12, FastAPI, Pydantic v2, Pydantic Settings, Uvicorn, Official Neo4j Driver, `pypdf`, `python-multipart`, HTTPX, RapidFuzz, Tenacity, Pytest
- **AI Models (CPU-friendly)**: `sentence-transformers/all-MiniLM-L6-v2` (384-dim), `cross-encoder/ms-marco-MiniLM-L-6-v2`, Google Gemini (optional primary) + `local-extractive:v1` fallback
- **Databases**: Neo4j 2026 Community Edition (Docker), SQLite (extraction cache & job checkpoints), Supabase (Auth + `user_locations`)

---

## Project Structure

```text
Graph-RAG/
├── backend/
│   ├── app/
│   │   ├── main.py                        # FastAPI app & /api/v1 endpoints
│   │   ├── config.py                      # Pydantic Settings (loads .env & ../.env)
│   │   ├── database/
│   │   │   ├── neo4j_client.py            # CYPHER 25 vector SEARCH, Lucene-safe entity lookup
│   │   │   └── cache.py                   # SQLite extraction cache & jobs
│   │   ├── providers/llm.py               # Gemini / Groq / Ollama / local-extractive:v1
│   │   ├── ingestion/
│   │   │   ├── hotpotqa.py                # HotpotQA downloader & sentence chunking
│   │   │   └── upload.py                  # PDF/TXT/MD scanner & heuristic extractor
│   │   ├── extraction/extractor.py        # Structured KG extraction + evidence validation
│   │   ├── entity_resolution/resolver.py  # Conservative type-aware entity resolution
│   │   ├── retrieval/
│   │   │   ├── fusion.py                  # Reciprocal Rank Fusion (RRF)
│   │   │   └── pipeline.py                # Vector, Vector+Rerank & GraphRAG pipelines
│   │   ├── generation/answer_generator.py # Grounded answers, citations & fallback
│   │   ├── evaluation/metrics.py          # EM, Token F1, SF Recall, Bootstrap CI
│   │   ├── services/models.py             # Lazy CPU singleton models
│   │   ├── schemas/models.py              # Pydantic v2 schemas
│   │   ├── security/auth.py               # Admin token guard
│   │   └── utils/text.py                  # Normalization & hashing
│   ├── scripts/
│   │   ├── seed_demo.py                   # 16-document multi-field graph seeder
│   │   └── ingest_hotpotqa.py             # HotpotQA smoke/dev/test CLI
│   ├── tests/test_core.py                 # 7 deterministic unit tests
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── app/
│   │   ├── page.tsx                       # 01 Overview + Demo Walkthrough
│   │   ├── ask/page.tsx                   # 02 Ask AI + PDF Upload + Subgraph + 3D Earth
│   │   ├── compare/page.tsx               # 03 Side-by-Side 3-System Comparison
│   │   ├── graph/page.tsx                 # 04 Query-to-Graph + 3D Global Earth
│   │   ├── knowledge-base/page.tsx        # 05 Corpus + PDF Upload + Document List
│   │   ├── evaluation/page.tsx            # 06 Scientific Evaluation Ledger
│   │   ├── settings/page.tsx              # 07 Safe Public Config
│   │   ├── about/page.tsx                 # 08 System Manifesto
│   │   └── login/page.tsx                 # 09 Supabase Auth (Sign In / Create Account)
│   ├── components/
│   │   ├── graph/
│   │   │   ├── Hero3DGraph.tsx            # 3D rotating topology sphere
│   │   │   ├── DynamicSubgraph.tsx        # Cytoscape.js query subgraph
│   │   │   └── GlobalEarthMap.tsx         # 3D Global Earth + live GPS pins
│   │   ├── upload/DocumentUploadPanel.tsx # Drag-and-drop PDF/TXT/MD scanner
│   │   └── layout/                        # Sidebar, FloatingWebBg, CursorGlow, Mascot, Demo
│   ├── public/
│   │   ├── hero-graph.jpg                 # 3D knowledge graph artwork
│   │   └── ai-mascot.jpg                  # Floating AI companion mascot
│   └── Dockerfile
├── docs/
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── TECHNICAL_DECISIONS.md
│   ├── INTERVIEW_GUIDE.md
│   └── SUPABASE_SCHEMA.sql                # One-time SQL for public.user_locations
├── docker-compose.yml
├── .env.example
├── .gitignore
├── run.md
└── README.md
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/health` | Neo4j connectivity, LLM provider, model status |
| `GET` | `/api/v1/stats` | Document, chunk, entity, relation counts & taxonomy |
| `GET` | `/api/v1/config/public` | Safe read-only runtime configuration |
| `POST` | `/api/v1/ask` | Query using `vector`, `vector_rerank`, or `graphrag` |
| `POST` | `/api/v1/compare` | Side-by-side comparison across all 3 retrieval systems |
| `GET` | `/api/v1/graph` | Bounded Neo4j subgraph (`limit`, `entity_type`) |
| `GET` | `/api/v1/graph/entities` | Lucene-sanitized full-text entity search |
| `GET` | `/api/v1/documents` | List indexed documents (`user_upload` + reference) |
| `POST` | `/api/v1/documents/upload` | Upload & scan `.pdf`, `.txt`, `.md` into Neo4j |
| `GET` | `/api/v1/locations` | Fetch saved user locations from Supabase |
| `POST` | `/api/v1/locations` | Save live user GPS location into Supabase |
| `GET` | `/api/v1/evaluation/results` | Load `results/latest/metrics.json` |

---

## Quick Start (Windows PowerShell)

```powershell
# 1. Clone & configure env
git clone https://github.com/08DevashishSrivastava/Graph-RAG.git
cd Graph-RAG
Copy-Item .env.example .env

# 2. Start Neo4j
docker compose up -d neo4j

# 3. Install backend & seed 16-document multi-field corpus
cd backend
pip install -r requirements.txt
$env:NEO4J_URI="bolt://localhost:7687"
python scripts/seed_demo.py

# 4. Run backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# 5. In a new terminal, start frontend
cd frontend
npm install
npm run dev
```

Local URLs:
- **Frontend**: `http://localhost:3000`
- **Ask AI + PDF Upload + 3D Earth**: `http://localhost:3000/ask`
- **Graph Explorer + 3D Earth**: `http://localhost:3000/graph`
- **Backend Swagger Docs**: `http://localhost:8000/docs`
- **Neo4j Browser**: `http://localhost:7474`

---

## Supabase Setup (Auth & Live Locations)

1. Copy your Supabase URL and publishable key into `.env` and `frontend/.env.local` (both are gitignored).
2. Open **Supabase Dashboard → SQL Editor**, paste [`docs/SUPABASE_SCHEMA.sql`](docs/SUPABASE_SCHEMA.sql), and click **Run** once to create `public.user_locations`.
3. Under **Authentication → URL Configuration**, set your Site URL and Redirect URLs before deploying publicly.

---

## Environment Variables

> Real `.env` and `frontend/.env.local` files are strictly excluded via [`.gitignore`](.gitignore) and never committed to GitHub.

| Variable | Description | Default |
|---|---|---|
| `NEO4J_URI` | Neo4j Bolt URI | `bolt://neo4j:7687` |
| `NEO4J_USERNAME` | Neo4j username | `neo4j` |
| `NEO4J_PASSWORD` | Neo4j password | *(set in `.env`)* |
| `LLM_PROVIDER` | `gemini` \| `groq` \| `ollama` \| `mock` | `gemini` |
| `GEMINI_API_KEY` | Optional Google AI Studio API key | *(auto-falls back if placeholder)* |
| `GEMINI_MODEL` | Gemini model supporting JSON output | `gemini-2.5-flash` |
| `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` | Optional Supabase project URL | *(set in `.env`)* |
| `SUPABASE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional Supabase publishable key | *(set in `.env`)* |
| `NEXT_PUBLIC_API_URL` | FastAPI base URL | `http://localhost:8000/api/v1` |

---

## Verified Local Test Results

- **Unit Tests**: `python -m pytest backend/tests/test_core.py -v` → **`7 passed in 0.86s`**
- **Seeded Neo4j Graph** (`backend/scripts/seed_demo.py`):
  - `documents`: **16** · `chunks`: **16** · `entities`: **53** · `relations`: **41** (7 duplicates merged)
  - Taxonomy: `CONCEPT: 16`, `ORGANIZATION: 12`, `LOCATION: 9`, `WORK: 8`, `PERSON: 8`
- **Live `POST /api/v1/ask` (`graphrag`)** on `"In which country was the director of Inception born?"`:
  - `fallback_status`: `null` · `evidence_status`: `sufficient` · `citations`: `["chunk_85b2b4a93acc22bc"]`
  - `graph_paths`: `Inception —[DIRECTED_BY]→ Christopher Nolan`, `Inception —[RELATED_TO]→ Warner Bros. Pictures`
- **Live `GET /api/v1/documents`**: Returned all **16** indexed reference documents.

---

## Documentation Links

- [Architecture Specification](docs/ARCHITECTURE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Technical Decisions (Hinglish)](docs/TECHNICAL_DECISIONS.md)
- [Technical Interview Guide](docs/INTERVIEW_GUIDE.md)
- [Supabase Locations SQL Schema](docs/SUPABASE_SCHEMA.sql)
- [Beginner Run Guide (`run.md`)](run.md)

---

## Security & Limitations

- Parameterized Cypher everywhere; no user text interpolated into executable Cypher.
- Prompt-injection resistant system prompts treating retrieved passages as untrusted data.
- Placeholder API keys are ignored safely; `.env` and `frontend/.env.local` are excluded from Git.
- Image-only scanned PDFs without embedded text require OCR and are rejected cleanly.
- Public cloud deployment (Vercel + Python backend + Neo4j AuraDB Free) is pending credential setup.

---

<div align="center">
  <sub>Built as an explainable, research-oriented GraphRAG workbench · <strong>NexusGraph AI</strong></sub>
</div>
