"""Seed a rich multi-domain, multi-hop sample corpus into Neo4j for local testing."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import get_settings
from app.database.neo4j_client import Neo4jClient
from app.entity_resolution.resolver import resolve_entities_and_relations
from app.extraction.extractor import validate_extraction_payload
from app.ingestion.hotpotqa import chunk_sentences
from app.schemas.models import DocumentRecord
from app.services.models import ModelService
from app.utils.text import stable_hash


SAMPLE_DOCS = [
    # --- Cinema & Geography Chain ---
    {
        "title": "Inception",
        "sentences": [
            "Inception is a 2010 science fiction action film written and directed by Christopher Nolan.",
            "The film stars Leonardo DiCaprio as Dom Cobb, a professional thief who steals information by infiltrating the subconscious.",
            "Inception was produced by Syncopy and distributed by Warner Bros. Pictures.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Inception", "type": "WORK", "aliases": []},
            {"local_id": "e2", "name": "Christopher Nolan", "type": "PERSON", "aliases": ["Nolan"]},
            {"local_id": "e3", "name": "Leonardo DiCaprio", "type": "PERSON", "aliases": []},
            {"local_id": "e4", "name": "Warner Bros. Pictures", "type": "ORGANIZATION", "aliases": ["Warner Bros."]},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "DIRECTED_BY", "evidence_span": "directed by Christopher Nolan"},
            {"source_local_id": "e1", "target_local_id": "e4", "relation_type": "RELATED_TO", "evidence_span": "distributed by Warner Bros. Pictures"},
        ],
    },
    {
        "title": "Christopher Nolan",
        "sentences": [
            "Christopher Nolan is a British-American filmmaker known for his Hollywood blockbusters with complex storytelling.",
            "He was born in London in 1970 and later studied English literature at University College London.",
            "Nolan founded the production company Syncopy with his wife Emma Thomas.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Christopher Nolan", "type": "PERSON", "aliases": ["Nolan"]},
            {"local_id": "e2", "name": "London", "type": "LOCATION", "aliases": []},
            {"local_id": "e3", "name": "University College London", "type": "ORGANIZATION", "aliases": ["UCL"]},
            {"local_id": "e4", "name": "Syncopy", "type": "ORGANIZATION", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "BORN_IN", "evidence_span": "born in London"},
            {"source_local_id": "e1", "target_local_id": "e3", "relation_type": "EDUCATED_AT", "evidence_span": "studied English literature at University College London"},
            {"source_local_id": "e4", "target_local_id": "e1", "relation_type": "FOUNDED_BY", "evidence_span": "Nolan founded the production company Syncopy"},
        ],
    },
    {
        "title": "London",
        "sentences": [
            "London is the capital and largest city of England and the United Kingdom.",
            "Located on the River Thames in south-east England, London is a major global center for arts, finance, and culture.",
        ],
        "entities": [
            {"local_id": "e1", "name": "London", "type": "LOCATION", "aliases": []},
            {"local_id": "e2", "name": "United Kingdom", "type": "LOCATION", "aliases": ["UK"]},
            {"local_id": "e3", "name": "England", "type": "LOCATION", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "LOCATED_IN", "evidence_span": "capital and largest city of England and the United Kingdom"},
            {"source_local_id": "e1", "target_local_id": "e3", "relation_type": "PART_OF", "evidence_span": "Located on the River Thames in south-east England"},
        ],
    },
    {
        "title": "Interstellar",
        "sentences": [
            "Interstellar is a 2014 epic science fiction film directed by Christopher Nolan.",
            "The film was co-written by Christopher Nolan and his brother Jonathan Nolan, and produced by Syncopy.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Interstellar", "type": "WORK", "aliases": []},
            {"local_id": "e2", "name": "Christopher Nolan", "type": "PERSON", "aliases": ["Nolan"]},
            {"local_id": "e3", "name": "Syncopy", "type": "ORGANIZATION", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "DIRECTED_BY", "evidence_span": "directed by Christopher Nolan"},
            {"source_local_id": "e1", "target_local_id": "e3", "relation_type": "RELATED_TO", "evidence_span": "produced by Syncopy"},
        ],
    },
    # --- AI & LLMs Chain ---
    {
        "title": "Large Language Models",
        "sentences": [
            "A Large Language Model (LLM) is a neural network built on the Transformer architecture to understand and generate human language.",
            "LLMs predict the next token in a sequence using self-attention mechanisms trained on massive text corpora.",
            "Retrieval-Augmented Generation (RAG) grounds LLMs with external documents and knowledge graphs to reduce hallucinations.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Large Language Model", "type": "CONCEPT", "aliases": ["LLM", "LLMs"]},
            {"local_id": "e2", "name": "Transformer", "type": "CONCEPT", "aliases": ["Transformer architecture"]},
            {"local_id": "e3", "name": "Retrieval-Augmented Generation", "type": "CONCEPT", "aliases": ["RAG"]},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "PART_OF", "evidence_span": "built on the Transformer architecture"},
            {"source_local_id": "e3", "target_local_id": "e1", "relation_type": "RELATED_TO", "evidence_span": "grounds LLMs with external documents"},
        ],
    },
    {
        "title": "Transformer Architecture",
        "sentences": [
            "The Transformer architecture was introduced in 2017 by researchers at Google Brain in the paper Attention Is All You Need.",
            "Unlike recurrent neural networks, Transformers process tokens in parallel using multi-head self-attention.",
            "Google DeepMind continues advancing Transformer-based models such as Gemini.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Transformer", "type": "CONCEPT", "aliases": ["Transformer architecture"]},
            {"local_id": "e2", "name": "Google Brain", "type": "ORGANIZATION", "aliases": []},
            {"local_id": "e3", "name": "Attention Is All You Need", "type": "WORK", "aliases": []},
            {"local_id": "e4", "name": "Gemini", "type": "WORK", "aliases": []},
            {"local_id": "e5", "name": "Google DeepMind", "type": "ORGANIZATION", "aliases": ["DeepMind"]},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "CREATED_BY", "evidence_span": "introduced in 2017 by researchers at Google Brain"},
            {"source_local_id": "e3", "target_local_id": "e1", "relation_type": "RELATED_TO", "evidence_span": "paper Attention Is All You Need"},
            {"source_local_id": "e4", "target_local_id": "e5", "relation_type": "CREATED_BY", "evidence_span": "Google DeepMind continues advancing Transformer-based models such as Gemini"},
        ],
    },
    {
        "title": "GraphRAG",
        "sentences": [
            "GraphRAG combines semantic vector retrieval with knowledge graph traversal to answer multi-hop questions.",
            "NexusGraph AI stores document chunks, 384-dimensional embeddings, and verified entities inside Neo4j.",
            "Reciprocal Rank Fusion merges vector and graph candidates before a Cross-Encoder reranks the final evidence.",
        ],
        "entities": [
            {"local_id": "e1", "name": "GraphRAG", "type": "CONCEPT", "aliases": ["Graph Retrieval-Augmented Generation"]},
            {"local_id": "e2", "name": "NexusGraph AI", "type": "WORK", "aliases": ["NexusGraph"]},
            {"local_id": "e3", "name": "Neo4j", "type": "ORGANIZATION", "aliases": []},
            {"local_id": "e4", "name": "Reciprocal Rank Fusion", "type": "CONCEPT", "aliases": ["RRF"]},
        ],
        "relations": [
            {"source_local_id": "e2", "target_local_id": "e1", "relation_type": "PART_OF", "evidence_span": "GraphRAG combines semantic vector retrieval with knowledge graph traversal"},
            {"source_local_id": "e2", "target_local_id": "e3", "relation_type": "RELATED_TO", "evidence_span": "verified entities inside Neo4j"},
            {"source_local_id": "e4", "target_local_id": "e1", "relation_type": "PART_OF", "evidence_span": "Reciprocal Rank Fusion merges vector and graph candidates"},
        ],
    },
    # --- Space & Tech Chain ---
    {
        "title": "SpaceX",
        "sentences": [
            "SpaceX is an American aerospace manufacturer founded by Elon Musk in 2002.",
            "The company is headquartered in Hawthorne, California and develops the Falcon 9 and Starship rockets.",
        ],
        "entities": [
            {"local_id": "e1", "name": "SpaceX", "type": "ORGANIZATION", "aliases": []},
            {"local_id": "e2", "name": "Elon Musk", "type": "PERSON", "aliases": []},
            {"local_id": "e3", "name": "California", "type": "LOCATION", "aliases": []},
            {"local_id": "e4", "name": "Starship", "type": "WORK", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "FOUNDED_BY", "evidence_span": "founded by Elon Musk"},
            {"source_local_id": "e1", "target_local_id": "e3", "relation_type": "LOCATED_IN", "evidence_span": "headquartered in Hawthorne, California"},
            {"source_local_id": "e4", "target_local_id": "e1", "relation_type": "CREATED_BY", "evidence_span": "develops the Falcon 9 and Starship rockets"},
        ],
    },
    {
        "title": "Elon Musk",
        "sentences": [
            "Elon Musk was born in Pretoria, South Africa before moving to North America.",
            "He studied physics and economics at the University of Pennsylvania.",
            "He is the CEO of SpaceX and Tesla.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Elon Musk", "type": "PERSON", "aliases": []},
            {"local_id": "e2", "name": "South Africa", "type": "LOCATION", "aliases": []},
            {"local_id": "e3", "name": "University of Pennsylvania", "type": "ORGANIZATION", "aliases": ["UPenn"]},
            {"local_id": "e4", "name": "Tesla", "type": "ORGANIZATION", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "BORN_IN", "evidence_span": "born in Pretoria, South Africa"},
            {"source_local_id": "e1", "target_local_id": "e3", "relation_type": "EDUCATED_AT", "evidence_span": "studied physics and economics at the University of Pennsylvania"},
            {"source_local_id": "e1", "target_local_id": "e4", "relation_type": "WORKED_FOR", "evidence_span": "CEO of SpaceX and Tesla"},
        ],
    },
    # --- Science & History Chain ---
    {
        "title": "Albert Einstein",
        "sentences": [
            "Albert Einstein was a theoretical physicist born in Ulm, Germany in 1879.",
            "He developed the theory of relativity and worked at Princeton University in New Jersey.",
            "Einstein received the Nobel Prize in Physics in 1921.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Albert Einstein", "type": "PERSON", "aliases": ["Einstein"]},
            {"local_id": "e2", "name": "Germany", "type": "LOCATION", "aliases": []},
            {"local_id": "e3", "name": "Princeton University", "type": "ORGANIZATION", "aliases": []},
            {"local_id": "e4", "name": "Theory of Relativity", "type": "CONCEPT", "aliases": ["relativity"]},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "BORN_IN", "evidence_span": "born in Ulm, Germany"},
            {"source_local_id": "e1", "target_local_id": "e3", "relation_type": "WORKED_FOR", "evidence_span": "worked at Princeton University"},
            {"source_local_id": "e4", "target_local_id": "e1", "relation_type": "CREATED_BY", "evidence_span": "developed the theory of relativity"},
        ],
    },
    # --- Medicine & Biology ---
    {
        "title": "CRISPR Gene Editing",
        "sentences": [
            "CRISPR-Cas9 is a genome editing technology adapted from bacterial immune defense mechanisms.",
            "It was pioneered by Jennifer Doudna at UC Berkeley and Emmanuelle Charpentier, earning the 2020 Nobel Prize in Chemistry.",
            "CRISPR enables targeted DNA modification for research and potential treatments of genetic diseases.",
        ],
        "entities": [
            {"local_id": "e1", "name": "CRISPR-Cas9", "type": "CONCEPT", "aliases": ["CRISPR"]},
            {"local_id": "e2", "name": "Jennifer Doudna", "type": "PERSON", "aliases": []},
            {"local_id": "e3", "name": "UC Berkeley", "type": "ORGANIZATION", "aliases": []},
            {"local_id": "e4", "name": "Emmanuelle Charpentier", "type": "PERSON", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "CREATED_BY", "evidence_span": "pioneered by Jennifer Doudna"},
            {"source_local_id": "e2", "target_local_id": "e3", "relation_type": "WORKED_FOR", "evidence_span": "Jennifer Doudna at UC Berkeley"},
            {"source_local_id": "e1", "target_local_id": "e4", "relation_type": "CREATED_BY", "evidence_span": "Emmanuelle Charpentier"},
        ],
    },
    # --- Architecture & History ---
    {
        "title": "Taj Mahal",
        "sentences": [
            "The Taj Mahal is an ivory-white marble mausoleum located on the southern bank of the Yamuna River in Agra, India.",
            "It was commissioned in 1632 by the Mughal emperor Shah Jahan in memory of Mumtaz Mahal.",
            "The Taj Mahal was designated a UNESCO World Heritage Site in 1983.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Taj Mahal", "type": "WORK", "aliases": []},
            {"local_id": "e2", "name": "Agra", "type": "LOCATION", "aliases": []},
            {"local_id": "e3", "name": "India", "type": "LOCATION", "aliases": []},
            {"local_id": "e4", "name": "Shah Jahan", "type": "PERSON", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "LOCATED_IN", "evidence_span": "located on the southern bank of the Yamuna River in Agra"},
            {"source_local_id": "e2", "target_local_id": "e3", "relation_type": "LOCATED_IN", "evidence_span": "Agra, India"},
            {"source_local_id": "e1", "target_local_id": "e4", "relation_type": "CREATED_BY", "evidence_span": "commissioned in 1632 by the Mughal emperor Shah Jahan"},
        ],
    },
    # --- Economics & Finance ---
    {
        "title": "Supply and Demand",
        "sentences": [
            "Supply and demand is a foundational model in microeconomics explaining how prices are determined in competitive markets.",
            "When demand exceeds supply, prices generally rise until equilibrium is reached; when supply exceeds demand, prices tend to fall.",
            "Central banks monitor inflation, interest rates, and employment to stabilize macroeconomic growth.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Supply and Demand", "type": "CONCEPT", "aliases": []},
            {"local_id": "e2", "name": "Microeconomics", "type": "CONCEPT", "aliases": []},
            {"local_id": "e3", "name": "Inflation", "type": "CONCEPT", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e2", "relation_type": "PART_OF", "evidence_span": "foundational model in microeconomics"},
            {"source_local_id": "e3", "target_local_id": "e1", "relation_type": "RELATED_TO", "evidence_span": "prices are determined in competitive markets"},
        ],
    },
    # --- Computer Science & Cybersecurity ---
    {
        "title": "Public-Key Cryptography",
        "sentences": [
            "Public-key cryptography uses a mathematically linked pair of keys: a public key for encryption and a private key for decryption.",
            "The RSA algorithm was published in 1977 by Ron Rivest, Adi Shamir, and Leonard Adleman at MIT.",
            "Modern HTTPS relies on public-key cryptography inside TLS to secure communication across the internet.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Public-Key Cryptography", "type": "CONCEPT", "aliases": ["Asymmetric Cryptography"]},
            {"local_id": "e2", "name": "RSA", "type": "CONCEPT", "aliases": ["RSA algorithm"]},
            {"local_id": "e3", "name": "MIT", "type": "ORGANIZATION", "aliases": ["Massachusetts Institute of Technology"]},
            {"local_id": "e4", "name": "HTTPS", "type": "CONCEPT", "aliases": ["TLS"]},
        ],
        "relations": [
            {"source_local_id": "e2", "target_local_id": "e1", "relation_type": "PART_OF", "evidence_span": "Public-key cryptography uses a mathematically linked pair of keys"},
            {"source_local_id": "e2", "target_local_id": "e3", "relation_type": "CREATED_BY", "evidence_span": "published in 1977 by Ron Rivest, Adi Shamir, and Leonard Adleman at MIT"},
            {"source_local_id": "e4", "target_local_id": "e1", "relation_type": "RELATED_TO", "evidence_span": "HTTPS relies on public-key cryptography"},
        ],
    },
    # --- Literature & Art ---
    {
        "title": "William Shakespeare",
        "sentences": [
            "William Shakespeare was an English playwright and poet born in Stratford-upon-Avon in 1564.",
            "He wrote famous tragedies including Hamlet, Macbeth, and Romeo and Juliet, many performed at the Globe Theatre in London.",
        ],
        "entities": [
            {"local_id": "e1", "name": "William Shakespeare", "type": "PERSON", "aliases": ["Shakespeare"]},
            {"local_id": "e2", "name": "Hamlet", "type": "WORK", "aliases": []},
            {"local_id": "e3", "name": "Globe Theatre", "type": "LOCATION", "aliases": []},
            {"local_id": "e4", "name": "London", "type": "LOCATION", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e2", "target_local_id": "e1", "relation_type": "CREATED_BY", "evidence_span": "wrote famous tragedies including Hamlet"},
            {"source_local_id": "e3", "target_local_id": "e4", "relation_type": "LOCATED_IN", "evidence_span": "Globe Theatre in London"},
        ],
    },
    # --- Climate & Renewable Energy ---
    {
        "title": "Solar Energy",
        "sentences": [
            "Solar energy converts sunlight into electricity using photovoltaic panels or concentrated solar thermal systems.",
            "Expanding renewable energy alongside grid-scale battery storage reduces greenhouse gas emissions and fossil fuel dependency.",
        ],
        "entities": [
            {"local_id": "e1", "name": "Solar Energy", "type": "CONCEPT", "aliases": []},
            {"local_id": "e2", "name": "Photovoltaic Panels", "type": "CONCEPT", "aliases": ["solar panels"]},
            {"local_id": "e3", "name": "Renewable Energy", "type": "CONCEPT", "aliases": []},
        ],
        "relations": [
            {"source_local_id": "e1", "target_local_id": "e3", "relation_type": "PART_OF", "evidence_span": "Expanding renewable energy"},
            {"source_local_id": "e2", "target_local_id": "e1", "relation_type": "RELATED_TO", "evidence_span": "Solar energy converts sunlight into electricity using photovoltaic panels"},
        ],
    },
]


def main() -> None:
    settings = get_settings()
    models = ModelService(settings)
    neo4j = Neo4jClient(settings)

    print("Initializing Neo4j schema (constraints, full-text index, 384-dim vector index)...")
    neo4j.init_schema()

    docs = []
    chunks = []
    extractions = []
    for item in SAMPLE_DOCS:
        title = item["title"]
        full_text = " ".join(item["sentences"])
        doc_id = f"doc_{stable_hash(title)[:16]}"
        doc = DocumentRecord(
            id=doc_id,
            title=title,
            source="local_demo_seed",
            content_hash=stable_hash(f"{title}:{full_text}"),
            raw_text=full_text,
        )
        docs.append(doc)
        doc_chunks = chunk_sentences(doc_id, title, item["sentences"])
        chunks.extend(doc_chunks)
        ext = validate_extraction_payload(
            doc_chunks[0],
            {"entities": item["entities"], "relations": item["relations"]},
            model_id="curated_demo_seed",
            prompt_version="v1",
        )
        extractions.append(ext)

    print(f"Embedding {len(chunks)} chunks with {settings.embedding_model}...")
    vecs = models.embed_texts([c.text for c in chunks], batch_size=8)
    for c, v in zip(chunks, vecs):
        c.embedding = v

    for d in docs:
        neo4j.upsert_document(d)
    neo4j.upsert_chunks(chunks)

    entities, relations, audit = resolve_entities_and_relations(extractions)
    ent_embs = {}
    if entities:
        evecs = models.embed_texts([e.name for e in entities], batch_size=8)
        ent_embs = {e.id: v for e, v in zip(entities, evecs)}
    neo4j.upsert_entities(entities, ent_embs)
    neo4j.upsert_relations(relations)

    print("Seed complete!")
    print("Audit:", audit)
    print("Neo4j stats:", neo4j.get_stats())
    neo4j.close()


if __name__ == "__main__":
    main()
