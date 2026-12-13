"""Hybrid retrieval over LanceDB vectors and SQLite FTS5 full-text index."""

from __future__ import annotations

from .contracts import SearchHit


class RetrievalService:
    def __init__(self, sqlite_path: str, lancedb_path: str) -> None:
        self.sqlite_path = sqlite_path
        self.lancedb_path = lancedb_path

    def status(self) -> dict:
        return {
            "sqlite_path": self.sqlite_path,
            "lancedb_path": self.lancedb_path,
            "indexed": False,
        }

    def search(self, query: str, limit: int = 10) -> list[SearchHit]:
        raise NotImplementedError(
            "hybrid LanceDB + SQLite FTS5 retrieval is not implemented in the initial scaffold"
        )
