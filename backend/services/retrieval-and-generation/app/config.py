from __future__ import annotations

import os
from dataclasses import dataclass


def _parse_port(raw: str) -> int:
    """Parse and validate a TCP port string within 1..=65535."""
    try:
        port = int(raw)
    except ValueError as err:
        raise ValueError(f"PORT must be an integer between 1 and 65535, got {raw!r}") from err
    if not 1 <= port <= 65535:
        raise ValueError(f"PORT must be an integer between 1 and 65535, got {raw!r}")
    return port


@dataclass(frozen=True)
class Settings:
    """Runtime configuration for the AI pipeline service."""

    host: str = "127.0.0.1"
    port: int = 7200
    sqlite_path: str = "../../data/sqlite/shelf.db"
    lancedb_path: str = "../../data/lancedb"
    provider: str = "local"

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            host=os.environ.get("HOST", cls.host),
            port=_parse_port(os.environ.get("PORT", str(cls.port))),
            sqlite_path=os.environ.get("SQLITE_PATH", cls.sqlite_path),
            lancedb_path=os.environ.get("LANCEDB_PATH", cls.lancedb_path),
            provider=os.environ.get("MODEL_PROVIDER", cls.provider),
        )
