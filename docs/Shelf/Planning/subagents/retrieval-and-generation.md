# Subagent: Retrieval & Generation (Python)

## Path scope
- `backend/services/retrieval-and-generation/` (`app/`, `tests/`, `pyproject.toml`)

## Owns
- Text extraction, chunking, embeddings.
- LanceDB storage (vectors + FTS) and durable content store.
- Retrieval, snippets, answer generation, curation, voice (STT/TTS).
- Ports & Adapters provider layer (`EmbeddingPort`, `AnswerPort`, etc.).

## Invariants to guard
- Python never touches `shelf.db`; durable store is LanceDB.
- Secrets only in Python env/`.env`; Go/SQLite never see keys.
- App code depends only on port interfaces; vendor SDK imports stay inside adapters and load lazily.
- Registry-backed factory with typed errors; no fallback chains inside providers.
- Reindex only on embedding provider/model/device change; answer-slot changes need no reindex.

## Critical triggers
- Proposals that require Python to read SQLite, or move content search ownership to Go.
- New provider/config fields that leak vendor types outside adapters or add implicit fallbacks.
- Contradictions with `backend/shared/data-contracts/api/api-contract.md` request/response shapes.
- Assumptions about file metadata/events that conflict with `file-monitoring` or `orchestration` contracts.
- Tests or code introducing `sys.path` hacks or global mutable state.

## Rules
Read `docs/Shelf/Planning/rules/` and `AGENTS.md`; report only critical findings per
[`README.md`](README.md).
