# Subagent: Orchestration (Go)

## Path scope
- `backend/services/orchestration/` (`cmd/server/`, `internal/{api,config,events,jobs}/`)

## Owns
- The sole public HTTP API (`:7100`) and REST v1 endpoints.
- The sole writer of `shelf.db` (SQLite), including migrations and runtime state.
- Redis Streams consumer (`file.events`), decision-making, job dispatch, maintenance, scheduling.
- Atomic YAML config writes; watched folders stay relational in SQLite.

## Invariants to guard
- Rust services never open SQLite; Python never touches `shelf.db`.
- Internal packages depend on narrow consumer-owned interfaces wired in `cmd/server/main.go`.
- No fallbacks or hidden decisions: explicit `{"error": {"code", "message"}}` errors.
- Secrets never stored in SQLite or returned in API responses.
- Timestamps: epoch seconds in SQLite, RFC 3339 UTC in JSON.

## Critical triggers
- Any proposal that makes another service read/write `shelf.db`, or moves API ownership out of Go.
- New endpoints/fields/events that break `backend/shared/data-contracts/api/api-contract.md` or `events/events.schema.json`.
- Fallback chains, silent truncation, or hidden decisions.
- Cross-service flows that assume an event/job shape Go does not publish or consume.

## Rules
Read `docs/Shelf/Planning/rules/` and `AGENTS.md`; report only critical findings per
[`README.md`](README.md).
