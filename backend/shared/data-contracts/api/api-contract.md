# REST API contract (v1)

The Go orchestration service is the only HTTP API the dashboard calls. All payloads are JSON (`Content-Type: application/json; charset=utf-8`). Timestamps are RFC 3339 UTC strings.

Allowed browser origins in development: `http://localhost:7300`, `http://127.0.0.1:7300`.

## Error envelope

```json
{
  "error": {
    "code": "file_not_found",
    "message": "no indexed file with id 42"
  }
}
```

## Endpoints

### `GET /healthz`

Liveness probe.

```json
{ "status": "ok", "service": "orchestration" }
```

### `GET /api/v1/status`

Service state and configuration summary.

```json
{
  "service": "orchestration",
  "phase": 1,
  "status": "scaffold",
  "time": "2026-12-14T10:00:00Z",
  "data_dir": "../../data"
}
```

### `GET /api/v1/files`

List indexed files. Query params (planned): `type`, `status`, `limit`, `offset`.

```json
{
  "files": [
    {
      "id": 1,
      "path": "/photos/beach.jpg",
      "content_hash": "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
      "file_type": "image",
      "size_bytes": 204800,
      "thumbnail_url": "/api/v1/files/1/thumbnail",
      "captured_at": "2026-07-04T18:22:10Z"
    }
  ],
  "total": 1
}
```

### `GET /api/v1/files/{id}`

Single file details including metadata and tags.

```json
{
  "file": {
    "id": 1,
    "path": "/photos/beach.jpg",
    "content_hash": "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
    "file_type": "image",
    "size_bytes": 204800,
    "status": "active",
    "metadata": { "camera_model": "Pixel 9", "width": 4032, "height": 3024 },
    "tags": ["beach", "travel"],
    "favorite": false
  }
}
```

Returns `404` with code `file_not_found` when the id is unknown.

### `GET /api/v1/search`

Query params: `q` (required), `limit` (default 20), `mode` (`hybrid` | `text` | `semantic`, default `hybrid`).

```json
{
  "query": "beach sunset",
  "results": [
    {
      "file_id": 1,
      "path": "/photos/beach.jpg",
      "file_type": "image",
      "score": 0.92,
      "snippet": "Sunset over the Arabian Sea"
    }
  ],
  "total": 1
}
```

In the initial scaffold `results` is always empty and `query` is echoed.

### `POST /api/v1/thumbnails/regenerate`

User-triggered thumbnail regeneration (normalized into an internal `user` event).

Request:

```json
{ "file_id": 1 }
```

Response `202 Accepted`:

```json
{ "accepted": true, "job_id": "thumb-1-1734000000" }
```

### `POST /api/v1/reprocess`

User-triggered metadata re-extraction for a folder or file (user event).

Request:

```json
{ "path": "/photos/2026" }
```

Response `202 Accepted`:

```json
{ "accepted": true, "job_id": "reprocess-..." }
```

## Rust worker contracts (internal)

Workers called by Go accept batches and return a `BatchResponse`:

```json
{
  "successful_generations": 1,
  "total_requested": 2,
  "data": [
    {
      "file_path": "/photos/a.jpg",
      "content_hash": "af1349...",
      "file_type": "image"
    },
    {
      "file_path": "/docs/b.bin",
      "content_hash": "012345...",
      "file_type": "other",
      "error_code": "E_UNSUPPORTED",
      "error_reason": "no decoder for file type"
    }
  ]
}
```

The same format + data envelope is used for metadata responses and thumbnail generation responses (see `Detailed Feature.md`).
