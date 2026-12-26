# NexusGraph AI — Technical Interview Guide

## 2-Minute Project Explanation

NexusGraph AI is an explainable multi-hop **GraphRAG** system designed to answer complex questions whose facts are spread across multiple documents. Instead of relying only on vector similarity (plain RAG), it transforms HotpotQA documents into a Neo4j knowledge graph with sentence-level provenance. At query time, it runs three comparable pipelines—Plain Vector RAG, Vector + Cross-Encoder Reranker, and Hybrid GraphRAG (vector search + entity linking + bounded 1–2 hop graph traversal + Reciprocal Rank Fusion + cross-encoder reranking)—and produces grounded LLM answers with validated chunk citations and actual graph paths.

## Key Interview Q&A

1. **Why did you use a modular monolith instead of microservices?**
   - On a 16 GB RAM CPU laptop, running separate services for embedding, reranking, and retrieval duplicates model memory and adds network latency. A FastAPI modular monolith loads `all-MiniLM-L6-v2` and `ms-marco-MiniLM-L-6-v2` once lazily in a single process.

2. **How do you prevent hallucinated relationships during KG extraction?**
   - Every extracted relation must reference valid entity `local_id`s and include an exact verbatim `evidence_span` verified as a substring of the original chunk text. Unsupported spans are rejected before resolution.

3. **How do you handle duplicate or ambiguous entity names?**
   - Resolution enforces Unicode/case/punctuation normalization, exact alias lookup, and entity-type compatibility (`PERSON` and `LOCATION` named "Washington" stay separate), plus a conservative RapidFuzz threshold (`>= 90`).

4. **How do you prevent high-degree hub nodes from slowing down graph traversal?**
   - Cypher traversal is strictly bounded by `max_hops` (1–2), `max_neighbors_per_entity`, `max_expanded_nodes`, and query timeouts.

5. **How do you defend against prompt injection in retrieved documents?**
   - The system prompt explicitly treats retrieved chunks as untrusted data, ignores embedded instructions, and post-validates every returned citation ID against the actually retrieved chunk IDs.

6. **How do you scientifically compare Vector RAG vs GraphRAG?**
   - All three systems share the exact same corpus, embedding model, answer model, and context budget. Evaluation tracks HotpotQA-normalized Exact Match, Token F1, sentence-level supporting-fact recall, P50/P95 latency, and paired bootstrap 95% confidence intervals.
