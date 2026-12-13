"""Voice search input (STT) and spoken answers (TTS)."""

from __future__ import annotations

from .providers import ModelProvider


class VoiceService:
    def __init__(self, provider: ModelProvider) -> None:
        self.provider = provider

    def transcribe(self, audio_bytes: bytes, content_type: str) -> str:
        raise NotImplementedError("STT is not implemented in the initial scaffold")

    def synthesize(self, text: str) -> bytes:
        raise NotImplementedError("TTS is not implemented in the initial scaffold")
