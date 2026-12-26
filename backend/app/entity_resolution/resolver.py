from __future__ import annotations

from typing import Any
from rapidfuzz import fuzz

from app.schemas.models import (
    ExtractionResult,
    ResolvedEntity,
    ResolvedRelation,
)
from app.utils.text import normalize_entity_name, stable_hash


def resolve_entities_and_relations(
    extractions: list[ExtractionResult],
    fuzzy_threshold: float = 90.0,
) -> tuple[list[ResolvedEntity], list[ResolvedRelation], dict[str, Any]]:
    """
    Conservative entity resolution:
    - Unicode/case/punctuation normalization
    - Exact normalized name or alias match WITH matching entity type
    - High-threshold RapidFuzz similarity ONLY when entity types match
    Never merges entities with different types (e.g. PERSON vs WORK).
    """
    canonical_entities: list[ResolvedEntity] = []
    local_to_canonical: dict[tuple[str, str], str] = {}
    merges: list[dict[str, Any]] = []

    for ext in extractions:
        for ent in ext.entities:
            norm = normalize_entity_name(ent.name)
            if not norm:
                continue
            matched: ResolvedEntity | None = None
            match_reason = ""
            match_score = 1.0

            for cand in canonical_entities:
                if cand.type != ent.type:
                    continue
                if cand.normalized_name == norm:
                    matched = cand
                    match_reason = "exact_normalized_name"
                    match_score = 1.0
                    break
                cand_aliases = {normalize_entity_name(a) for a in cand.aliases}
                if norm in cand_aliases:
                    matched = cand
                    match_reason = "exact_alias"
                    match_score = 0.98
                    break
                score = fuzz.ratio(norm, cand.normalized_name)
                if score >= fuzzy_threshold and len(norm) > 4:
                    matched = cand
                    match_reason = f"fuzzy_ratio_{score:.1f}"
                    match_score = round(score / 100.0, 3)
                    break

            if matched:
                if ent.name not in matched.aliases and ent.name != matched.name:
                    matched.aliases.append(ent.name)
                for a in ent.aliases:
                    if a not in matched.aliases and a != matched.name:
                        matched.aliases.append(a)
                if ext.chunk_id not in matched.source_chunk_ids:
                    matched.source_chunk_ids.append(ext.chunk_id)
                local_to_canonical[(ext.chunk_id, ent.local_id)] = matched.id
                merges.append(
                    {
                        "merged_name": ent.name,
                        "into_id": matched.id,
                        "into_name": matched.name,
                        "reason": match_reason,
                        "score": match_score,
                    }
                )
            else:
                eid = f"ent_{stable_hash(f'{ent.type}:{norm}')[:16]}"
                new_ent = ResolvedEntity(
                    id=eid,
                    name=ent.name,
                    normalized_name=norm,
                    type=ent.type,
                    aliases=[a for a in ent.aliases if a != ent.name],
                    source_chunk_ids=[ext.chunk_id],
                    resolution_score=1.0,
                    merge_rationale="new_canonical_entity",
                )
                canonical_entities.append(new_ent)
                local_to_canonical[(ext.chunk_id, ent.local_id)] = eid

    # Resolve relations & aggregate evidence without overwriting
    rels_by_key: dict[str, ResolvedRelation] = {}
    for ext in extractions:
        for rel in ext.relations:
            src_id = local_to_canonical.get((ext.chunk_id, rel.source_local_id))
            tgt_id = local_to_canonical.get((ext.chunk_id, rel.target_local_id))
            if not src_id or not tgt_id or src_id == tgt_id:
                continue
            rid = f"rel_{stable_hash(f'{src_id}:{rel.relation_type}:{tgt_id}')[:16]}"
            if rid in rels_by_key:
                existing = rels_by_key[rid]
                if rel.source_chunk_id not in existing.evidence_chunk_ids:
                    existing.evidence_chunk_ids.append(rel.source_chunk_id)
                if rel.evidence_span not in existing.evidence_spans:
                    existing.evidence_spans.append(rel.evidence_span)
            else:
                rels_by_key[rid] = ResolvedRelation(
                    id=rid,
                    source_entity_id=src_id,
                    target_entity_id=tgt_id,
                    relation_type=rel.relation_type,
                    evidence_chunk_ids=[rel.source_chunk_id],
                    evidence_spans=[rel.evidence_span],
                )

    audit = {
        "total_canonical_entities": len(canonical_entities),
        "total_relations": len(rels_by_key),
        "total_merges": len(merges),
        "sample_merges": merges[:25],
    }
    return canonical_entities, list(rels_by_key.values()), audit
