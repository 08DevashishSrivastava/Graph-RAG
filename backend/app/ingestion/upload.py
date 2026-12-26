from __future__ import annotations

import io
import re
from collections import Counter
from pathlib import Path
from typing import Any

from pypdf import PdfReader

from app.extraction.extractor import validate_extraction_payload
from app.ingestion.hotpotqa import chunk_sentences
from app.schemas.models import ChunkRecord, DocumentRecord, ExtractionResult
from app.utils.text import normalize_text, stable_hash

STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "can", "will", "into", "about", "which",
    "their", "there", "been", "they", "would", "could", "should", "also", "more",
    "than", "then", "them", "these", "those", "when", "where", "what", "who",
    "while", "using", "used", "such", "each", "over", "after", "before", "between",
    "through", "under", "again", "further", "once", "here", "both", "some", "most",
    "other", "only", "same", "just", "very", "its", "his", "her", "our", "your",
    "may", "might", "many", "much", "all", "any", "one", "two", "first", "new",
    "page", "figure", "table", "section", "chapter", "however", "therefore",
}


def extract_text_from_upload(filename: str, content: bytes) -> tuple[str, int]:
    """Extract plain text and page count from PDF, TXT, or Markdown uploads."""
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        reader = PdfReader(io.BytesIO(content))
        pages_text: list[str] = []
        for page in reader.pages:
            raw = page.extract_text() or ""
            cleaned = normalize_text(raw)
            if cleaned:
                pages_text.append(cleaned)
        return "\n".join(pages_text), len(reader.pages)
    if ext in {".txt", ".md"}:
        decoded = content.decode("utf-8", errors="replace")
        return normalize_text(decoded), 1
    raise ValueError(f"Unsupported file type '{ext}'. Upload a .pdf, .txt, or .md file.")


def split_into_sentences(text: str) -> list[str]:
    """Split extracted document text into clean sentences."""
    if not text:
        return []
    raw_parts = re.split(r"(?<=[.!?])\s+|\n+", text)
    return [normalize_text(p) for p in raw_parts if len(normalize_text(p)) >= 12]


def extract_top_keywords(text: str, limit: int = 12) -> list[str]:
    """Extract the most frequent meaningful terms for the scan summary."""
    tokens = [
        t for t in re.findall(r"[a-zA-Z][a-zA-Z0-9\-]{2,}", text.lower())
        if t not in STOP_WORDS
    ]
    return [word for word, _count in Counter(tokens).most_common(limit)]


def heuristic_extract_from_chunk(chunk: ChunkRecord, max_entities: int = 10) -> ExtractionResult:
    """
    Lightweight local entity & relation extraction so uploaded PDFs immediately
    join the Neo4j knowledge graph even without an external LLM API key.
    """
    # Capture multi-word capitalized phrases (e.g. "Christopher Nolan", "United Kingdom")
    # and notable uppercase acronyms (e.g. "LLM", "RAG", "MIT", "NASA").
    candidates: list[str] = []
    for match in re.findall(r"\b(?:[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}|[A-Z]{2,6})\b", chunk.text):
        cleaned = match.strip()
        if len(cleaned) < 2:
            continue
        if cleaned.lower() in STOP_WORDS:
            continue
        if cleaned in {"The", "This", "These", "Those", "In", "On", "At", "For", "With", "By", "As", "An"}:
            continue
        candidates.append(cleaned)

    top_names = [name for name, _ in Counter(candidates).most_common(max_entities)]
    entities: list[dict[str, Any]] = []
    for idx, name in enumerate(top_names, start=1):
        etype = "CONCEPT"
        if re.fullmatch(r"[A-Z]{2,6}", name):
            etype = "ORGANIZATION"
        elif "University" in name or "Institute" in name or "Inc" in name or "Corp" in name or "Bros" in name:
            etype = "ORGANIZATION"
        elif " " in name:
            etype = "OTHER"
        entities.append({"local_id": f"e{idx}", "name": name, "type": etype, "aliases": []})

    # Create co-occurrence RELATED_TO edges with real verbatim evidence spans from the chunk
    relations: list[dict[str, Any]] = []
    sents = split_into_sentences(chunk.text)
    seen_pairs: set[tuple[str, str]] = set()
    for sent in sents:
        present = [e for e in entities if e["name"].lower() in sent.lower()]
        if len(present) >= 2:
            src, tgt = present[0], present[1]
            pair = (src["local_id"], tgt["local_id"])
            if pair not in seen_pairs:
                seen_pairs.add(pair)
                relations.append(
                    {
                        "source_local_id": src["local_id"],
                        "target_local_id": tgt["local_id"],
                        "relation_type": "RELATED_TO",
                        "evidence_span": sent[:240],
                    }
                )
        if len(relations) >= 8:
            break

    return validate_extraction_payload(
        chunk,
        {"entities": entities, "relations": relations},
        model_id="local-heuristic:v1",
        prompt_version="v1",
    )


def prepare_uploaded_document(
    filename: str,
    content: bytes,
) -> tuple[DocumentRecord, list[ChunkRecord], int, dict[str, Any]]:
    """Parse, clean, chunk, and summarize an uploaded PDF/TXT/MD file."""
    text, page_count = extract_text_from_upload(filename, content)
    if not text or len(text) < 20:
        raise ValueError(
            "Could not extract readable text from this file. Make sure the PDF is not a scanned image without OCR."
        )

    title = Path(filename).stem.replace("_", " ").replace("-", " ").strip() or filename
    content_hash = stable_hash(f"{filename}:{text}")
    doc_id = f"doc_up_{stable_hash(f'{filename}:{content_hash}')[:14]}"

    doc = DocumentRecord(
        id=doc_id,
        title=title,
        source="user_upload",
        content_hash=content_hash,
        raw_text=text,
    )
    sentences = split_into_sentences(text)
    chunks = chunk_sentences(doc_id, title, sentences, max_chars=900)

    words = text.split()
    summary = {
        "filename": filename,
        "page_count": page_count,
        "word_count": len(words),
        "char_count": len(text),
        "sentence_count": len(sentences),
        "top_keywords": extract_top_keywords(text, limit=12),
        "preview": text[:600] + ("..." if len(text) > 600 else ""),
    }
    return doc, chunks, page_count, summary
