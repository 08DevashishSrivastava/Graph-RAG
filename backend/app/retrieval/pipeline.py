from __future__ import annotations

import logging
import time
import uuid
from typing import Any

from app.config import Settings
from app.database.neo4j_client import Neo4jClient
from app.generation.answer_generator import generate_grounded_answer
from app.providers.llm import LLMProvider
from app.retrieval.fusion import reciprocal_rank_fusion
from app.schemas.models import (
    AskConfig,
    AskResponse,
    ChunkRecord,
    GraphPath,
    RetrievalMode,
)
from app.services.models import ModelService
from app.utils.text import normalize_text

logger = logging.getLogger(__name__)


class RetrievalPipeline:
    """Implements System A (Vector), System B (Vector+Rerank), and System C (GraphRAG)."""

    def __init__(
        self,
        settings: Settings,
        neo4j: Neo4jClient,
        models: ModelService,
        llm: LLMProvider,
    ) -> None:
        self.settings = settings
        self.neo4j = neo4j
        self.models = models
        self.llm = llm

    def run(
        self,
        question: str,
        mode: RetrievalMode,
        config: AskConfig | None = None,
        use_decomposition: bool = False,
    ) -> AskResponse:
        start = time.perf_counter()
        req_id = f"req_{uuid.uuid4().hex[:12]}"
        clean_q = normalize_text(question)
        cfg = config or AskConfig(
            vector_candidate_k=self.settings.vector_candidate_k,
            graph_candidate_k=self.settings.graph_candidate_k,
            final_context_k=self.settings.final_context_k,
            max_graph_hops=self.settings.max_graph_hops,
            max_neighbors_per_entity=self.settings.max_neighbors_per_entity,
            max_expanded_nodes=self.settings.max_expanded_nodes,
            entity_link_threshold=self.settings.entity_link_threshold,
            context_token_budget=self.settings.context_token_budget,
        )

        fallback_status: str | None = None
        relevant_entities: list[dict[str, Any]] = []
        relevant_relations: list[dict[str, Any]] = []
        graph_paths: list[GraphPath] = []
        final_chunks: list[ChunkRecord] = []

        # 1. Embed query
        try:
            q_emb = self.models.embed_query(clean_q)
        except Exception as exc:
            logger.warning("Embedding failed: %s", exc)
            return AskResponse(
                request_id=req_id,
                question=clean_q,
                answer=f"Embedding model unavailable: {type(exc).__name__}",
                retrieval_mode=mode,
                evidence_status="insufficient",
                fallback_status="embedding_unavailable",
                latency_ms=round((time.perf_counter() - start) * 1000, 2),
            )

        # 2. Vector retrieval
        vec_chunks, vec_err = self.neo4j.vector_search(
            q_emb,
            top_k=cfg.final_context_k if mode == "vector" else cfg.vector_candidate_k,
        )
        if vec_err:
            fallback_status = vec_err

        if mode == "vector":
            final_chunks = vec_chunks[: cfg.final_context_k]

        elif mode == "vector_rerank":
            if vec_chunks:
                try:
                    scores = self.models.rerank(clean_q, [c.text for c in vec_chunks])
                    for c, s in zip(vec_chunks, scores):
                        c.score = round(s, 4)
                    vec_chunks.sort(key=lambda c: c.score or 0.0, reverse=True)
                except Exception as exc:
                    fallback_status = f"rerank_failed: {type(exc).__name__}"
            final_chunks = vec_chunks[: cfg.final_context_k]

        else:  # graphrag
            linked = self.neo4j.search_entities_fulltext(clean_q, limit=8)
            entity_ids = [e["id"] for e in linked if e.get("id")]
            if not entity_ids:
                fallback_status = fallback_status or "entity_linking_empty_fallback_to_vector"
                candidates = vec_chunks
            else:
                expanded = self.neo4j.expand_neighbors(
                    entity_ids=entity_ids,
                    max_hops=cfg.max_graph_hops,
                    max_neighbors_per_entity=cfg.max_neighbors_per_entity,
                    max_expanded_nodes=cfg.max_expanded_nodes,
                )
                relevant_entities = expanded.get("entities") or []
                relevant_relations = expanded.get("relations") or []
                graph_chunk_ids = (expanded.get("chunk_ids") or [])[: cfg.graph_candidate_k]
                graph_chunks = self.neo4j.get_chunks_by_ids(graph_chunk_ids)
                candidates = reciprocal_rank_fusion([vec_chunks, graph_chunks])

                for rel in relevant_relations[:12]:
                    graph_paths.append(
                        GraphPath(
                            nodes=[rel.get("source_name", ""), rel.get("target_name", "")],
                            edges=[rel.get("id", "")],
                            relation_types=[rel.get("type", "RELATED_TO")],
                            chunk_ids=rel.get("evidence_chunk_ids") or [],
                        )
                    )

            if candidates:
                try:
                    scores = self.models.rerank(clean_q, [c.text for c in candidates])
                    for c, s in zip(candidates, scores):
                        c.score = round(s, 4)
                    candidates.sort(key=lambda c: c.score or 0.0, reverse=True)
                except Exception as exc:
                    fallback_status = f"rerank_failed: {type(exc).__name__}"
            final_chunks = candidates[: cfg.final_context_k]

        # 3. Grounded answer generation
        answer, citations, ev_status, usage = generate_grounded_answer(
            clean_q,
            final_chunks,
            self.llm,
            context_token_budget=cfg.context_token_budget,
        )

        return AskResponse(
            request_id=req_id,
            question=clean_q,
            answer=answer,
            citations=citations,
            supporting_chunks=final_chunks,
            relevant_entities=relevant_entities,
            relevant_relationships=relevant_relations,
            graph_paths=graph_paths,
            retrieval_mode=mode,
            evidence_status=ev_status,
            latency_ms=round((time.perf_counter() - start) * 1000, 2),
            token_usage=usage,
            fallback_status=fallback_status,
        )
