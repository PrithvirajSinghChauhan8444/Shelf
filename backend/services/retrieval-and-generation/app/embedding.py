"""Provider-agnostic embedding generation."""

from __future__ import annotations

from .contracts import EmbedResponse
from .providers import ModelProvider


class EmbeddingService:
    def __init__(self, provider: ModelProvider) -> None:
        self.provider = provider

    def embed_file_text(self, file_path: str, content_hash: str, text: str) -> EmbedResponse:
        vectors = self.provider.embed([text])
        vector = vectors[0] if vectors else []
        return EmbedResponse(
            file_path=file_path,
            content_hash=content_hash,
            dimensions=len(vector),
            vector=vector,
        )
