# Local Photos

A local-first, LLM-powered platform to find, organise and manage your photos, documents, audio and video.

The full product definition and architectural decisions live in [`docs/Local-Photos/Planning`](docs/Local-Photos/Planning):

- [`FeatureList.md`](docs/Local-Photos/Planning/FeatureList.md) — product scope and phase 1 / phase 2 features
- [`TechTalk.md`](docs/Local-Photos/Planning/TechTalk.md) — language, storage and transport decisions
- [`Deep-Dive/Detailed Feature.md`](docs/Local-Photos/Planning/Deep-Dive/Detailed%20Feature.md) — service responsibilities and flows
- [`Deep-Dive/Folder Structure.md`](docs/Local-Photos/Planning/Deep-Dive/Folder%20Structure.md) — intended folder layout

## Architecture at a glance

| Layer | Folder | Language | Responsibility |
| --- | --- | --- | --- |
| File monitoring | `backend/services/file-monitoring` | Rust | Watch folders, hash files (BLAKE3), resolve rename/move vs delete, publish events |
| Metadata & thumbnails | `backend/services/metadata-and-thumbnails` | Rust | Extract metadata, generate thumbnails, detect duplicates, manage thumbnail cache |
| Orchestration | `backend/services/orchestration` | Go | REST API, event consumption, decision-making, job dispatch, scheduling |
| AI pipeline | `backend/services/retrieval-and-generation` | Python | Embeddings, retrieval, generation, curation, voice (STT/TTS) and model providers |
| Dashboard | `frontend/dashboard` | TypeScript + React (Vite) | Web UI: search, file browser, file details, curation, trash |
| Shared contracts | `backend/shared/data-contracts` | SQL / JSON / Markdown | SQLite schema, Redis Streams event schema, REST API contract |

Services communicate over **REST/HTTP + JSON** for request/response and **Redis Streams** for fire-and-continue events (see `TechTalk.md`).

## Repository layout

```text
Local_photoes/
├── docs/                       # Planning docs (source of truth)
├── backend/
│   ├── Cargo.toml              # Rust workspace for the Rust services
│   ├── services/
│   │   ├── file-monitoring/            # Rust
│   │   ├── metadata-and-thumbnails/    # Rust
│   │   ├── orchestration/              # Go
│   │   └── retrieval-and-generation/   # Python
│   ├── shared/data-contracts/  # SQLite schema, event schema, API contract
│   ├── data/                   # Runtime data (gitignored): sqlite, lancedb, thumbnail-cache
│   └── scripts/                # Local dev bootstrap & service orchestration
└── frontend/
    └── dashboard/              # React + TypeScript + Vite dashboard
```

## Prerequisites

- Rust (stable) + Cargo
- Go 1.23+
- Python 3.11+
- Node.js 20+ and npm
- Redis (for event streams; optional for the initial scaffolds)
- SQLite 3

## Quick start

```bash
# 1. Verify toolchains and build the backend scaffolds
backend/scripts/dev-bootstrap.sh

# 2. Start the Go orchestration API (default :8080)
cd backend/services/orchestration && go run ./cmd/server

# 3. Start the Python retrieval service (default :8100)
cd backend/services/retrieval-and-generation && python3 -m app

# 4. Start the dashboard (default :5173, proxies /api to :8080)
cd frontend/dashboard && npm install && npm run dev
```

Service-specific setup and contracts are documented in each service's `README.md` and in [`backend/README.md`](backend/README.md).

## Current status

Initial scaffolding: every service has a compilable/runnable entry point, contracts are defined, and the dashboard builds. Feature logic is intentionally left as documented stubs for the next milestones.
