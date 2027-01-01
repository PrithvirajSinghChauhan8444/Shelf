from dataclasses import asdict
import unittest

from app.contracts import (
    EmbedRequest,
    EmbedResponse,
    GenerationResponse,
    SearchHit,
    SearchResponse,
)


class ContractTests(unittest.TestCase):
    def test_embed_contract_round_trip_asdict(self) -> None:
        request = EmbedRequest(file_path="/photos/a.jpg", content_hash="h1", text="beach sunset")
        self.assertEqual(
            asdict(request),
            {"file_path": "/photos/a.jpg", "content_hash": "h1", "text": "beach sunset"},
        )

        response = EmbedResponse(
            file_path="/photos/a.jpg", content_hash="h1", dimensions=2, vector=[0.1, 0.2]
        )
        self.assertEqual(asdict(response)["dimensions"], 2)

    def test_search_and_generation_contracts(self) -> None:
        hit = SearchHit(file_path="/docs/report.pdf", score=0.92, snippet="quarterly report")
        search = SearchResponse(query="report", hits=[hit], total=1)
        payload = asdict(search)
        self.assertEqual(payload["total"], 1)
        self.assertEqual(payload["hits"][0]["file_path"], "/docs/report.pdf")

        generation = GenerationResponse(answer="Found it.", citations=["/docs/report.pdf"])
        self.assertEqual(asdict(generation)["citations"], ["/docs/report.pdf"])


if __name__ == "__main__":
    unittest.main()
