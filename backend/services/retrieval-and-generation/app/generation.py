"""Answer generation from retrieved context, plus multi-file curation."""

from __future__ import annotations

from .contracts import GenerationResponse
from .providers import ModelProvider


class GenerationService:
    def __init__(self, provider: ModelProvider) -> None:
        self.provider = provider

    def answer(self, query: str, context: list[str]) -> GenerationResponse:
        raise NotImplementedError("answer generation is not implemented in the initial scaffold")


class CurationService:
    def __init__(self, provider: ModelProvider) -> None:
        self.provider = provider

    def curate(self, file_paths: list[str], instruction: str) -> GenerationResponse:
        raise NotImplementedError("multi-file curation is not implemented in the initial scaffold")
