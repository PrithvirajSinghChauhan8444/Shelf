# Documentation Rules

How planning docs are structured, expanded, and kept honest.

1. **Feature-catalog structure.** `docs/Shelf/Planning/Deep-Dive/Detailed Feature.md` is expanded logically as feature sections — each feature explains **what it does** first, then **how it does it** in detail: `Responsibilities → Working (Trigger, Inputs, Type/Rules, Flow) → Output`, using the existing shorthand, bullets, and wikilinks. Keep features together rather than splitting the catalog by service/layer file.

2. **Consistency pass.** When a settled decision invalidates text in existing sections (e.g. Rust workers "writing SQLite" now report back to Go; folder privacy scopes deferred), update those passages in the same pass so the docs agree with each other.

3. **Contracts are the single source of truth.** Cross-service shapes live in `backend/shared/data-contracts/` (`sqlite/schema.sql`, `events/events.schema.json`, `api/api-contract.md`). Contract/schema edits are a separate approved step from planning docs; when docs list needed schema/contract deltas (missing tables, dropped `files_fts`, cursor pagination, etc.), keep those deltas explicit for the contract-update pass.

4. **Rules folder grows.** New working rules go into `docs/Shelf/Planning/rules/` as their own file with a link in the folder `README.md`.

5. **Changelog.** Every completed task gets a changelog entry in `not_comit/changelog/YYYY-MM-DD_HH-MM_<feature-slug>.md` with the verbatim user request, what changed, and how it was done/verified (per `AGENTS.md` and `GIT_COMMIT_GUIDE.md`).
