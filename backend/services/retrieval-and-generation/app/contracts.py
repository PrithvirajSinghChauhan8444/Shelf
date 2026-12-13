"""Request/response shapes exchanged with the Go orchestrator over REST/JSON."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field


@dataclass(frozen=True)
class EmbedRequest:
    file_path: str
    content_hash: str
    text: str


@dataclass(frozen=True)
class EmbedResponse:
    file_path: str
    content_hash: str
    dimensions: int
    vector: list[float]


@dataclass(frozen=True)
class SearchRequest:
    query: str
    limit: int = 10
    mode: str = "hybrid"


@dataclass(frozen=True)
class SearchHit:
    file_path: str
    score: float
    snippet: str = ""


@dataclass(frozen=True)
class SearchResponse:
    query: str
    hits: list[SearchHit] = field(default_factory=list)
    total: int = 0


@dataclass(frozen=True)
class GenerationRequest:
    query: str
    context_file_paths: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class GenerationResponse:
    answer: str
    citations: list[str] = field(default_factory=list)


def to_dict(value: object) -> dict:
    """Serialize a contract dataclass to a JSON-ready dictionary."""
    return asdict(value)  # type: ignore[arg-type]
