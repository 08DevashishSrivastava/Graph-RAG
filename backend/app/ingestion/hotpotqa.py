from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Any

from app.schemas.models import ChunkRecord, DocumentRecord
from app.utils.text import normalize_text, stable_hash


def chunk_sentences(
    document_id: str,
    title: str,
    sentences: list[str],
    max_chars: int = 900,
) -> list[ChunkRecord]:
    """Sentence-aware chunking preserving HotpotQA sentence IDs for supporting-fact recall."""
    chunks: list[ChunkRecord] = []
    buf: list[str] = []
    buf_ids: list[str] = []
    buf_len = 0

    def flush() -> None:
        nonlocal buf, buf_ids, buf_len
        if not buf:
            return
        text = " ".join(buf).strip()
        if not text:
            buf, buf_ids, buf_len = [], [], 0
            return
        c_hash = stable_hash(text)
        cid = f"chunk_{stable_hash(f'{document_id}:{buf_ids[0]}:{c_hash}')[:16]}"
        chunks.append(
            ChunkRecord(
                id=cid,
                document_id=document_id,
                document_title=title,
                text=text,
                sentence_ids=list(buf_ids),
                content_hash=c_hash,
            )
        )
        buf, buf_ids, buf_len = [], [], 0

    for idx, raw_sent in enumerate(sentences):
        sent = normalize_text(raw_sent)
        if not sent:
            continue
        sid = f"{title}::{idx}"
        if buf and buf_len + len(sent) + 1 > max_chars:
            flush()
        buf.append(sent)
        buf_ids.append(sid)
        buf_len += len(sent) + 1

    flush()
    return chunks


def process_hotpotqa_rows(
    rows: list[dict[str, Any]],
    sample_size: int = 5,
    seed: int = 42,
) -> tuple[list[DocumentRecord], list[ChunkRecord], list[dict[str, Any]]]:
    """
    Build a deduplicated shared corpus and a SEPARATE evaluation question list.
    Ground-truth answers and supporting facts are NEVER attached to documents or chunks.
    """
    rng = random.Random(seed)
    indices = list(range(len(rows)))
    rng.shuffle(indices)
    selected = [rows[i] for i in indices[: min(sample_size, len(rows))]]

    docs_by_id: dict[str, DocumentRecord] = {}
    chunks_by_hash: dict[str, ChunkRecord] = {}
    eval_items: list[dict[str, Any]] = []

    for row in selected:
        context = row.get("context") or {}
        titles = context.get("title") or []
        sentences_list = context.get("sentences") or []

        for title, sents in zip(titles, sentences_list):
            clean_title = normalize_text(title)
            full_text = normalize_text(" ".join(sents))
            if not clean_title or not full_text:
                continue
            doc_hash = stable_hash(f"{clean_title}:{full_text}")
            doc_id = f"doc_{stable_hash(clean_title)[:16]}"
            if doc_id not in docs_by_id:
                docs_by_id[doc_id] = DocumentRecord(
                    id=doc_id,
                    title=clean_title,
                    source="hotpotqa_distractor",
                    content_hash=doc_hash,
                    raw_text=full_text,
                )
            for chunk in chunk_sentences(doc_id, clean_title, sents):
                if chunk.content_hash not in chunks_by_hash:
                    chunks_by_hash[chunk.content_hash] = chunk

        # Keep ground truth strictly in separate evaluation records
        sf = row.get("supporting_facts") or {}
        sf_ids = [
            f"{normalize_text(t)}::{i}"
            for t, i in zip(sf.get("title") or [], sf.get("sent_id") or [])
        ]
        eval_items.append(
            {
                "id": row.get("id", stable_hash(row.get("question", ""))),
                "question": normalize_text(row.get("question", "")),
                "answer": normalize_text(row.get("answer", "")),
                "type": row.get("type", "unknown"),
                "level": row.get("level", "unknown"),
                "supporting_fact_ids": sf_ids,
            }
        )

    return list(docs_by_id.values()), list(chunks_by_hash.values()), eval_items


def download_and_prepare_hotpotqa(
    data_dir: str,
    sample_size: int = 5,
    seed: int = 42,
    split_name: str = "smoke",
) -> tuple[list[DocumentRecord], list[ChunkRecord], list[dict[str, Any]]]:
    """Programmatically download HotpotQA distractor split via Hugging Face datasets."""
    from datasets import load_dataset

    ds = load_dataset("hotpot_qa", "distractor", split="validation")
    rows = [dict(r) for r in ds]
    docs, chunks, eval_items = process_hotpotqa_rows(rows, sample_size=sample_size, seed=seed)

    base = Path(data_dir)
    (base / "processed").mkdir(parents=True, exist_ok=True)
    (base / "evaluation").mkdir(parents=True, exist_ok=True)

    with (base / "processed" / f"documents_{split_name}.jsonl").open("w", encoding="utf-8") as f:
        for d in docs:
            f.write(d.model_dump_json() + "\n")
    with (base / "processed" / f"chunks_{split_name}.jsonl").open("w", encoding="utf-8") as f:
        for c in chunks:
            f.write(c.model_dump_json() + "\n")
    with (base / "evaluation" / f"questions_{split_name}.jsonl").open("w", encoding="utf-8") as f:
        for q in eval_items:
            f.write(json.dumps(q) + "\n")

    return docs, chunks, eval_items
