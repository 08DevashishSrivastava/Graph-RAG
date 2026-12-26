import hashlib
import re
import string
import unicodedata


def normalize_text(text: str) -> str:
    """Unicode NFKC normalize, collapse whitespace, strip."""
    normalized = unicodedata.normalize("NFKC", text or "")
    return re.sub(r"\s+", " ", normalized).strip()


def normalize_entity_name(name: str) -> str:
    """Lowercase, strip punctuation/extra spaces for entity matching."""
    text = normalize_text(name).lower()
    text = text.translate(str.maketrans("", "", string.punctuation))
    return re.sub(r"\s+", " ", text).strip()


def stable_hash(content: str) -> str:
    """Deterministic SHA-256 hex digest."""
    return hashlib.sha256(normalize_text(content).encode("utf-8")).hexdigest()[:24]


def normalize_answer_hotpotqa(text: str) -> str:
    """Standard HotpotQA answer normalization for EM/F1 evaluation."""
    if not text:
        return ""
    text = text.lower()
    text = "".join(ch for ch in text if ch not in set(string.punctuation))
    text = re.sub(r"\b(a|an|the)\b", " ", text)
    return " ".join(text.split())


def estimate_tokens(text: str) -> int:
    """Fast heuristic token estimate (~4 chars per token)."""
    return max(1, len(text or "") // 4)
