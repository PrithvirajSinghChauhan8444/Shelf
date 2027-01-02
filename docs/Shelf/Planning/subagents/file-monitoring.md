# Subagent: File Monitoring (Rust)

## Path scope
- `backend/services/file-monitoring/` (shares Cargo workspace at `backend/Cargo.toml`)

## Owns
- OS-level folder watching (`notify`/inotify).
- BLAKE3 content hashing (64-char lowercase hex digests).
- File identity / rename-vs-delete resolution via the pending-deletion table.
- Publishing `file.events` to Redis Streams.

## Invariants to guard
- Rust never opens SQLite; state/results go through events and BatchResponse.
- No duplicate hashing logic in Go or Python.
- No `.unwrap()` on fallible runtime I/O; return contextual `Result` errors.
- Shared Rust workspace modules own cross-crate contracts; no copy-paste between Rust crates.

## Critical triggers
- Duplicating filesystem scanning or BLAKE3 hashing outside this crate.
- Changing event schema/rename semantics without updating `events/events.schema.json` and Go consumer.
- Pending-deletion timing or identity semantics conflicting with `retrieval-and-generation` or `orchestration` expectations.
- Proposals that require watcher to write DB or call Python directly.

## Rules
Read `docs/Shelf/Planning/rules/` and `AGENTS.md`; report only critical findings per
[`README.md`](README.md).
