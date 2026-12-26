from __future__ import annotations

import json
import logging
from abc import ABC, abstractmethod
from typing import Any
import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import Settings
from app.schemas.models import TokenUsage

logger = logging.getLogger(__name__)


class LLMProvider(ABC):
    """Provider abstraction so Gemini, Groq, Ollama, or Mock can be swapped cleanly."""

    @property
    @abstractmethod
    def model_id(self) -> str: ...

    @abstractmethod
    def generate(self, system_prompt: str, user_prompt: str, json_mode: bool = False) -> tuple[str, TokenUsage]: ...


class GeminiProvider(LLMProvider):
    """Google Gemini REST provider using structured JSON output when requested."""

    def __init__(self, api_key: str, model: str = "gemini-2.5-flash") -> None:
        self.api_key = api_key
        self._model = model

    @property
    def model_id(self) -> str:
        return f"gemini:{self._model}"

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    def generate(self, system_prompt: str, user_prompt: str, json_mode: bool = False) -> tuple[str, TokenUsage]:
        if not self.api_key:
            raise RuntimeError("GEMINI_API_KEY is not configured.")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self._model}:generateContent"
        payload: dict[str, Any] = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": 0.1},
        }
        if json_mode:
            payload["generationConfig"]["responseMimeType"] = "application/json"

        with httpx.Client(timeout=45.0) as client:
            resp = client.post(url, params={"key": self.api_key}, json=payload)
            if resp.status_code == 429:
                raise RuntimeError("LLM quota exhausted (HTTP 429 from Gemini).")
            resp.raise_for_status()
            data = resp.json()

        candidates = data.get("candidates") or []
        text = ""
        if candidates:
            parts = (candidates[0].get("content") or {}).get("parts") or []
            text = "".join(p.get("text", "") for p in parts)

        meta = data.get("usageMetadata") or {}
        in_tok = int(meta.get("promptTokenCount") or 0)
        out_tok = int(meta.get("candidatesTokenCount") or 0)
        return text, TokenUsage(input_tokens=in_tok, output_tokens=out_tok, total_tokens=in_tok + out_tok)


class GroqProvider(LLMProvider):
    """OpenAI-compatible Groq provider."""

    def __init__(self, api_key: str, model: str = "llama-3.1-8b-instant") -> None:
        self.api_key = api_key
        self._model = model

    @property
    def model_id(self) -> str:
        return f"groq:{self._model}"

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    def generate(self, system_prompt: str, user_prompt: str, json_mode: bool = False) -> tuple[str, TokenUsage]:
        if not self.api_key:
            raise RuntimeError("GROQ_API_KEY is not configured.")
        payload: dict[str, Any] = {
            "model": self._model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.1,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}
        with httpx.Client(timeout=45.0) as client:
            resp = client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
        text = data["choices"][0]["message"]["content"]
        usage = data.get("usage") or {}
        return text, TokenUsage(
            input_tokens=int(usage.get("prompt_tokens") or 0),
            output_tokens=int(usage.get("completion_tokens") or 0),
            total_tokens=int(usage.get("total_tokens") or 0),
        )


class OllamaProvider(LLMProvider):
    """Local Ollama provider."""

    def __init__(self, base_url: str, model: str = "llama3.2") -> None:
        self.base_url = base_url.rstrip("/")
        self._model = model

    @property
    def model_id(self) -> str:
        return f"ollama:{self._model}"

    def generate(self, system_prompt: str, user_prompt: str, json_mode: bool = False) -> tuple[str, TokenUsage]:
        payload: dict[str, Any] = {
            "model": self._model,
            "prompt": f"{system_prompt}\n\n{user_prompt}",
            "stream": False,
        }
        if json_mode:
            payload["format"] = "json"
        with httpx.Client(timeout=60.0) as client:
            resp = client.post(f"{self.base_url}/api/generate", json=payload)
            resp.raise_for_status()
            data = resp.json()
        return data.get("response", ""), TokenUsage(
            input_tokens=int(data.get("prompt_eval_count") or 0),
            output_tokens=int(data.get("eval_count") or 0),
            total_tokens=int(data.get("prompt_eval_count") or 0) + int(data.get("eval_count") or 0),
        )


class MockLLMProvider(LLMProvider):
    """Deterministic local extractive provider when no external LLM API key is configured.

    Instead of returning a blank stub, it extracts the best-matching factual sentences
    directly from the retrieved Neo4j evidence passages and cites their real chunk IDs.
    """

    @property
    def model_id(self) -> str:
        return "local-extractive:v1"

    def generate(self, system_prompt: str, user_prompt: str, json_mode: bool = False) -> tuple[str, TokenUsage]:
        if json_mode and "entities" in system_prompt.lower():
            return json.dumps({"entities": [], "relations": []}), TokenUsage(input_tokens=10, output_tokens=5, total_tokens=15)
        if json_mode and "sub_questions" in system_prompt.lower():
            return json.dumps({"sub_questions": []}), TokenUsage(input_tokens=10, output_tokens=5, total_tokens=15)
        if json_mode and "Evidence Passages:" in user_prompt:
            import re

            q_match = re.search(r"Question:\s*(.+?)\n\nEvidence Passages:", user_prompt, re.S)
            question = q_match.group(1).strip() if q_match else ""
            q_tokens = {
                t for t in re.findall(r"[a-z0-9]+", question.lower())
                if len(t) > 2 and t not in {"the", "and", "for", "how", "what", "who", "where", "when", "why", "was", "are", "does", "did", "with"}
            }

            evidence_part = user_prompt.split("Evidence Passages:\n", 1)[1]
            blocks = re.findall(r"\[([^\]]+)\]\s*\(([^)]*)\)\n(.+?)(?=\n\n\[|\Z)", evidence_part, re.S)

            scored: list[tuple[int, str, str]] = []
            for cid, _title, body in blocks:
                sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", body.strip()) if s.strip()]
                for s in sents:
                    stoks = set(re.findall(r"[a-z0-9]+", s.lower()))
                    overlap = sum(1 for qt in q_tokens if qt in stoks or any(st.startswith(qt[:3]) for st in stoks if len(qt) >= 3))
                    scored.append((overlap, cid.strip(), s))

            scored.sort(key=lambda x: x[0], reverse=True)
            chosen: list[str] = []
            cites: list[str] = []
            for overlap, cid, sent in scored[:2]:
                if sent not in chosen:
                    chosen.append(sent)
                if cid not in cites:
                    cites.append(cid)

            if chosen:
                return json.dumps(
                    {
                        "answer": " ".join(chosen),
                        "citations": cites,
                        "evidence_status": "sufficient" if scored and scored[0][0] >= 1 else "partial",
                    }
                ), TokenUsage(input_tokens=len(user_prompt) // 4, output_tokens=len(" ".join(chosen)) // 4, total_tokens=(len(user_prompt) + len(" ".join(chosen))) // 4)

            return json.dumps(
                {
                    "answer": "No matching passages were retrieved from the indexed corpus.",
                    "citations": [],
                    "evidence_status": "insufficient",
                }
            ), TokenUsage(input_tokens=10, output_tokens=15, total_tokens=25)
        return "Local extractive mode active.", TokenUsage(input_tokens=10, output_tokens=5, total_tokens=15)


def _is_real_key(key: str) -> bool:
    cleaned = (key or "").strip()
    if not cleaned:
        return False
    lower = cleaned.lower()
    if lower.startswith("your_") or lower.startswith("change-me") or "api_key_here" in lower:
        return False
    return True


def get_llm_provider(settings: Settings) -> LLMProvider:
    if settings.llm_provider == "gemini" and _is_real_key(settings.gemini_api_key):
        return GeminiProvider(settings.gemini_api_key, settings.gemini_model)
    if settings.llm_provider == "groq" and _is_real_key(settings.groq_api_key):
        return GroqProvider(settings.groq_api_key, settings.groq_model)
    if settings.llm_provider == "ollama":
        return OllamaProvider(settings.ollama_base_url, settings.ollama_model)
    return MockLLMProvider()
