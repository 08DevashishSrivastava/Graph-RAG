"""Explicit CLI script to download and ingest HotpotQA into Neo4j."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import get_settings
from app.database.cache import SQLiteCache
from app.database.neo4j_client import Neo4jClient
from app.entity_resolution.resolver import resolve_entities_and_relations
from app.extraction.extractor import extract_from_chunk
from app.ingestion.hotpotqa import download_and_prepare_hotpotqa
from app.providers.llm import get_llm_provider
from app.services.models import ModelService


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest HotpotQA into NexusGraph AI")
    parser.add_argument("--sample-size", type=int, default=5)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--split", default="smoke", choices=["smoke", "dev", "test"])
    parser.add_argument("--skip-extraction", action="store_true")
    args = parser.parse_args()

    settings = get_settings()
    print(f"Downloading & preparing HotpotQA ({args.split}, n={args.sample_size}, seed={args.seed})...")
    docs, chunks, eval_items = download_and_prepare_hotpotqa(
        settings.data_dir,
        sample_size=args.sample_size,
        seed=args.seed,
        split_name=args.split,
    )
    print(f"Prepared {len(docs)} documents, {len(chunks)} chunks, {len(eval_items)} eval questions.")

    models = ModelService(settings)
    embeddings = models.embed_texts([c.text for c in chunks], batch_size=16)
    for c, emb in zip(chunks, embeddings):
        c.embedding = emb

    neo4j = Neo4jClient(settings)
    neo4j.init_schema()
    for d in docs:
        neo4j.upsert_document(d)
    neo4j.upsert_chunks(chunks)
    print("Indexed documents & chunks with 384-dim embeddings into Neo4j.")

    if not args.skip_extraction:
        llm = get_llm_provider(settings)
        cache = SQLiteCache(settings.cache_db_path)
        extractions = [
            extract_from_chunk(c, llm, cache, prompt_version=settings.extraction_prompt_version)
            for c in chunks
        ]
        entities, relations, audit = resolve_entities_and_relations(extractions)
        ent_embs = {}
        if entities:
            vecs = models.embed_texts([e.name for e in entities], batch_size=16)
            ent_embs = {e.id: v for e, v in zip(entities, vecs)}
        neo4j.upsert_entities(entities, ent_embs)
        neo4j.upsert_relations(relations)
        print(f"Graph ingestion complete: {audit}")

    neo4j.close()


if __name__ == "__main__":
    main()
