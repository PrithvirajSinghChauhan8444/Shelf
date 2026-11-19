# Data contracts

Single source of truth for shapes that cross service boundaries.

| Contract | Path | Consumers |
| --- | --- | --- |
| SQLite schema | [`sqlite/schema.sql`](sqlite/schema.sql) | Go orchestrator, Rust workers |
| Redis Streams event schema | [`events/events.schema.json`](events/events.schema.json) | Rust file-monitoring (producer), Go orchestration (consumer) |
| REST API contract | [`api/api-contract.md`](api/api-contract.md) | Go orchestrator (server), dashboard, internal service clients |

## Conventions

- **Content hashes** are lowercase BLAKE3 hex digests (64 characters).
- **Timestamps** in SQLite are Unix epoch seconds (integers); in JSON they are RFC 3339 UTC strings.
- **File paths** are absolute filesystem paths on the host machine.
- **File types** are one of `image`, `video`, `document`, `audio`, `other`.
- **Errors** over REST use `{"error": {"code": "...", "message": "..."}}`.

## Changing a contract

Update the contract file in the same change as every affected service, and note the migration in the commit message.
