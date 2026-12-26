from functools import lru_cache
from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    app_name: str = "NexusGraph AI"
    app_env: str = "development"
    public_demo_mode: bool = False
    admin_api_token: str = "change-me-to-a-strong-random-token"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    api_prefix: str = "/api/v1"

    # Neo4j
    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_username: str = "neo4j"
    neo4j_password: str = "nexusgraph_local_password"
    neo4j_database: str = "neo4j"
    neo4j_query_timeout_seconds: int = 15

    # LLM Provider
    llm_provider: Literal["gemini", "groq", "ollama", "mock"] = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    groq_api_key: str = ""
    groq_model: str = "llama-3.1-8b-instant"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2"

    # Local CPU Models
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    embedding_dimension: int = 384
    reranker_model: str = "cross-encoder/ms-marco-MiniLM-L-6-v2"
    model_cache_dir: str = "./data/model_cache"

    # Retrieval defaults
    vector_candidate_k: int = 15
    graph_candidate_k: int = 15
    final_context_k: int = 6
    max_graph_hops: int = 2
    max_neighbors_per_entity: int = 8
    max_expanded_nodes: int = 30
    entity_link_threshold: float = 0.72
    rerank_batch_size: int = 8
    context_token_budget: int = 2400

    # Extraction & caching
    extraction_prompt_version: str = "v1"
    extraction_max_concurrency: int = 2
    extraction_max_retries: int = 4
    cache_db_path: str = "./data/cache/nexusgraph_cache.db"
    results_dir: str = "./results"
    data_dir: str = "./data"

    # Security limits
    max_query_length: int = 1000

    # Supabase (optional storage/auth integration)
    supabase_url: str = ""
    supabase_key: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
