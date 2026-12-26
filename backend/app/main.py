from __future__ import annotations

import json
import logging
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import httpx
from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.config import get_settings
from app.database.cache import SQLiteCache
from app.database.neo4j_client import Neo4jClient
from app.entity_resolution.resolver import resolve_entities_and_relations
from app.evaluation.metrics import exact_match, token_f1
from app.extraction.extractor import extract_from_chunk
from app.ingestion.upload import heuristic_extract_from_chunk, prepare_uploaded_document
from app.providers.llm import get_llm_provider
from app.retrieval.pipeline import RetrievalPipeline
from app.schemas.models import (
    AskRequest,
    AskResponse,
    CompareRequest,
    CompareResponse,
    CompareSystemResult,
    JobRequest,
)
from app.security.auth import require_admin
from app.services.models import ModelService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
settings = get_settings()
neo4j_client = Neo4jClient(settings)
model_service = ModelService(settings)
llm_provider = get_llm_provider(settings)
cache_store = SQLiteCache(settings.cache_db_path)
pipeline = RetrievalPipeline(settings, neo4j_client, model_service, llm_provider)


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    neo4j_client.close()


app = FastAPI(
    title="NexusGraph AI API",
    version="1.0.0",
    description="Explainable Multi-Hop GraphRAG API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
def health() -> dict[str, Any]:
    neo_ok, neo_msg = neo4j_client.health_check()
    return {
        "status": "ok",
        "neo4j_connected": neo_ok,
        "neo4j_message": neo_msg,
        "llm_provider": llm_provider.model_id,
        "embedding_model": settings.embedding_model,
        "embedder_loaded": model_service.embedder_loaded,
        "reranker_loaded": model_service.reranker_loaded,
        "public_demo_mode": settings.public_demo_mode,
    }


@app.get("/api/v1/stats")
def stats() -> dict[str, Any]:
    return neo4j_client.get_stats()


@app.get("/api/v1/config/public")
def public_config() -> dict[str, Any]:
    return {
        "embedding_model": settings.embedding_model,
        "embedding_dimension": settings.embedding_dimension,
        "reranker_model": settings.reranker_model,
        "llm_provider": settings.llm_provider,
        "vector_candidate_k": settings.vector_candidate_k,
        "graph_candidate_k": settings.graph_candidate_k,
        "final_context_k": settings.final_context_k,
        "max_graph_hops": settings.max_graph_hops,
        "max_neighbors_per_entity": settings.max_neighbors_per_entity,
        "context_token_budget": settings.context_token_budget,
        "public_demo_mode": settings.public_demo_mode,
    }


@app.post("/api/v1/ask", response_model=AskResponse)
def ask(req: AskRequest) -> AskResponse:
    return pipeline.run(
        question=req.question,
        mode=req.retrieval_mode,
        config=req.config,
        use_decomposition=req.use_decomposition,
    )


@app.post("/api/v1/compare", response_model=CompareResponse)
def compare(req: CompareRequest) -> CompareResponse:
    ref = req.reference_answer
    vec = pipeline.run(req.question, "vector", req.config)
    vr = pipeline.run(req.question, "vector_rerank", req.config)
    gr = pipeline.run(req.question, "graphrag", req.config)

    def wrap(resp: AskResponse) -> CompareSystemResult:
        if ref:
            return CompareSystemResult(
                response=resp,
                exact_match=exact_match(resp.answer, ref),
                token_f1=round(token_f1(resp.answer, ref), 4),
            )
        return CompareSystemResult(response=resp)

    return CompareResponse(
        request_id=f"cmp_{uuid.uuid4().hex[:12]}",
        question=req.question,
        vector=wrap(vec),
        vector_rerank=wrap(vr),
        graphrag=wrap(gr),
    )


@app.get("/api/v1/graph")
def get_graph(
    limit: int = Query(default=80, ge=1, le=250),
    entity_type: str | None = Query(default=None),
) -> dict[str, Any]:
    try:
        return neo4j_client.get_subgraph(limit=limit, entity_type=entity_type)
    except Exception:
        return {"nodes": [], "edges": []}


@app.get("/api/v1/graph/entities")
def search_entities(q: str = Query(default="", max_length=200), limit: int = Query(default=20, ge=1, le=100)) -> dict[str, Any]:
    if not q.strip():
        return {"entities": []}
    return {"entities": neo4j_client.search_entities_fulltext(q.strip(), limit=limit)}


class UserLocationPayload(BaseModel):
    label: str = Field(default="User Live Location", max_length=120)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    accuracy_m: float | None = Field(default=None, ge=0.0)
    query_context: str | None = Field(default=None, max_length=500)


@app.post("/api/v1/locations")
def save_user_location(payload: UserLocationPayload) -> dict[str, Any]:
    """Save a user's live location into Supabase (table: public.user_locations)."""
    if not settings.supabase_url or not settings.supabase_key:
        raise HTTPException(status_code=503, detail="Supabase URL/key not configured in .env.")
    url = f"{settings.supabase_url.rstrip('/')}/rest/v1/user_locations"
    headers = {
        "apikey": settings.supabase_key,
        "Authorization": f"Bearer {settings.supabase_key}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(url, headers=headers, json=payload.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Could not reach Supabase: {type(exc).__name__}") from exc

    if resp.status_code == 404 or "user_locations" in resp.text and "Could not find the table" in resp.text:
        return {
            "saved": False,
            "reason": "table_missing",
            "message": "Run docs/SUPABASE_SCHEMA.sql in your Supabase SQL Editor to create public.user_locations.",
        }
    if resp.status_code >= 400:
        return {
            "saved": False,
            "reason": f"supabase_http_{resp.status_code}",
            "message": resp.text[:300],
        }
    rows = resp.json() if resp.text else []
    return {"saved": True, "record": rows[0] if isinstance(rows, list) and rows else payload.model_dump()}


@app.get("/api/v1/locations")
def list_user_locations(limit: int = Query(default=20, ge=1, le=100)) -> dict[str, Any]:
    """Fetch recent saved user locations from Supabase."""
    if not settings.supabase_url or not settings.supabase_key:
        return {"locations": [], "configured": False}
    url = f"{settings.supabase_url.rstrip('/')}/rest/v1/user_locations"
    headers = {
        "apikey": settings.supabase_key,
        "Authorization": f"Bearer {settings.supabase_key}",
    }
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(
                url,
                headers=headers,
                params={"select": "*", "order": "created_at.desc", "limit": str(limit)},
            )
        if resp.status_code >= 400:
            return {"locations": [], "configured": True, "error": f"supabase_http_{resp.status_code}"}
        return {"locations": resp.json(), "configured": True}
    except Exception as exc:
        return {"locations": [], "configured": True, "error": type(exc).__name__}


@app.get("/api/v1/documents")
def list_documents(limit: int = Query(default=100, ge=1, le=500)) -> dict[str, Any]:
    docs = neo4j_client.list_documents(limit=limit)
    return {"documents": docs, "count": len(docs)}


@app.post("/api/v1/documents/upload")
async def upload_document(file: UploadFile = File(...)) -> dict[str, Any]:
    """Scan, chunk, embed, extract entities/relations, and index a user PDF/TXT/MD into Neo4j."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")

    max_bytes = 15 * 1024 * 1024  # 15 MB
    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > max_bytes:
        raise HTTPException(status_code=413, detail="File exceeds 15 MB limit.")

    try:
        doc, chunks, page_count, summary = prepare_uploaded_document(file.filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse document: {type(exc).__name__}") from exc

    # Ensure schema & indexes exist
    neo4j_client.init_schema()

    # Embed chunks with shared CPU singleton
    try:
        embeddings = model_service.embed_texts([c.text for c in chunks], batch_size=16)
        for c, emb in zip(chunks, embeddings):
            c.embedding = emb
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Embedding model unavailable: {type(exc).__name__}") from exc

    neo4j_client.upsert_document(doc)
    neo4j_client.upsert_chunks(chunks)

    # Extract entities & relations (LLM if real provider configured, else fast local heuristic)
    extractions = []
    use_real_llm = not llm_provider.model_id.startswith("local-extractive")
    for c in chunks[:20]:  # bound extraction cost on very large PDFs
        if use_real_llm:
            ext = extract_from_chunk(c, llm_provider, cache_store, prompt_version=settings.extraction_prompt_version)
            if not ext.entities:
                ext = heuristic_extract_from_chunk(c)
        else:
            ext = heuristic_extract_from_chunk(c)
        extractions.append(ext)

    entities, relations, audit = resolve_entities_and_relations(extractions)
    ent_embs: dict[str, list[float]] = {}
    if entities:
        evecs = model_service.embed_texts([e.name for e in entities], batch_size=16)
        ent_embs = {e.id: v for e, v in zip(entities, evecs)}
    neo4j_client.upsert_entities(entities, ent_embs)
    neo4j_client.upsert_relations(relations)

    return {
        "status": "indexed",
        "document_id": doc.id,
        "title": doc.title,
        "source": doc.source,
        "page_count": page_count,
        "chunks_created": len(chunks),
        "entities_created": len(entities),
        "relations_created": len(relations),
        "extraction_mode": "llm" if use_real_llm else "local-heuristic",
        "summary": summary,
        "top_entities": [{"id": e.id, "name": e.name, "type": e.type} for e in entities[:16]],
        "sample_relations": [
            {
                "source_id": r.source_entity_id,
                "target_id": r.target_entity_id,
                "type": r.relation_type,
                "evidence_span": r.evidence_spans[0] if r.evidence_spans else "",
            }
            for r in relations[:8]
        ],
        "audit": audit,
    }


@app.post("/api/v1/ingestion/jobs", dependencies=[Depends(require_admin)])
def create_ingestion_job(req: JobRequest) -> dict[str, Any]:
    job_id = f"ing_{uuid.uuid4().hex[:10]}"
    return cache_store.create_job(job_id, "ingestion", f"Queued {req.split} ingestion ({req.sample_size} questions)")


@app.get("/api/v1/ingestion/jobs/{job_id}")
def get_ingestion_job(job_id: str) -> dict[str, Any]:
    job = cache_store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@app.post("/api/v1/evaluation/jobs", dependencies=[Depends(require_admin)])
def create_evaluation_job(req: JobRequest) -> dict[str, Any]:
    job_id = f"eval_{uuid.uuid4().hex[:10]}"
    return cache_store.create_job(job_id, "evaluation", f"Queued {req.split} evaluation ({req.sample_size} questions)")


@app.get("/api/v1/evaluation/jobs/{job_id}")
def get_evaluation_job(job_id: str) -> dict[str, Any]:
    job = cache_store.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@app.get("/api/v1/evaluation/results")
def list_evaluation_results() -> dict[str, Any]:
    metrics_path = Path(settings.results_dir) / "latest" / "metrics.json"
    if not metrics_path.exists():
        return {"has_results": False, "latest": None}
    try:
        return {"has_results": True, "latest": json.loads(metrics_path.read_text(encoding="utf-8"))}
    except Exception:
        return {"has_results": False, "latest": None}
