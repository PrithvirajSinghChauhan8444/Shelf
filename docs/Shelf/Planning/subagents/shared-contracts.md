# Subagent: Shared Contracts

## Path scope
- `backend/shared/data-contracts/` (`sqlite/schema.sql`, `events/events.schema.json`, `api/api-contract.md`)
- `backend/scripts/` local dev scripts where they encode contract assumptions

## Owns
- Single source of truth for SQLite schema, Redis Streams `file.events` schema, REST API v1 and internal `BatchResponse` contracts.

## Invariants to guard
- Every cross-service shape change updates the contract file in the same change and notes migrations.
- File types strictly `image | video | document | audio | other`.
- Timestamp conventions: Unix epoch seconds in SQLite, RFC 3339 UTC in JSON.
- REST errors in `{"error": {"code": "...", "message": "..."}}`.
- Contract edits are a separate approved step from planning docs; docs list pending contract deltas explicitly.

## Critical triggers
- Service changes that alter a shared shape without updating the matching contract file.
- Contract shapes contradicting rules in `docs/Shelf/Planning/rules/architecture.md` or a module subagent file.
- New tables/fields/events not reflected across all affected services (Go, Rust, Python, frontend).
- Schema changes without a migration note or with mixed timestamp/error conventions.

## Rules
Read `docs/Shelf/Planning/rules/` and `AGENTS.md`; report only critical findings per
[`README.md`](README.md).
