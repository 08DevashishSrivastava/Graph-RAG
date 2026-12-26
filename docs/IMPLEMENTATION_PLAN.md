# NexusGraph AI — Implementation Plan & Checklist

## Phases

- [x] **Phase 0**: Workspace inspection, architecture, technical decisions, Docker Compose, `.env.example`, `.gitignore`.
- [x] **Phase 1**: HotpotQA dataset loader, cleaning, deduplication, sentence-aware chunking.
- [x] **Phase 2**: Local CPU embedding service (`all-MiniLM-L6-v2`) and Plain Vector RAG baseline.
- [x] **Phase 3**: Structured entity & relation extraction with Pydantic validation, evidence-span verification, SQLite cache, retries.
- [x] **Phase 4**: Entity resolution pipeline and audit reporting.
- [x] **Phase 5**: Neo4j schema, constraints, full-text index, modern vector index (`SEARCH`), idempotent ingestion.
- [x] **Phase 6**: Entity linking, bounded multi-hop graph traversal, RRF hybrid retrieval.
- [x] **Phase 7**: Cross-encoder reranker (`ms-marco-MiniLM-L-6-v2`), grounded answer generator, strict citation validation.
- [x] **Phase 8**: Optional bounded multi-step question decomposition.
- [x] **Phase 9**: Scientific evaluation pipeline (EM, Token F1, supporting-fact recall, bootstrap CI, error analysis, CSV/JSON/Markdown export).
- [x] **Phase 10**: FastAPI versioned REST API + Next.js App Router frontend (all 8 pages).
- [x] **Phase 11**: Unit tests (pytest), mocked LLM deterministic tests, security hardening.
- [x] **Phase 12**: `README.md`, `run.md` (Windows PowerShell), `docs/INTERVIEW_GUIDE.md`.

## Notes

- Public deployment (Vercel / Render / Neo4j AuraDB Free) is documented and marked **Pending Verification** until credentials and live endpoints are configured.
- All expensive LLM extraction is gated behind explicit CLI/API commands, never auto-run on container startup.
