# metadata-and-thumbnails (Rust)

Extracts file metadata, generates thumbnails (images, videos, documents, audio), flags duplicates by content hash, and manages the filesystem thumbnail cache + its SQLite pointers. Runs only when commanded by the Go orchestrator.

## Modules

| Module | Responsibility |
| --- | --- |
| `contracts` | `FileResult` / `BatchResponse` format + data contract returned to the orchestrator |
| `thumbnail` | File-type classification and thumbnail request shape |
| `cache` | Sharded thumbnail cache paths and generate/regenerate/up-to-date decisions |
| `metadata` | Basic filesystem metadata extraction (type-specific extractors are next) |
| `duplicates` | Groups files by identical content hash |

## Run

```bash
# From backend/
cargo test -p metadata-and-thumbnails
cargo run -p metadata-and-thumbnails -- --inspect /path/to/photo.jpg
```

## Next milestones

- Real thumbnail generation per type (image resize, video frame extraction, PDF first page, audio waveform)
- Rich metadata extraction (EXIF, media duration/codec, document author/page count)
- REST/JSON handlers and SQLite writes driven by orchestrator commands
