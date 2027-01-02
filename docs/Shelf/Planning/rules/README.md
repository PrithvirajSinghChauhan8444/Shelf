# Shelf — Project Rules

Living rules for planning, deciding, and building Shelf. Read these **before** any
discussion, decision, or implementation work, and update them whenever new working
rules are agreed in conversation. The rules folder grows as the discussion moves
ahead — add a new file for each distinct area instead of cramming everything into
one file.

## Files

| File | Covers |
| --- | --- |
| [`general.md`](general.md) | Core project rules: value, backend-first, established tech, no overengineering, explicit decisions, no fallbacks, secrets, current deferrals |
| [`decision-making.md`](decision-making.md) | How we discuss and settle decisions, parallel module subagent consultation, how work moves forward, documenting outcomes |
| [`architecture.md`](architecture.md) | Service ownership boundaries, provider layer (Ports & Adapters), config and settings direction |
| [`documentation.md`](documentation.md) | How planning docs are expanded and kept consistent, contracts, changelogs |
| [`frontend.md`](frontend.md) | Frontend animation/transition MD specs, shared motion ownership, contradiction reporting, no inferring backend behavior |

## Precedence

- These rules are the standing source of truth for the project.
- When older scaffold text (`AGENTS.md`, existing planning docs, demo frontend code/copy) conflicts with a rule here, **the rules folder wins** — fix the conflicting file in the same change.
- Repo conventions in [`AGENTS.md`](../../../../AGENTS.md) (contracts, naming, tests, changelog) still apply alongside these rules.
- The demo frontend (`frontend/dashboard`) is not authoritative for backend decisions.
