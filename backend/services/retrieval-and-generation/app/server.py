"""Minimal stdlib HTTP service exposing health/status and stub AI endpoints."""

from __future__ import annotations

import json
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from . import __version__
from .config import Settings
from .embedding import EmbeddingService
from .generation import CurationService, GenerationService
from .providers import create_provider
from .retrieval import RetrievalService
from .voice import VoiceService


class AppState:
    """Shared service state attached to each HTTP request handler."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.provider = create_provider(settings.provider)
        self.embeddings = EmbeddingService(self.provider)
        self.retrieval = RetrievalService(settings.sqlite_path, settings.lancedb_path)
        self.generation = GenerationService(self.provider)
        self.curation = CurationService(self.provider)
        self.voice = VoiceService(self.provider)

    def status(self) -> dict:
        return {
            "service": "retrieval-and-generation",
            "version": __version__,
            "phase": 1,
            "status": "scaffold",
            "provider": {"name": self.provider.info.name, "kind": self.provider.info.kind},
            "retrieval": self.retrieval.status(),
        }


def make_handler(state: AppState) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        server_version = f"retrieval-and-generation/{__version__}"

        def _send_json(self, status: HTTPStatus, payload: dict) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _not_found(self) -> None:
            self._send_json(
                HTTPStatus.NOT_FOUND,
                {"error": {"code": "not_found", "message": f"unknown path {urlparse(self.path).path}"}},
            )

        def _not_implemented(self, payload: dict) -> None:
            self._send_json(
                HTTPStatus.NOT_IMPLEMENTED,
                {
                    "error": {
                        "code": "not_implemented",
                        "message": "endpoint scaffolded; implementation arrives in the next milestone",
                    },
                    "request": payload,
                },
            )

        def do_GET(self) -> None:  # noqa: N802 - stdlib naming
            path = urlparse(self.path).path
            if path == "/healthz":
                self._send_json(
                    HTTPStatus.OK,
                    {"status": "ok", "service": "retrieval-and-generation"},
                )
            elif path == "/v1/status":
                self._send_json(HTTPStatus.OK, state.status())
            else:
                self._not_found()

        def do_POST(self) -> None:  # noqa: N802 - stdlib naming
            path = urlparse(self.path).path
            length = int(self.headers.get("Content-Length", "0") or "0")
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                payload = json.loads(raw.decode("utf-8") or "{}")
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"error": {"code": "invalid_json", "message": "request body must be valid JSON"}},
                )
                return

            if path in {
                "/v1/embed",
                "/v1/search",
                "/v1/generate",
                "/v1/curate",
                "/v1/voice/transcribe",
                "/v1/voice/synthesize",
            }:
                self._not_implemented(payload)
            else:
                self._not_found()

        def log_message(self, fmt: str, *args: object) -> None:
            super().log_message(fmt, *args)

    return Handler


def create_server(
    settings: Settings, host: str | None = None, port: int | None = None
) -> ThreadingHTTPServer:
    state = AppState(settings)
    bind_host = host if host is not None else settings.host
    bind_port = port if port is not None else settings.port
    return ThreadingHTTPServer((bind_host, bind_port), make_handler(state))
