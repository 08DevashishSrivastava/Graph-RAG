from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database.cache import SQLiteCache
from app.entity_resolution.resolver import resolve_entities_and_relations
from app.evaluation.metrics import (
    exact_match,
    paired_bootstrap_ci,
    supporting_fact_recall,
    token_f1,
)
from app.extraction.extractor import extract_from_chunk, validate_extraction_payload
from app.generation.answer_generator import generate_grounded_answer
from app.ingestion.hotpotqa import process_hotpotqa_rows
from app.providers.llm import MockLLMProvider
from app.retrieval.fusion import reciprocal_rank_fusion
from app.schemas.models import ChunkRecord, ExtractedEntity, ExtractedRelation, ExtractionResult


def test_hotpotqa_deduplication_and_ground_truth_isolation() -> None:
    rows = [
        {
            "id": "q1",
            "question": "Who directed Inception?",
            "answer": "Christopher Nolan",
            "type": "bridge",
            "level": "easy",
            "context": {
                "title": ["Inception", "Inception"],
                "sentences": [
                    ["Inception is a 2010 film directed by Christopher Nolan."],
                    ["Inception is a 2010 film directed by Christopher Nolan."],
                ],
            },
            "supporting_facts": {"title": ["Inception"], "sent_id": [0]},
        }
    ]
    docs, chunks, eval_items = process_hotpotqa_rows(rows, sample_size=5, seed=42)
    assert len(docs) == 1
    assert len(chunks) == 1
    assert len(eval_items) == 1
    assert "answer" not in chunks[0].model_dump()
    assert eval_items[0]["supporting_fact_ids"] == ["Inception::0"]


def test_extraction_validation_rejects_fabricated_span() -> None:
    chunk = ChunkRecord(
        id="c1",
        document_id="d1",
        document_title="Inception",
        text="Inception was directed by Christopher Nolan in 2010.",
        content_hash="abc",
    )
    payload = {
        "entities": [
            {"local_id": "e1", "name": "Inception", "type": "WORK"},
            {"local_id": "e2", "name": "Christopher Nolan", "type": "PERSON"},
        ],
        "relations": [
            {
                "source_local_id": "e1",
                "target_local_id": "e2",
                "relation_type": "DIRECTED_BY",
                "evidence_span": "directed by Christopher Nolan",
            },
            {
                "source_local_id": "e1",
                "target_local_id": "e2",
                "relation_type": "BORN_IN",
                "evidence_span": "this span does not exist",
            },
        ],
    }
    result = validate_extraction_payload(chunk, payload, "mock:v1", "v1")
    assert len(result.entities) == 2
    assert len(result.relations) == 1
    assert result.relations[0].relation_type == "DIRECTED_BY"


def test_entity_resolution_respects_entity_type() -> None:
    ext = ExtractionResult(
        chunk_id="c1",
        entities=[
            ExtractedEntity(local_id="e1", name="Washington", type="PERSON", source_chunk_id="c1"),
            ExtractedEntity(local_id="e2", name="Washington", type="LOCATION", source_chunk_id="c1"),
            ExtractedEntity(local_id="e3", name="washington", type="LOCATION", source_chunk_id="c1"),
        ],
        relations=[
            ExtractedRelation(
                source_local_id="e1",
                target_local_id="e2",
                relation_type="LOCATED_IN",
                source_chunk_id="c1",
                evidence_span="Washington",
            )
        ],
    )
    entities, relations, audit = resolve_entities_and_relations([ext])
    assert len(entities) == 2  # PERSON and LOCATION stay separate
    assert len(relations) == 1
    assert audit["total_merges"] == 1


def test_rrf_fusion_orders_overlapping_chunks_first() -> None:
    a = ChunkRecord(id="a", document_id="d", text="A", content_hash="1")
    b = ChunkRecord(id="b", document_id="d", text="B", content_hash="2")
    c = ChunkRecord(id="c", document_id="d", text="C", content_hash="3")
    fused = reciprocal_rank_fusion([[a, b], [b, c]])
    assert fused[0].id == "b"


def test_grounded_answer_citation_validation() -> None:
    chunk = ChunkRecord(id="valid_1", document_id="d1", text="Nolan directed Inception.", content_hash="h1")
    answer, cites, status, _ = generate_grounded_answer("Who directed Inception?", [chunk], MockLLMProvider())
    assert isinstance(answer, str)
    assert all(c == "valid_1" for c in cites)
    assert status in {"sufficient", "partial", "insufficient", "conflicting"}


def test_evaluation_metrics() -> None:
    assert exact_match("The Christopher Nolan!", "christopher nolan") == 1.0
    assert round(token_f1("christopher nolan", "nolan"), 4) == 0.6667
    sf_rec, all_sup = supporting_fact_recall(["Doc::0", "Doc::2"], ["Doc::0", "Doc::1"])
    assert sf_rec == 0.5
    assert all_sup == 0.0
    ci = paired_bootstrap_ci([0.2, 0.3, 0.4], [0.5, 0.6, 0.7], n_resamples=200, seed=42)
    assert ci["mean_diff"] > 0


def test_sqlite_extraction_cache_roundtrip(tmp_path: Path) -> None:
    cache = SQLiteCache(str(tmp_path / "cache.db"))
    chunk = ChunkRecord(id="c1", document_id="d1", text="Test text.", content_hash="hash1")
    res1 = extract_from_chunk(chunk, MockLLMProvider(), cache, prompt_version="v1")
    res2 = extract_from_chunk(chunk, MockLLMProvider(), cache, prompt_version="v1")
    assert res1.chunk_id == res2.chunk_id == "c1"
