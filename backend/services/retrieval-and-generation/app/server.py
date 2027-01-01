"""Minimal stdlib HTTP service exposing health/status and stub AI endpoints."""

from __future__ import annotations

import json
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from . import __version__
from .config import Settings
from .providers import create_provider
from .retrieval import RetrievalService

MAX_REQUEST_BODY_BYTES = 1 * 1024 * 1024
_POST_ROUTES = frozenset(
    {
        "/v1/embed",
        "/v1/search",
        "/v1/generate",
        "/v1/curate",
        "/v1/voice/transcribe",
        "/v1/voice/synthesize",
    }
)


class AppState:
    """Shared service state attached to each HTTP request handler."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.provider = create_provider(settings.provider)
        self.retrieval = RetrievalService(settings.sqlite_path, settings.lancedb_path)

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

        def _send_error(self, status: HTTPStatus, code: str, message: str) -> None:
            self._send_json(status, {"error": {"code": code, "message": message}})

        def _not_found(self) -> None:
            self._send_error(
                HTTPStatus.NOT_FOUND,
                "not_found",
                f"unknown path {urlparse(self.path).path}",
            )

        def _not_implemented(self) -> None:
            self._send_error(
                HTTPStatus.NOT_IMPLEMENTED,
                "not_implemented",
                "endpoint scaffolded; implementation arrives in the next milestone",
            )

        def _parse_content_length(self) -> int | None:
            raw_length = self.headers.get("Content-Length") or "0"
            try:
                length = int(raw_length)
            except ValueError:
                length = -1
            if length < 0:
                self._send_error(
                    HTTPStatus.BAD_REQUEST,
                    "invalid_content_length",
                    "Content-Length must be a non-negative integer",
                )
                return None
            return length

        def _read_json_body(self) -> bool:
            length = self._parse_content_length()
            if length is None:
                return False
            if length > MAX_REQUEST_BODY_BYTES:
                self._send_error(
                    HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
                    "payload_too_large",
                    f"request body exceeds maximum of {MAX_REQUEST_BODY_BYTES} bytes",
                )
                return False
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                json.loads(raw.decode("utf-8") or "{}")
            except (UnicodeDecodeError, json.JSONDecodeError):
                self._send_error(
                    HTTPStatus.BAD_REQUEST,
                    "invalid_json",
                    "request body must be valid JSON",
                )
                return False
            return True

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
            if path not in _POST_ROUTES:
                self._not_found()
                return
            if not self._read_json_body():
                return
            self._not_implemented()

    return Handler


def create_server(
    settings: Settings, host: str | None = None, port: int | None = None
) -> ThreadingHTTPServer:
    state = AppState(settings)
    bind_host = host if host is not None else settings.host
    bind_port = port if port is not None else settings.port
    return ThreadingHTTPServer((bind_host, bind_port), make_handler(state))
