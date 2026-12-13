# retrieval-and-generation (Python)

Answers questions about your files: provider-agnostic embeddings, hybrid retrieval (LanceDB vectors + SQLite FTS5), answer generation, multi-file curation, and voice (STT/TTS). Called by the Go orchestrator over REST/JSON.

## Layout

| Path | Responsibility |
| --- | --- |
| `app/config.py` | Environment-driven settings (`HOST`, `PORT`, `SQLITE_PATH`, `LANCEDB_PATH`, `MODEL_PROVIDER`) |
| `app/contracts.py` | REST request/response dataclasses |
| `app/providers.py` | `ModelProvider` interface + CPU / local LLM / cloud API implementations |
| `app/embedding.py` | Embedding service built on the provider |
| `app/retrieval.py` | Hybrid retrieval service boundary |
| `app/generation.py` | Answer generation and curation services |
| `app/voice.py` | Speech-to-text and text-to-speech service boundary |
| `app/server.py` | Runnable stdlib HTTP service exposing health/status + stubbed endpoints |

## Run

The initial scaffold uses only the Python standard library so it runs anywhere. AI libraries are declared as optional extras in `pyproject.toml`.

```bash
# From backend/services/retrieval-and-generation
python3 -m unittest discover -s tests -v
python3 -m app
# -> GET /healthz, GET /v1/status
# -> POST /v1/embed, /v1/search, /v1/generate, /v1/curate,
#    /v1/voice/transcribe, /v1/voice/synthesize (501 until implemented)
```

Optional extras when implementing the pipeline: `pip install -e '.[ai,dev]'` (FastAPI, uvicorn, LanceDB, sentence-transformers, OpenAI client).

## Next milestones

- Implement CPU/local/cloud providers behind the existing `ModelProvider` interface
- LanceDB vector store and SQLite FTS5 index + hybrid ranking
- Embedding/generation/curation handlers and voice endpoints
- Migrate the stdlib HTTP server to FastAPI/uvicorn once the AI dependencies are installed
