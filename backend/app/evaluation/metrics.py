from __future__ import annotations

import math
import random
from collections import Counter
from typing import Any

from app.utils.text import normalize_answer_hotpotqa


def exact_match(prediction: str, reference: str) -> float:
    return 1.0 if normalize_answer_hotpotqa(prediction) == normalize_answer_hotpotqa(reference) else 0.0


def token_f1(prediction: str, reference: str) -> float:
    pred_tokens = normalize_answer_hotpotqa(prediction).split()
    ref_tokens = normalize_answer_hotpotqa(reference).split()
    if not pred_tokens and not ref_tokens:
        return 1.0
    if not pred_tokens or not ref_tokens:
        return 0.0
    common = Counter(pred_tokens) & Counter(ref_tokens)
    num_same = sum(common.values())
    if num_same == 0:
        return 0.0
    precision = num_same / len(pred_tokens)
    recall = num_same / len(ref_tokens)
    return (2 * precision * recall) / (precision + recall)


def supporting_fact_recall(retrieved_sentence_ids: list[str], gold_sentence_ids: list[str]) -> tuple[float, float]:
    """Return (sentence_level_recall, all_support_recall)."""
    gold = set(gold_sentence_ids)
    if not gold:
        return 1.0, 1.0
    got = set(retrieved_sentence_ids)
    hits = len(gold & got)
    return hits / len(gold), (1.0 if hits == len(gold) else 0.0)


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    k = (len(s) - 1) * (p / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return s[int(k)]
    return s[f] * (c - k) + s[c] * (k - f)


def paired_bootstrap_ci(
    scores_a: list[float],
    scores_b: list[float],
    n_resamples: int = 1000,
    seed: int = 42,
) -> dict[str, float]:
    """Paired bootstrap 95% confidence interval for mean(B) - mean(A)."""
    if not scores_a or len(scores_a) != len(scores_b):
        return {"mean_diff": 0.0, "ci_low": 0.0, "ci_high": 0.0}
    rng = random.Random(seed)
    n = len(scores_a)
    diffs: list[float] = []
    for _ in range(n_resamples):
        idxs = [rng.randrange(n) for _ in range(n)]
        mean_a = sum(scores_a[i] for i in idxs) / n
        mean_b = sum(scores_b[i] for i in idxs) / n
        diffs.append(mean_b - mean_a)
    diffs.sort()
    mean_diff = (sum(scores_b) - sum(scores_a)) / n
    return {
        "mean_diff": round(mean_diff, 4),
        "ci_low": round(diffs[int(0.025 * n_resamples)], 4),
        "ci_high": round(diffs[int(0.975 * n_resamples)], 4),
    }


def summarize_metrics(rows: list[dict[str, Any]]) -> dict[str, Any]:
    if not rows:
        return {"count": 0, "em": 0.0, "f1": 0.0, "sf_recall": 0.0, "all_support": 0.0, "p50_ms": 0.0, "p95_ms": 0.0}
    lats = [float(r.get("latency_ms", 0.0)) for r in rows]
    return {
        "count": len(rows),
        "em": round(sum(r.get("em", 0.0) for r in rows) / len(rows), 4),
        "f1": round(sum(r.get("f1", 0.0) for r in rows) / len(rows), 4),
        "sf_recall": round(sum(r.get("sf_recall", 0.0) for r in rows) / len(rows), 4),
        "all_support": round(sum(r.get("all_support", 0.0) for r in rows) / len(rows), 4),
        "p50_ms": round(percentile(lats, 50), 2),
        "p95_ms": round(percentile(lats, 95), 2),
    }
