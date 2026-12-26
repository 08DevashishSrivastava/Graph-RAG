from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

EntityType = Literal[
    "PERSON",
    "ORGANIZATION",
    "LOCATION",
    "WORK",
    "EVENT",
    "DATE",
    "CONCEPT",
    "OTHER",
]

RelationType = Literal[
    "BORN_IN",
    "LOCATED_IN",
    "DIRECTED_BY",
    "CREATED_BY",
    "MEMBER_OF",
    "FOUNDED_BY",
    "WORKED_FOR",
    "EDUCATED_AT",
    "PART_OF",
    "OCCURRED_IN",
    "RELATED_TO",
]

RetrievalMode = Literal["vector", "vector_rerank", "graphrag"]
EvidenceStatus = Literal["sufficient", "partial", "insufficient", "conflicting"]


class DocumentRecord(BaseModel):
    id: str
    title: str
    source: str = "hotpotqa"
    content_hash: str
    raw_text: str = ""


class ChunkRecord(BaseModel):
    id: str
    document_id: str
    document_title: str = ""
    text: str
    sentence_ids: list[str] = Field(default_factory=list)
    content_hash: str
    embedding: list[float] | None = None
    score: float | None = None


class ExtractedEntity(BaseModel):
    local_id: str
    name: str
    type: EntityType = "OTHER"
    aliases: list[str] = Field(default_factory=list)
    source_chunk_id: str


class ExtractedRelation(BaseModel):
    source_local_id: str
    target_local_id: str
    relation_type: RelationType = "RELATED_TO"
    source_chunk_id: str
    evidence_span: str


class ExtractionResult(BaseModel):
    chunk_id: str
    entities: list[ExtractedEntity] = Field(default_factory=list)
    relations: list[ExtractedRelation] = Field(default_factory=list)
    model_id: str = ""
    prompt_version: str = "v1"
    input_tokens: int = 0
    output_tokens: int = 0


class ResolvedEntity(BaseModel):
    id: str
    name: str
    normalized_name: str
    type: EntityType
    aliases: list[str] = Field(default_factory=list)
    source_chunk_ids: list[str] = Field(default_factory=list)
    resolution_score: float = 1.0
    merge_rationale: str = ""


class ResolvedRelation(BaseModel):
    id: str
    source_entity_id: str
    target_entity_id: str
    relation_type: RelationType
    evidence_chunk_ids: list[str] = Field(default_factory=list)
    evidence_spans: list[str] = Field(default_factory=list)


class GraphPath(BaseModel):
    nodes: list[str]
    edges: list[str]
    relation_types: list[str] = Field(default_factory=list)
    chunk_ids: list[str] = Field(default_factory=list)


class TokenUsage(BaseModel):
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0


class AskConfig(BaseModel):
    vector_candidate_k: int = Field(default=15, ge=1, le=50)
    graph_candidate_k: int = Field(default=15, ge=1, le=50)
    final_context_k: int = Field(default=6, ge=1, le=20)
    max_graph_hops: int = Field(default=2, ge=1, le=3)
    max_neighbors_per_entity: int = Field(default=8, ge=1, le=25)
    max_expanded_nodes: int = Field(default=30, ge=5, le=100)
    entity_link_threshold: float = Field(default=0.72, ge=0.3, le=0.99)
    context_token_budget: int = Field(default=2400, ge=400, le=8000)


class AskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)
    retrieval_mode: RetrievalMode = "graphrag"
    use_decomposition: bool = False
    config: AskConfig | None = None


class AskResponse(BaseModel):
    request_id: str
    question: str
    answer: str
    citations: list[str] = Field(default_factory=list)
    supporting_chunks: list[ChunkRecord] = Field(default_factory=list)
    relevant_entities: list[dict[str, Any]] = Field(default_factory=list)
    relevant_relationships: list[dict[str, Any]] = Field(default_factory=list)
    graph_paths: list[GraphPath] = Field(default_factory=list)
    retrieval_mode: RetrievalMode
    evidence_status: EvidenceStatus = "insufficient"
    latency_ms: float = 0.0
    token_usage: TokenUsage = Field(default_factory=TokenUsage)
    fallback_status: str | None = None
    sub_questions: list[str] = Field(default_factory=list)


class CompareRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)
    reference_answer: str | None = None
    config: AskConfig | None = None


class CompareSystemResult(BaseModel):
    response: AskResponse
    exact_match: float | None = None
    token_f1: float | None = None


class CompareResponse(BaseModel):
    request_id: str
    question: str
    vector: CompareSystemResult
    vector_rerank: CompareSystemResult
    graphrag: CompareSystemResult


class JobRequest(BaseModel):
    sample_size: int = Field(default=5, ge=1, le=200)
    seed: int = 42
    split: Literal["smoke", "dev", "test"] = "smoke"
    skip_extraction: bool = False


class JobStatus(BaseModel):
    job_id: str
    job_type: str
    status: Literal["pending", "running", "completed", "failed"]
    progress: float = 0.0
    message: str = ""
    error: str | None = None
    created_at: str
    updated_at: str
    result_summary: dict[str, Any] = Field(default_factory=dict)
