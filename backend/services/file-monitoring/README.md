# file-monitoring (Rust)

Watches user-approved folders, keeps content-hash identity across renames and moves, and reports raw filesystem events to the Go orchestrator. It never takes action on its own.

## Modules

| Module | Responsibility |
| --- | --- |
| `config` | Watched paths, pending-deletion TTL, debounce window |
| `hash` | Streaming BLAKE3 hashing for files and byte buffers |
| `events` | `FileEvent` (`new_file`, `moved_file`, `updated_file`, `deleted_file`) |
| `pending_deletion` | Hold disappeared paths briefly and match a later appearance by content hash to resolve rename/move vs delete |
| `watcher` | Reconciliation walk that reports currently present files |

## Run

```bash
# From backend/
cargo test -p file-monitoring
cargo run -p file-monitoring -- --reconcile /path/to/photos
```

## Next milestones

- Daemon mode with live OS filesystem events (`notify`), debounce buffer, and Redis Streams publishing
- Reconciliation against SQLite state using the `(mtime, size)` stat pre-check before hashing
- Rename/move detection wired to `PendingDeletionTable` and persisted activity log
