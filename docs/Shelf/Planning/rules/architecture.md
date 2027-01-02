# Architecture Rules

Durable architectural boundaries agreed for Shelf.

## Service ownership boundary

- **Go (`orchestration`)** is the **sole writer** of `shelf.db` (SQLite holds metadata and runtime state), the **sole public HTTP API** for clients, and owns event consumption, decision-making, job dispatch, maintenance, and scheduling.
- **Rust (`file-monitoring`, `metadata-and-thumbnails`)** does system-side work only: OS folder watching, BLAKE3 hashing, file identity/rename resolution, technical/embedded metadata extraction, thumbnail generation, and cache-file management. Rust services **never open SQLite**.
- **Python (`retrieval-and-generation`)** owns text extraction, chunking, embeddings, LanceDB storage, FTS (Tantivy/LanceDB), retrieval, snippets, answer generation, curation, and voice. Python **never touches `shelf.db`**; its durable store is LanceDB.
- Cross-service request/response is **REST/HTTP + JSON**; fire-and-continue events use **Redis Streams** (`file.events`).
- Names above are canonical: Go owns files/browsing metadata; Python/LanceDB owns content search (inline text + semantic) and snippets; filename/path search is SQL in Go.

## Provider layer — Ports & Adapters

- **Capability-split port interfaces (Strategy):** e.g. `EmbeddingPort`, `AnswerPort`, later `SpeechToTextPort` / `TextToSpeechPort` — small abstract interfaces per capability (Python ABC/Protocol).
- **One adapter per vendor/runtime**, wrapping its SDK/client and confined to its own adapter module; vendor imports live only there and are lazily loaded so missing optional SDKs don't break other modes.
- **Registry-backed Factory** resolves the adapter by configured name, validates required config, and returns typed errors (e.g. `E_PROVIDER_UNKNOWN`, `E_PROVIDER_UNCONFIGURED`, `E_MODEL_UNAVAILABLE`).
- **App code depends only on the port**; no vendor types leak out, and no fallback chains or decision-making live inside providers — policy errors surface as explicit error codes.

## Configuration & provider slots (settled direction)

- User settings live in a **YAML config file** (Go writes atomically, Python reads; reload after settings changes). Watched folders remain relational in SQLite; global monitoring defaults live in config.
- Two independent global provider slots: **embedding** (`cloud`, `local` with `cpu`/`gpu` capability-checked on first run or user-triggered check) and **answer** (`cloud`, `local` model, or `no_model` = SQL-only search). No per-folder provider routing for now.
- **No automatic fallbacks**; failures return explicit error codes. Local capability options are offered only after a check.
- **Reindex only when embedding provider/model/device changes**, after explicit user confirmation; answer-slot changes need no reindex.
- Secrets only via Python env/`.env`; Go and SQLite never see keys.
