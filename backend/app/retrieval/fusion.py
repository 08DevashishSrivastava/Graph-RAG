from __future__ import annotations

from app.schemas.models import ChunkRecord


def reciprocal_rank_fusion(
    ranked_lists: list[list[ChunkRecord]],
    k: int = 60,
) -> list[ChunkRecord]:
    """Combine multiple ranked chunk lists using Reciprocal Rank Fusion (RRF)."""
    scores: dict[str, float] = {}
    by_id: dict[str, ChunkRecord] = {}

    for rlist in ranked_lists:
        for rank, chunk in enumerate(rlist, start=1):
            by_id[chunk.id] = chunk
            scores[chunk.id] = scores.get(chunk.id, 0.0) + 1.0 / (k + rank)

    ordered = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    result: list[ChunkRecord] = []
    for cid, score in ordered:
        c = by_id[cid].model_copy()
        c.score = round(score, 6)
        result.append(c)
    return result
