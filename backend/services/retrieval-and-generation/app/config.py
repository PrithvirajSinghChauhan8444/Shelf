from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    """Runtime configuration for the AI pipeline service."""

    host: str = "127.0.0.1"
    port: int = 8100
    sqlite_path: str = "../../data/sqlite/local-photos.db"
    lancedb_path: str = "../../data/lancedb"
    provider: str = "local"

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            host=os.environ.get("HOST", cls.host),
            port=int(os.environ.get("PORT", str(cls.port))),
            sqlite_path=os.environ.get("SQLITE_PATH", cls.sqlite_path),
            lancedb_path=os.environ.get("LANCEDB_PATH", cls.lancedb_path),
            provider=os.environ.get("MODEL_PROVIDER", cls.provider),
        )
