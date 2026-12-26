from __future__ import annotations

import logging
from typing import Any

from app.config import Settings

logger = logging.getLogger(__name__)


class ModelService:
    """Lazy-loading singleton for CPU-optimized embedding and cross-encoder reranking models."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._embedder: Any = None
        self._reranker: Any = None

    @property
    def embedder_loaded(self) -> bool:
        return self._embedder is not None

    @property
    def reranker_loaded(self) -> bool:
        return self._reranker is not None

    def _get_embedder(self) -> Any:
        if self._embedder is None:
            from sentence_transformers import SentenceTransformer

            logger.info("Loading embedding model: %s", self.settings.embedding_model)
            self._embedder = SentenceTransformer(
                self.settings.embedding_model,
                cache_folder=self.settings.model_cache_dir,
            )
        return self._embedder

    def _get_reranker(self) -> Any:
        if self._reranker is None:
            from sentence_transformers import CrossEncoder

            logger.info("Loading reranker model: %s", self.settings.reranker_model)
            self._reranker = CrossEncoder(
                self.settings.reranker_model,
                cache_folder=self.settings.model_cache_dir,
            )
        return self._reranker

    def embed_texts(self, texts: list[str], batch_size: int = 16) -> list[list[float]]:
        if not texts:
            return []
        model = self._get_embedder()
        vecs = model.encode(texts, batch_size=batch_size, normalize_embeddings=True)
        return [v.tolist() for v in vecs]

    def embed_query(self, query: str) -> list[float]:
        return self.embed_texts([query])[0]

    def rerank(self, query: str, texts: list[str]) -> list[float]:
        if not texts:
            return []
        reranker = self._get_reranker()
        pairs = [(query, t) for t in texts]
        scores = reranker.predict(pairs, batch_size=self.settings.rerank_batch_size)
        return [float(s) for s in scores]
