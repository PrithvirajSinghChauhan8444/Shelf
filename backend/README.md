# Backend

Backend services for Local Photos, organised by the language and responsibility decisions in [`docs/Local-Photos/Planning/TechTalk.md`](../docs/Local-Photos/Planning/TechTalk.md).

## Services

| Service | Folder | Language | Default port | Status |
| --- | --- | --- | --- | --- |
| File monitoring | `services/file-monitoring` | Rust (Cargo workspace member) | — (CLI / stream producer) | Reconciling walk, BLAKE3 hashing, event types, pending-deletion table |
| Metadata & thumbnails | `services/metadata-and-thumbnails` | Rust (Cargo workspace member) | — (worker called by orchestrator) | Cache planning, file classification, basic metadata, duplicate grouping |
| Orchestration | `services/orchestration` | Go | `8080` | HTTP API with health/status/files/search scaffold, CORS, logging, recovery |
| Retrieval & generation | `services/retrieval-and-generation` | Python | `8100` | Runnable HTTP service, provider interface, contracts, stubbed AI endpoints |

The two Rust crates share the Cargo workspace in `backend/Cargo.toml`.

## Communication

- **Request/response (REST/HTTP + JSON)** — Go orchestrator ↔ Rust workers ↔ Python AI pipeline, and dashboard → Go API.
- **Queue (Redis Streams)** — Rust file-monitoring → Go orchestration on stream `file.events`.

Schemas and payload shapes live in [`shared/data-contracts`](shared/data-contracts).

## Runtime data

`data/` holds gitignored runtime state:

- `data/sqlite/` — metadata database (`local-photos.db`)
- `data/lancedb/` — vector store
- `data/thumbnail-cache/` — generated thumbnails

## Build and test everything

```bash
# Rust services
cd backend && cargo test --workspace

# Go orchestration
cd backend/services/orchestration && go vet ./... && go test ./...

# Python AI pipeline
cd backend/services/retrieval-and-generation && python3 -m unittest discover -s tests -v
```

Or run `backend/scripts/dev-bootstrap.sh` to verify all toolchains and build the backend in one step.
