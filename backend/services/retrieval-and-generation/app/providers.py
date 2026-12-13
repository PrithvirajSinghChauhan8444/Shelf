"""Model provider abstraction: CPU-only, local LLM, or cloud API."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class ProviderInfo:
    name: str
    kind: str


class ModelProvider(ABC):
    """Common interface implemented by every processing backend."""

    info: ProviderInfo

    @abstractmethod
    def embed(self, texts: list[str]) -> list[list[float]]:
        """Return one embedding vector per input text."""

    @abstractmethod
    def generate(self, prompt: str, context: list[str]) -> str:
        """Produce an answer from the prompt and retrieved context."""


class CpuProvider(ModelProvider):
    """Pure-CPU processing fallback (no model server required)."""

    info = ProviderInfo(name="cpu", kind="cpu")

    def embed(self, texts: list[str]) -> list[list[float]]:
        raise NotImplementedError("CPU embedding backend is not implemented in the scaffold")

    def generate(self, prompt: str, context: list[str]) -> str:
        raise NotImplementedError("CPU generation backend is not implemented in the scaffold")


class LocalLlmProvider(ModelProvider):
    """Local LLM runtime selected by the user."""

    info = ProviderInfo(name="local", kind="local-llm")

    def embed(self, texts: list[str]) -> list[list[float]]:
        raise NotImplementedError("local embedding backend is not implemented in the scaffold")

    def generate(self, prompt: str, context: list[str]) -> str:
        raise NotImplementedError("local generation backend is not implemented in the scaffold")


class CloudApiProvider(ModelProvider):
    """Cloud model API selected by the user."""

    info = ProviderInfo(name="cloud", kind="cloud-api")

    def embed(self, texts: list[str]) -> list[list[float]]:
        raise NotImplementedError("cloud embedding backend is not implemented in the scaffold")

    def generate(self, prompt: str, context: list[str]) -> str:
        raise NotImplementedError("cloud generation backend is not implemented in the scaffold")


_PROVIDERS: dict[str, type[ModelProvider]] = {
    "cpu": CpuProvider,
    "local": LocalLlmProvider,
    "cloud": CloudApiProvider,
}


def create_provider(name: str) -> ModelProvider:
    """Instantiate a provider by its configured name."""
    try:
        provider_cls = _PROVIDERS[name.lower()]
    except KeyError as error:
        available = ", ".join(sorted(_PROVIDERS))
        raise ValueError(f"unknown provider {name!r}; available: {available}") from error
    return provider_cls()
