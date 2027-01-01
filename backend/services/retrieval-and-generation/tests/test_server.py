import http.client
import json
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from app.config import Settings
from app.server import MAX_REQUEST_BODY_BYTES, create_server


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = create_server(Settings(), host="127.0.0.1", port=0)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)

    def _url(self, path: str) -> str:
        return f"http://127.0.0.1:{self.port}{path}"

    def test_healthz(self) -> None:
        with urlopen(self._url("/healthz"), timeout=5) as response:
            payload = json.loads(response.read())
        self.assertEqual(payload, {"status": "ok", "service": "retrieval-and-generation"})

    def test_status_describes_provider_and_retrieval(self) -> None:
        with urlopen(self._url("/v1/status"), timeout=5) as response:
            payload = json.loads(response.read())
        self.assertEqual(payload["service"], "retrieval-and-generation")
        self.assertEqual(payload["provider"]["name"], "local")
        self.assertIn("lancedb_path", payload["retrieval"])

    def _post_raw(self, path: str, headers: dict[str, str], body: bytes = b"") -> tuple[int, dict]:
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            connection.putrequest("POST", path)
            for name, header_value in headers.items():
                connection.putheader(name, header_value)
            connection.endheaders()
            if body:
                connection.send(body)
            response = connection.getresponse()
            return response.status, json.loads(response.read())
        finally:
            connection.close()

    def test_scaffolded_post_endpoint_returns_501(self) -> None:
        request = Request(
            self._url("/v1/search"),
            data=json.dumps({"query": "beach"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.assertRaises(HTTPError) as caught:
            urlopen(request, timeout=5)
        self.assertEqual(caught.exception.code, 501)
        try:
            payload = json.loads(caught.exception.read())
        finally:
            caught.exception.close()
        self.assertEqual(set(payload.keys()), {"error"})
        self.assertEqual(set(payload["error"].keys()), {"code", "message"})
        self.assertEqual(payload["error"]["code"], "not_implemented")

    def test_post_non_numeric_content_length_returns_400(self) -> None:
        status, payload = self._post_raw("/v1/search", {"Content-Length": "abc"})
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["code"], "invalid_content_length")

    def test_post_negative_content_length_returns_400(self) -> None:
        status, payload = self._post_raw("/v1/search", {"Content-Length": "-1"})
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["code"], "invalid_content_length")

    def test_post_oversized_content_length_returns_413(self) -> None:
        status, payload = self._post_raw(
            "/v1/search",
            {"Content-Length": str(MAX_REQUEST_BODY_BYTES + 1)},
        )
        self.assertEqual(status, 413)
        self.assertEqual(payload["error"]["code"], "payload_too_large")

    def test_post_unknown_path_with_invalid_json_returns_404(self) -> None:
        body = b"{invalid json"
        status, payload = self._post_raw(
            "/nope",
            {"Content-Type": "application/json", "Content-Length": str(len(body))},
            body=body,
        )
        self.assertEqual(status, 404)
        self.assertEqual(payload["error"]["code"], "not_found")

    def test_post_invalid_json_returns_400(self) -> None:
        body = b"{invalid json"
        status, payload = self._post_raw(
            "/v1/search",
            {"Content-Type": "application/json", "Content-Length": str(len(body))},
            body=body,
        )
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["code"], "invalid_json")

    def test_post_invalid_utf8_returns_400(self) -> None:
        body = b"\xff\xfe"
        status, payload = self._post_raw(
            "/v1/search",
            {"Content-Type": "application/json", "Content-Length": str(len(body))},
            body=body,
        )
        self.assertEqual(status, 400)
        self.assertEqual(payload["error"]["code"], "invalid_json")

    def test_unknown_path_returns_404(self) -> None:
        with self.assertRaises(HTTPError) as caught:
            urlopen(self._url("/nope"), timeout=5)
        try:
            self.assertEqual(caught.exception.code, 404)
        finally:
            caught.exception.close()


if __name__ == "__main__":
    unittest.main()
