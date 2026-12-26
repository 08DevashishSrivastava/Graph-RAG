from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


class SQLiteCache:
    """Persistent SQLite store for extraction caching and background job checkpoints."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=30)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS extraction_cache (
                    cache_key TEXT PRIMARY KEY,
                    chunk_id TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    prompt_version TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS extraction_failures (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    chunk_id TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    error_message TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS jobs (
                    job_id TEXT PRIMARY KEY,
                    job_type TEXT NOT NULL,
                    status TEXT NOT NULL,
                    progress REAL NOT NULL DEFAULT 0.0,
                    message TEXT NOT NULL DEFAULT '',
                    error TEXT,
                    result_summary_json TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def get_extraction(self, cache_key: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM extraction_cache WHERE cache_key = ?",
                (cache_key,),
            ).fetchone()
            if not row:
                return None
            return json.loads(row["payload_json"])

    def set_extraction(
        self,
        cache_key: str,
        chunk_id: str,
        model_id: str,
        prompt_version: str,
        payload: dict[str, Any],
    ) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO extraction_cache
                (cache_key, chunk_id, model_id, prompt_version, payload_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (cache_key, chunk_id, model_id, prompt_version, json.dumps(payload), now),
            )
            conn.commit()

    def log_failure(self, chunk_id: str, model_id: str, error_message: str) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO extraction_failures (chunk_id, model_id, error_message, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (chunk_id, model_id, error_message[:1000], now),
            )
            conn.commit()

    def create_job(self, job_id: str, job_type: str, message: str = "") -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO jobs (job_id, job_type, status, progress, message, created_at, updated_at)
                VALUES (?, ?, 'pending', 0.0, ?, ?, ?)
                """,
                (job_id, job_type, message, now, now),
            )
            conn.commit()
        return self.get_job(job_id) or {}

    def update_job(
        self,
        job_id: str,
        status: str | None = None,
        progress: float | None = None,
        message: str | None = None,
        error: str | None = None,
        result_summary: dict[str, Any] | None = None,
    ) -> None:
        current = self.get_job(job_id)
        if not current:
            return
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE jobs
                SET status = ?, progress = ?, message = ?, error = ?,
                    result_summary_json = ?, updated_at = ?
                WHERE job_id = ?
                """,
                (
                    status or current["status"],
                    progress if progress is not None else current["progress"],
                    message if message is not None else current["message"],
                    error if error is not None else current["error"],
                    json.dumps(result_summary if result_summary is not None else current["result_summary"]),
                    now,
                    job_id,
                ),
            )
            conn.commit()

    def get_job(self, job_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM jobs WHERE job_id = ?", (job_id,)).fetchone()
            if not row:
                return None
            return {
                "job_id": row["job_id"],
                "job_type": row["job_type"],
                "status": row["status"],
                "progress": row["progress"],
                "message": row["message"],
                "error": row["error"],
                "result_summary": json.loads(row["result_summary_json"] or "{}"),
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
            }
