# orchestration (Go)

Owns the public REST API, consumes raw watcher events, decides what they mean, and dispatches jobs to the Rust and Python services. It is the only service the dashboard talks to directly.

## Layout

| Path | Responsibility |
| --- | --- |
| `cmd/server` | Entry point, HTTP server lifecycle, graceful shutdown |
| `internal/config` | Environment-driven configuration (`PORT`, `REDIS_URL`, `SQLITE_PATH`, `DATA_DIR`) |
| `internal/api` | Routes, JSON helpers, CORS, request logging, panic recovery |
| `internal/events` | Canonical `Event` shape, validation, consumer/handler interfaces |
| `internal/jobs` | Job kinds, `Dispatcher` interface, scaffold dispatcher |

## Endpoints (scaffold)

| Method | Path | Behaviour |
| --- | --- | --- |
| `GET` | `/healthz` | `{"status":"ok","service":"orchestration"}` |
| `GET` | `/api/v1/status` | Service phase/status and configured data directory |
| `GET` | `/api/v1/files` | Empty list until SQLite indexing is wired up |
| `GET` | `/api/v1/files/{id}` | JSON 404 envelope |
| `GET` | `/api/v1/search?q=...` | Echoes query with empty results |

## Run

```bash
# From backend/services/orchestration
go test ./...
go vet ./...
go run ./cmd/server
```

Environment variables: `PORT` (default `8080`), `REDIS_URL` (default `redis://127.0.0.1:6379`), `SQLITE_PATH`, `DATA_DIR`.

## Next milestones

- SQLite store for files, metadata, thumbnails, tags, albums, and trash
- Redis Streams consumer group for watcher events (`file.events`)
- HTTP dispatcher clients for metadata/thumbnails and AI pipeline services
- Scheduling / batch reprocessing
