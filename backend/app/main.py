from __future__ import annotations

import json
import logging
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database.cache import SQLiteCache
from app.database.neo4j_client import Neo4jClient
from app.evaluation.metrics import exact_match, token_f1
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
