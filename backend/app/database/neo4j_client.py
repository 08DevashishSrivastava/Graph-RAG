from __future__ import annotations

import logging
from typing import Any
from neo4j import GraphDatabase, Driver
from app.config import Settings
from app.schemas.models import (
    ChunkRecord,
    DocumentRecord,
    ResolvedEntity,
    ResolvedRelation,
)

logger = logging.getLogger(__name__)


class Neo4jClient:
    """Thread-safe Neo4j wrapper with parameterized Cypher and vector search."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._driver: Driver | None = None

    def connect(self) -> Driver:
        if self._driver is None:
            self._driver = GraphDatabase.driver(
                self.settings.neo4j_uri,
                auth=(self.settings.neo4j_username, self.settings.neo4j_password),
                connection_timeout=self.settings.neo4j_query_timeout_seconds,
            )
        return self._driver

    def close(self) -> None:
        if self._driver is not None:
            self._driver.close()
            self._driver = None

    def health_check(self) -> tuple[bool, str]:
        try:
            driver = self.connect()
            driver.verify_connectivity()
            return True, "connected"
        except Exception as exc:
            return False, str(exc)

    def init_schema(self) -> None:
        """Create uniqueness constraints, full-text index, and 384-dim vector index."""
        statements = [
            "CREATE CONSTRAINT doc_id_unique IF NOT EXISTS FOR (d:Document) REQUIRE d.id IS UNIQUE",
            "CREATE CONSTRAINT chunk_id_unique IF NOT EXISTS FOR (c:Chunk) REQUIRE c.id IS UNIQUE",
            "CREATE CONSTRAINT entity_id_unique IF NOT EXISTS FOR (e:Entity) REQUIRE e.id IS UNIQUE",
            "CREATE INDEX entity_norm_name_idx IF NOT EXISTS FOR (e:Entity) ON (e.normalized_name)",
            "CREATE FULLTEXT INDEX entity_fulltext_idx IF NOT EXISTS FOR (e:Entity) ON EACH [e.name, e.normalized_name]",
            f"""
            CREATE VECTOR INDEX chunk_embedding_idx IF NOT EXISTS
            FOR (c:Chunk) ON (c.embedding)
            OPTIONS {{
              indexConfig: {{
                `vector.dimensions`: {self.settings.embedding_dimension},
                `vector.similarity_function`: 'cosine'
              }}
            }}
            """,
        ]
        driver = self.connect()
        with driver.session(database=self.settings.neo4j_database) as session:
            for stmt in statements:
                session.run(stmt).consume()

    def upsert_document(self, doc: DocumentRecord) -> None:
        query = """
        MERGE (d:Document {id: $id})
        SET d.title = $title,
            d.source = $source,
            d.content_hash = $content_hash
        """
        with self.connect().session(database=self.settings.neo4j_database) as session:
            session.run(
                query,
                id=doc.id,
                title=doc.title,
                source=doc.source,
                content_hash=doc.content_hash,
            ).consume()

    def upsert_chunks(self, chunks: list[ChunkRecord]) -> None:
        query = """
        UNWIND $rows AS row
        MATCH (d:Document {id: row.document_id})
        MERGE (c:Chunk {id: row.id})
        SET c.document_id = row.document_id,
            c.document_title = row.document_title,
            c.text = row.text,
            c.sentence_ids = row.sentence_ids,
            c.content_hash = row.content_hash,
            c.embedding = row.embedding
        MERGE (d)-[:HAS_CHUNK]->(c)
        """
        rows = [
            {
                "id": c.id,
                "document_id": c.document_id,
                "document_title": c.document_title,
                "text": c.text,
                "sentence_ids": c.sentence_ids,
                "content_hash": c.content_hash,
                "embedding": c.embedding,
            }
            for c in chunks
        ]
        if not rows:
            return
        with self.connect().session(database=self.settings.neo4j_database) as session:
            session.run(query, rows=rows).consume()

    def upsert_entities(
        self,
        entities: list[ResolvedEntity],
        embeddings: dict[str, list[float]] | None = None,
    ) -> None:
        query = """
        UNWIND $rows AS row
        MERGE (e:Entity {id: row.id})
        SET e.name = row.name,
            e.normalized_name = row.normalized_name,
            e.type = row.type,
            e.aliases = row.aliases,
            e.embedding = row.embedding
        WITH e, row
        UNWIND row.source_chunk_ids AS cid
        MATCH (c:Chunk {id: cid})
        MERGE (c)-[:MENTIONS]->(e)
        """
        rows = [
            {
                "id": e.id,
                "name": e.name,
                "normalized_name": e.normalized_name,
                "type": e.type,
                "aliases": e.aliases,
                "source_chunk_ids": e.source_chunk_ids,
                "embedding": (embeddings or {}).get(e.id),
            }
            for e in entities
        ]
        if not rows:
            return
        with self.connect().session(database=self.settings.neo4j_database) as session:
            session.run(query, rows=rows).consume()

    def upsert_relations(self, relations: list[ResolvedRelation]) -> None:
        """Idempotently merge relationships without overwriting existing evidence."""
        query = """
        UNWIND $rows AS row
        MATCH (s:Entity {id: row.source_entity_id})
        MATCH (t:Entity {id: row.target_entity_id})
        MERGE (s)-[r:REL {id: row.id}]->(t)
        ON CREATE SET
            r.type = row.relation_type,
            r.evidence_chunk_ids = row.evidence_chunk_ids,
            r.evidence_spans = row.evidence_spans
        ON MATCH SET
            r.evidence_chunk_ids = REDUCE(acc = r.evidence_chunk_ids, x IN row.evidence_chunk_ids |
                CASE WHEN x IN acc THEN acc ELSE acc + x END),
            r.evidence_spans = REDUCE(acc = r.evidence_spans, x IN row.evidence_spans |
                CASE WHEN x IN acc THEN acc ELSE acc + x END)
        """
        rows = [r.model_dump() for r in relations]
        if not rows:
            return
        with self.connect().session(database=self.settings.neo4j_database) as session:
            session.run(query, rows=rows).consume()

    def vector_search(self, query_embedding: list[float], top_k: int) -> tuple[list[ChunkRecord], str | None]:
        """Use modern Cypher SEARCH clause (Neo4j 2026.01+). Reports incompatibility if unsupported."""
        modern_query = """
        CYPHER 25
        MATCH (c:Chunk)
        SEARCH c IN (VECTOR INDEX chunk_embedding_idx FOR $embedding LIMIT $top_k)
        SCORE AS score
        RETURN c.id AS id, c.document_id AS document_id, c.document_title AS document_title,
               c.text AS text, c.sentence_ids AS sentence_ids, c.content_hash AS content_hash, score
        ORDER BY score DESC
        """
        with self.connect().session(database=self.settings.neo4j_database) as session:
            try:
                records = list(
                    session.run(
                        modern_query,
                        embedding=query_embedding,
                        top_k=top_k,
                        timeout=self.settings.neo4j_query_timeout_seconds,
                    )
                )
                return [
                    ChunkRecord(
                        id=r["id"],
                        document_id=r["document_id"],
                        document_title=r["document_title"] or "",
                        text=r["text"],
                        sentence_ids=r["sentence_ids"] or [],
                        content_hash=r["content_hash"],
                        score=float(r["score"]),
                    )
                    for r in records
                ], None
            except Exception as exc:
                logger.warning("Neo4j vector SEARCH query failed: %s", exc)
                return [], f"vector_search_error: {type(exc).__name__}"

    def search_entities_fulltext(self, query_text: str, limit: int = 10) -> list[dict[str, Any]]:
        import re

        tokens = [
            t for t in re.findall(r"[A-Za-z0-9]+", query_text or "")
            if len(t) >= 2 and t.lower() not in {
                "the", "and", "for", "that", "this", "with", "from", "are", "was",
                "were", "how", "what", "who", "where", "when", "why", "which",
                "does", "did", "can", "into", "about", "born", "work", "worked",
                "country", "city", "location", "located", "in", "of", "to", "is",
            }
        ]
        if not tokens:
            return []
        safe_query = " OR ".join(tokens[:10])
        cypher = """
        CALL db.index.fulltext.queryNodes('entity_fulltext_idx', $query_text) YIELD node, score
        RETURN node.id AS id, node.name AS name, node.normalized_name AS normalized_name,
               node.type AS type, node.aliases AS aliases, score
        ORDER BY score DESC
        LIMIT $limit
        """
        try:
            with self.connect().session(database=self.settings.neo4j_database) as session:
                records = session.run(cypher, query_text=safe_query, limit=limit)
                return [dict(r) for r in records]
        except Exception as exc:
            logger.warning("Fulltext entity search failed: %s", exc)
            return []

    def expand_neighbors(
        self,
        entity_ids: list[str],
        max_hops: int = 2,
        max_neighbors_per_entity: int = 8,
        max_expanded_nodes: int = 30,
    ) -> dict[str, Any]:
        """Bounded 1-2 hop graph expansion avoiding hub-node explosion."""
        if not entity_ids:
            return {"entities": [], "relations": [], "chunk_ids": []}
        hops = max(1, min(max_hops, 3))
        cypher = f"""
        MATCH (start:Entity)
        WHERE start.id IN $entity_ids
        CALL (start) {{
            MATCH p = (start)-[r:REL*1..{hops}]-(neighbor:Entity)
            WITH r, neighbor
            LIMIT $per_entity
            RETURN collect(DISTINCT neighbor) AS nbrs,
                   [rel IN collect(r) | rel] AS rel_lists
        }}
        WITH collect(start) + REDUCE(acc = [], n IN collect(nbrs) | acc + n) AS raw_nodes,
             REDUCE(acc = [], rl IN collect(rel_lists) | acc + rl) AS raw_rel_lists
        WITH raw_nodes[0..$max_nodes] AS nodes, raw_rel_lists
        UNWIND nodes AS n
        OPTIONAL MATCH (c:Chunk)-[:MENTIONS]->(n)
        WITH collect(DISTINCT {{id: n.id, name: n.name, type: n.type, aliases: n.aliases}}) AS entities,
             collect(DISTINCT c.id) AS chunk_ids
        RETURN entities, chunk_ids
        """
        rel_cypher = """
        MATCH (s:Entity)-[r:REL]->(t:Entity)
        WHERE s.id IN $entity_ids OR t.id IN $entity_ids
        RETURN r.id AS id, s.id AS source_id, s.name AS source_name,
               t.id AS target_id, t.name AS target_name,
               r.type AS type, r.evidence_chunk_ids AS evidence_chunk_ids,
               r.evidence_spans AS evidence_spans
        LIMIT $limit
        """
        with self.connect().session(database=self.settings.neo4j_database) as session:
            try:
                res = session.run(
                    cypher,
                    entity_ids=entity_ids,
                    per_entity=max_neighbors_per_entity,
                    max_nodes=max_expanded_nodes,
                    timeout=self.settings.neo4j_query_timeout_seconds,
                ).single()
                rels = [
                    dict(r)
                    for r in session.run(
                        rel_cypher,
                        entity_ids=entity_ids,
                        limit=max_expanded_nodes * 2,
                        timeout=self.settings.neo4j_query_timeout_seconds,
                    )
                ]
                return {
                    "entities": res["entities"] if res else [],
                    "chunk_ids": [c for c in (res["chunk_ids"] if res else []) if c],
                    "relations": rels,
                }
            except Exception as exc:
                logger.warning("Bounded graph expansion failed: %s", exc)
                return {"entities": [], "relations": [], "chunk_ids": []}

    def get_chunks_by_ids(self, chunk_ids: list[str]) -> list[ChunkRecord]:
        if not chunk_ids:
            return []
        cypher = """
        MATCH (c:Chunk) WHERE c.id IN $ids
        RETURN c.id AS id, c.document_id AS document_id, c.document_title AS document_title,
               c.text AS text, c.sentence_ids AS sentence_ids, c.content_hash AS content_hash
        """
        with self.connect().session(database=self.settings.neo4j_database) as session:
            records = session.run(cypher, ids=chunk_ids)
            return [
                ChunkRecord(
                    id=r["id"],
                    document_id=r["document_id"],
                    document_title=r["document_title"] or "",
                    text=r["text"],
                    sentence_ids=r["sentence_ids"] or [],
                    content_hash=r["content_hash"],
                )
                for r in records
            ]

    def get_stats(self) -> dict[str, Any]:
        cypher = """
        CALL () { MATCH (d:Document) RETURN count(d) AS documents }
        CALL () { MATCH (c:Chunk) RETURN count(c) AS chunks }
        CALL () { MATCH (e:Entity) RETURN count(e) AS entities }
        CALL () { MATCH ()-[r:REL]->() RETURN count(r) AS relations }
        RETURN documents, chunks, entities, relations
        """
        dist_cypher = """
        MATCH (e:Entity)
        RETURN e.type AS type, count(e) AS count
        ORDER BY count DESC
        """
        try:
            with self.connect().session(database=self.settings.neo4j_database) as session:
                row = session.run(cypher).single()
                dist = [dict(r) for r in session.run(dist_cypher)]
                return {
                    "documents": row["documents"] if row else 0,
                    "chunks": row["chunks"] if row else 0,
                    "entities": row["entities"] if row else 0,
                    "relations": row["relations"] if row else 0,
                    "entity_type_distribution": dist,
                }
        except Exception as exc:
            logger.warning("Stats query failed: %s", exc)
            return {
                "documents": 0,
                "chunks": 0,
                "entities": 0,
                "relations": 0,
                "entity_type_distribution": [],
            }

    def get_subgraph(self, limit: int = 80, entity_type: str | None = None) -> dict[str, Any]:
        where_clause = "WHERE s.type = $etype OR t.type = $etype" if entity_type else ""
        cypher = f"""
        MATCH (s:Entity)-[r:REL]->(t:Entity)
        {where_clause}
        RETURN s.id AS sid, s.name AS sname, s.type AS stype,
               t.id AS tid, t.name AS tname, t.type AS ttype,
               r.id AS rid, r.type AS rtype, r.evidence_spans AS spans,
               r.evidence_chunk_ids AS chunk_ids
        LIMIT $limit
        """
        nodes: dict[str, dict[str, Any]] = {}
        edges: list[dict[str, Any]] = []
        with self.connect().session(database=self.settings.neo4j_database) as session:
            params: dict[str, Any] = {"limit": limit}
            if entity_type:
                params["etype"] = entity_type
            for r in session.run(cypher, **params):
                nodes[r["sid"]] = {"id": r["sid"], "name": r["sname"], "type": r["stype"]}
                nodes[r["tid"]] = {"id": r["tid"], "name": r["tname"], "type": r["ttype"]}
                edges.append(
                    {
                        "id": r["rid"],
                        "source": r["sid"],
                        "target": r["tid"],
                        "type": r["rtype"],
                        "evidence_spans": r["spans"] or [],
                        "evidence_chunk_ids": r["chunk_ids"] or [],
                    }
                )
        return {"nodes": list(nodes.values()), "edges": edges}

    def list_documents(self, limit: int = 100) -> list[dict[str, Any]]:
        cypher = """
        MATCH (d:Document)
        OPTIONAL MATCH (d)-[:HAS_CHUNK]->(c:Chunk)
        RETURN d.id AS id, d.title AS title, d.source AS source,
               d.content_hash AS content_hash, count(c) AS chunk_count
        ORDER BY CASE WHEN d.source = 'user_upload' THEN 0 ELSE 1 END, d.title ASC
        LIMIT $limit
        """
        try:
            with self.connect().session(database=self.settings.neo4j_database) as session:
                return [dict(r) for r in session.run(cypher, limit=limit)]
        except Exception as exc:
            logger.warning("List documents query failed: %s", exc)
            return []
