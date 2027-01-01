# orchestration (Go)

Owns the public REST API, consumes raw watcher events, decides what they mean, and dispatches jobs to the Rust and Python services. It is the only service the dashboard talks to directly.

## Layout

| Path | Responsibility |
| --- | --- |
| `cmd/server` | Entry point, HTTP server lifecycle, graceful shutdown |
| `internal/config` | Environment-driven configuration (`PORT`, `REDIS_URL`, `SQLITE_PATH`, `DATA_DIR`) |
| `internal/api` | Routes, JSON helpers, CORS, request logging, panic recovery |
| `internal/events` | Canonical `Event` shape and schema validation |
| `internal/jobs` | Job kinds (`thumbnail`, `metadata`, `embedding`, `duplicate_scan`) and `Job` payload type |

## Endpoints (scaffold)

| Method | Path | Behaviour |
| --- | --- | --- |
| `GET` | `/healthz` | `{"status":"ok","service":"orchestration"}` |
| `GET` | `/api/v1/status` | Service phase/status and configured data directory |
| `GET` | `/api/v1/files` | Empty list until SQLite indexing is wired up |
| `GET` | `/api/v1/files/{id}` | Validates positive integer `id` (`400 invalid_file_id`); otherwise JSON `404 file_not_found` envelope |
| `GET` | `/api/v1/search?q=...` | Validates required `q`, optional `mode` (`hybrid\|text\|semantic`), and optional `limit` (`1..=100`); echoes trimmed query with empty results |

## Run

```bash
# From backend/services/orchestration
go test ./...
go vet ./...
go run ./cmd/server
```

Environment variables: `PORT` (default `7100`, validated integer `1..=65535`), `REDIS_URL` (default `redis://127.0.0.1:6379`), `SQLITE_PATH`, `DATA_DIR`.

## Next milestones

- SQLite store for files, metadata, thumbnails, tags, albums, and trash
- Redis Streams consumer group for watcher events (`file.events`)
- HTTP dispatcher clients for metadata/thumbnails and AI pipeline services
- Scheduling / batch reprocessing
