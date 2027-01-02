# Subagent: Metadata & Thumbnails (Rust)

## Path scope
- `backend/services/metadata-and-thumbnails/`

## Owns
- File classification and technical/embedded metadata extraction.
- Thumbnail generation and filesystem thumbnail cache management.
- Duplicate detection (content-hash based).

## Invariants to guard
- Rust never opens SQLite; results return to Go as `BatchResponse`.
- Thumbnail cache lives under `backend/data/thumbnail-cache/` and is gitignored.
- Per-item failures carry `error_code` / `error_reason`; no silent skips or truncation.
- Shared Rust file-identity/contract logic comes from workspace modules, not duplicated from `file-monitoring`.

## Critical triggers
- Any proposal making metadata or thumbnails depend on SQLite or Python.
- Contract changes to `BatchResponse` or event payloads not reflected in `api/api-contract.md`.
- Duplicate detection diverging from BLAKE3 content identity owned alongside `file-monitoring`.
- Cache path or lifecycle assumptions conflicting with orchestration cleanup/maintenance.

## Rules
Read `docs/Shelf/Planning/rules/` and `AGENTS.md`; report only critical findings per
[`README.md`](README.md).
