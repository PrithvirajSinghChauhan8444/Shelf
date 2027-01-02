# AGENTS.md — Shelf

Guidance for coding agents working in this repository.

## 1. Architecture Overview

**Shelf** is a local-first, LLM-powered platform to find, organize, and manage photos, documents, audio, and video. It is a **polyglot 4-service backend + TypeScript/React dashboard** backed by shared cross-service contracts:

- **File Monitoring (Rust):** `backend/services/file-monitoring/` — OS-level folder watching, BLAKE3 content hashing, rename/move vs. delete resolution (pending-deletion table), and publishing events to Redis Streams (`file.events`).
- **Metadata & Thumbnails (Rust):** `backend/services/metadata-and-thumbnails/` — File classification, metadata extraction, thumbnail generation, duplicate detection, and filesystem thumbnail cache management (shares the Cargo workspace with `file-monitoring`).
- **Orchestration & REST API (Go):** `backend/services/orchestration/` — Sole HTTP API server for the dashboard (default `:7100`), Redis Streams consumer, decision-making, job dispatch, and scheduling.
- **Retrieval & Generation (Python):** `backend/services/retrieval-and-generation/` — Embeddings, hybrid/text/semantic retrieval, answer generation, curation, voice (STT/TTS), and model providers (default `:7200`).
- **Dashboard (TypeScript + React + Vite):** `frontend/dashboard/` — Web UI for Chat home, Library, Search, Timeline, Smart Links, Curation, Trash, and Settings (default `:7300`, proxies `/api` and `/healthz` to Go orchestration).
- **Shared Contracts (SQL / JSON / Markdown):** `backend/shared/data-contracts/` — Single source of truth for SQLite schema, Redis Streams event schema, and REST API v1 contract.

Communication uses **REST/HTTP + JSON** for request/response and **Redis Streams** (`file.events`) for fire-and-continue events.

See `docs/Shelf/Planning/` (`FeatureList.md`, `TechTalk.md`, `Deep-Dive/Detailed Feature.md`, `Deep-Dive/Folder Structure.md`) for full specifications.

**Project rules (read before deciding or implementing):** [`docs/Shelf/Planning/rules/`](docs/Shelf/Planning/rules/README.md) — general rules, decision-making rules, architecture boundaries, and documentation rules. They are living documents; when older scaffold text conflicts with a rule there, the rules folder wins.

## 2. Key Directories

- `backend/` — Polyglot backend root (`Cargo.toml` Rust workspace for both Rust services)
  - `backend/services/file-monitoring/` — Rust watcher crate (`src/`, `Cargo.toml`, `README.md`)
  - `backend/services/metadata-and-thumbnails/` — Rust worker crate (`src/`, `Cargo.toml`, `README.md`)
  - `backend/services/orchestration/` — Go API service (`cmd/server/`, `internal/{api,config,events,jobs}/`, `go.mod`, `README.md`)
  - `backend/services/retrieval-and-generation/` — Python AI service (`app/`, `tests/`, `pyproject.toml`, `README.md`)
  - `backend/shared/data-contracts/` — Canonical schemas:
    - `sqlite/schema.sql` — SQLite metadata schema
    - `events/events.schema.json` — Redis Streams `file.events` schema
    - `api/api-contract.md` — REST API v1 and internal worker `BatchResponse` contracts
  - `backend/data/` — Gitignored runtime data (`sqlite/`, `lancedb/`, `thumbnail-cache/`, `run/` logs & PIDs)
  - `backend/scripts/` — Local dev bootstrap (`dev-bootstrap.sh`) and service orchestration (`service-orchestration.sh`)
- `frontend/` — Frontend root
  - `frontend/dashboard/` — React 19 + TypeScript + Vite 8 dashboard (`src/`, `tests/`, `vite.config.ts`, `package.json`)
    - `src/components/{chat,settings,shell,ui,views}/` — Feature and primitive UI components
    - `src/lib/` — API client, routing (`appRoutes.ts`), theme (`theme.ts`), motion (`motion.ts`), chat & delete hooks
    - `src/state/` — History-aware routing & workspace context (`WorkspaceContext.tsx`)
    - `src/styles/` — Modular stylesheets (`tokens.css`, `base.css`, `shell.css`, `components.css`, `views.css`, `chat.css`)
    - `tests/` — Node built-in test runner unit tests (`appRoutes.test.mjs`)
  - `frontend/design.md` — Canonical UI/UX design system and standing aesthetic rules
  - `frontend/ORIGIN_MORPH_EFFECT.md` — Origin-Morph hover preview and live-page expansion spec
  - `frontend/FLOWING_DOCK_LENS_EFFECT.md` — Curved capsule dock and shared translucent glass lens spec
  - `frontend/.inspiration/` — Gitignored local inspiration assets (never commit)
- `docs/Shelf/Planning/` — Product and architecture planning docs (source of truth)
  - `rules/` — Living project rules (`README.md`, `general.md`, `decision-making.md`, `architecture.md`, `documentation.md`)
  - `Deep-Dive/Detailed Feature.md` — Feature catalog (`Responsibilities → Working → Output` per feature)
- `run.sh` — Root runner script for starting, stopping, inspecting, and tailing services on free ports
- `GIT_COMMIT_GUIDE.md` — Pre-commit checks, exclusions, commit grouping, and timestamp rules
- `not_comit/changelog/` — Mandatory per-task changelog directory (gitignored / never committed)

## 3. Build, Test & Verification Commands

- **Bootstrap & verify all toolchains/scaffolds:**
  ```bash
  backend/scripts/dev-bootstrap.sh
  ```
- **Rust services (workspace tests):**
  ```bash
  cd backend && cargo test --workspace
  ```
- **Go orchestration (vet, tests, build):**
  ```bash
  cd backend/services/orchestration && go vet ./... && go test ./... && go build -o /dev/null ./cmd/server
  ```
- **Python retrieval & generation (compile + unit tests):**
  ```bash
  cd backend/services/retrieval-and-generation && python3 -m compileall -q app tests && python3 -m unittest discover -s tests -v
  ```
  (If `pytest` or `ruff` from the `[dev]` extra are installed, prefer running them as appropriate.)
- **Frontend dashboard (unit tests + typecheck + production build):**
  ```bash
  cd frontend/dashboard && npm test && npm run build
  ```
- **Run local stack / dashboard with dynamic free ports:**
  ```bash
  ./run.sh          # Start orchestration + retrieval + dashboard
  ./run.sh web      # Dashboard only in foreground
  ./run.sh status   # Live URLs, PIDs, and log paths
  ./run.sh stop     # Stop all services
  ./run.sh logs     # Tail dashboard logs (or pass orchestration|retrieval)
  ```

## 4. Architectural Invariants & Conventions

- **Strict Service Ownership:** (see [`docs/Shelf/Planning/rules/architecture.md`](docs/Shelf/Planning/rules/architecture.md))
  - **Rust** owns system-side work: filesystem watching, BLAKE3 content hashing (64-char lowercase hex digests), file identity/rename resolution, technical metadata extraction, thumbnail generation/caching, and duplicate detection. Rust services **never open SQLite**. Do not duplicate BLAKE3 hashing or filesystem scanning in Go or Python.
  - **Go (`orchestration`)** is the **sole HTTP API** and the **sole writer of `shelf.db`** (metadata/runtime state); it owns Redis Streams consumption, decision-making, job dispatch, maintenance, and scheduling.
  - **Python (`retrieval-and-generation`)** owns text extraction, chunking, embeddings, LanceDB (vectors + FTS index), retrieval, snippets, answer generation, curation, voice (STT/TTS), and the Ports & Adapters provider layer. Python **never touches `shelf.db`**.
  - **Dashboard (`frontend/dashboard`)** is a demo communicating only with Go orchestration over `/api/v1/*` and `/healthz` (proxied in Vite dev), never accessing SQLite, LanceDB, Redis, or provider keys directly; it does not drive backend decisions.
  - **No fallbacks / no hidden decisions:** explicit error codes for every failure; no silent truncation/skipping. Secrets live only in Python `env`/`.env`, never in SQLite or API responses.
- **Contracts as Single Source of Truth:** Cross-service shapes live in `backend/shared/data-contracts/` (`sqlite/schema.sql`, `events/events.schema.json`, `api/api-contract.md`). Update the contract file in the same change as every affected service and note any migration in the commit message. Keep timestamp conventions consistent (Unix epoch seconds in SQLite; RFC 3339 UTC strings in JSON), file types strictly within `image | video | document | audio | other`, and REST errors in `{"error": {"code": "...", "message": "..."}}`.
- **Strict Unidirectional Boundaries & Dependency Inversion:** Lower/shared layers must never import higher layers or service-specific internals. Internal Go packages (`internal/api`, `internal/events`, `internal/jobs`, `internal/config`) must depend on narrow consumer-owned interfaces wired in `cmd/server/main.go`. Frontend `src/lib/` pure modules (especially `appRoutes.ts`) must stay free of React and DOM side effects so they run directly under Node's test runner (`node --test`).
- **No Language Mixing or Script Leakage:** Keep Rust code in Rust crates, Go code in `backend/services/orchestration/`, Python code in `backend/services/retrieval-and-generation/app/` (and tests in `tests/`), and shell/dev scripts in `backend/scripts/` or root `run.sh`. Never drop ad-hoc CLI/benchmark scripts or stray logs inside production `src/` or `app/` packages.
- **No Global Mutable State or `sys.path` Hacks:** Encapsulate runtime state, observers, queues, caches, and registries in injected instances/structs/React contexts rather than module-level mutable globals. Never mutate `sys.path` in Python modules.
- **Shared Logic in Canonical Homes:** Place reusable frontend primitives, helpers, and hooks in `src/components/ui/`, `src/lib/`, or `src/state/` — never buried inside a single view or duplicated across views. Place shared Rust file-identity/contract logic in workspace modules rather than copy-pasting between Rust crates.
- **Sub-Modules Over Monoliths:** Keep source files focused on one cohesive responsibility (target ≤350 lines; split before exceeding ~500 lines). Follow existing splits such as `components/chat/asciiScenes/`, `components/{chat,settings,shell,ui,views}/`, `styles/{tokens,base,shell,components,views,chat}.css`, and Go `internal/{api,config,events,jobs}/`.
- **No Host/User Path Leaks:** Never hardcode local usernames, `/home/<user>/...` paths, or machine-specific roots in configs, code, or docs. Use relative paths, env overrides (`ORCH_PORT`, `AI_PORT`, `DASHBOARD_PORT`, `DASHBOARD_HOST`, `VITE_API_BASE_URL`), or `~` resolved at runtime.
- **Explicit Error Handling:** Never swallow errors silently (`catch {}` without reason, empty `except Exception: pass`, bare `if err != nil { return }`, or `.unwrap()` on fallible runtime I/O). Return contextual `Result` errors in Rust, wrap errors in Go (`fmt.Errorf("...: %w", err)`), log/propagate specific exceptions in Python, use `ApiError` in the frontend REST client, and return `error_code` / `error_reason` per item in worker `BatchResponse` payloads.
- **Safety & Secrets:** Never commit `.env` / `.env.*` (except `.env.example`), API keys, `backend/data/sqlite/*`, `backend/data/lancedb/*`, `backend/data/thumbnail-cache/*`, `backend/data/run/`, `*.db*`, `*.log`, `frontend/.inspiration/`, or `not_comit/`. Leave `not_comit/` untouched except `not_comit/changelog/` for mandatory task changelogs.
- **Frontend Design System Compliance:** Any UI, UX, layout, toggle, border, background, interaction, or animation change MUST follow [`frontend/design.md`](frontend/design.md), [`frontend/ORIGIN_MORPH_EFFECT.md`](frontend/ORIGIN_MORPH_EFFECT.md), and [`frontend/FLOWING_DOCK_LENS_EFFECT.md`](frontend/FLOWING_DOCK_LENS_EFFECT.md) (including `/apple-design` and `/apple-style` principles, dual-theme isolation, `prefers-reduced-motion`, `prefers-reduced-transparency`, and history-aware routing via `src/lib/appRoutes.ts` + `src/state/WorkspaceContext.tsx`).

## 5. Naming & Code Writing Standards

### Naming Conventions
- **Folders / Packages:**
  - Rust crates/modules: `kebab-case` crate folders (`file-monitoring`, `metadata-and-thumbnails`), `snake_case` modules (`pending_deletion.rs`, `duplicates.rs`).
  - Go packages: short, lowercase domain nouns (`api`, `config`, `events`, `jobs`).
  - Python packages: strictly lowercase `snake_case` (`app/`, `tests/`). Never use `PascalCase` directory or module names.
  - Frontend: `components/{chat,settings,shell,ui,views}/` lowercase folders; `PascalCase.tsx` component files; `camelCase.ts` libs/hooks (`appRoutes.ts`, `useAgentChat.ts`, `usePendingDeletes.ts`); domain-named CSS files (`tokens.css`, `shell.css`, `views.css`).
- **Files:**
  - Use complete, domain-qualified names (`pending_deletion.rs`, `thumbnail.rs`, `dispatcher.go`, `appRoutes.ts`, `WorkspaceContext.tsx`). Avoid bare generic names (`utils.py`, `helpers.go`, `common.py`, `all.go`, `modes.py`).
  - Place files in the domain package matching their responsibility.
  - Never create a `<name>.py` file alongside a `<name>/` package directory (causes Python import shadowing), and remove unused backward-compatibility shims instead of leaving dead re-exports.
  - Tests: `#[cfg(test)]` or `tests/*.rs` (Rust), `<file>_test.go` beside source (Go), `tests/test_<module>.py` (Python), `tests/<module>.test.mjs` (Frontend).
- **Classes, Structs, Interfaces & Types:**
  - `PascalCase` nouns describing the entity or responsibility (`FileSummary`, `WatchedFolder`, `BatchResponse`, `MorphRect`, `Dispatcher`). Avoid vague names (`Manager`, `Data`, `Info`, `Helper`, `Obj`).
- **Functions & Methods:**
  - Verb-first, intention-revealing names for actions (`resolveRoute`, `syncBrowserUrl`, `captureMorphRect`, `transitionThemePreference`, `run_scan`); predicate/noun names for queries (`prefersReducedMotion`, `extractLegacyHashPath`, `is_supported`).
  - Go: `PascalCase` (exported) / `camelCase` (unexported). Rust & Python: `snake_case`. TypeScript: `camelCase`.
  - Avoid unqualified `handle_*`, `process_*`, or `do_*`.
- **Variables & Constants:**
  - `camelCase` in Go/TypeScript (`selectedFolder`, `navPreviews`); `snake_case` in Rust/Python (`content_hash`, `pending_deletion_ttl_s`). Never use `data`, `result`, `item`, `temp`, `val`, or `obj` when a domain name fits.
  - Constants: `PascalCase` typed constants in Go; `UPPER_SNAKE_CASE` in Rust, Python, and TypeScript (`SPRING_MORPH`, `THEME_STORAGE_KEY`, `VIEW_PATHS`, `PENDING_DELETE_DURATION_MS`).

### How to Write Code
- **Small & Single-Purpose:** Target ≤20–30 lines per function, one level of abstraction, cyclomatic complexity ≤10, nesting depth ≤5 (use early returns), and parameters ≤4 (introduce a config struct/dataclass/options object above 4; avoid boolean flag arguments). Extract helpers instead of multi-phase step-number comments (`# 1. ...`, `# 2. ...`).
- **No Duplication:** Keep one canonical owner for shared logic (contracts, hashing, route resolution, theme persistence, motion presets, UI primitives) rather than duplicating implementations across files or services.
- **Explicit Errors:** Return contextual errors in Rust/Go/Python and typed `ApiError`s in TypeScript; never silently swallow failures.
- **No Speculation (YAGNI):** Do not add unused config flags, interfaces, routes, or wrappers without an active caller.
- **Comments:** Explain *why* (invariants, browser/minifier quirks, constraints, edge cases), never *what* the code does. Delete commented-out code and step-number scaffolding. Keep docstrings concise on public APIs.

## 6. Mandatory Task Changelog (`not_comit/changelog/`)

- **Always Log Completed Work:** At the end of every task or feature an agent works on, it MUST create a markdown changelog file inside `not_comit/changelog/` (create the directory if it does not exist).
- **Filename Format:** Include the date, time, and feature worked on:
  `not_comit/changelog/YYYY-MM-DD_HH-MM_<feature-slug>.md` (e.g., `2027-01-01_02-09_rewrite-agents-and-design-md.md`).
- **Required Contents:** Every changelog file MUST include:
  1. **User Request (Verbatim):** The exact prompt/instructions the user gave, preserved as-is without paraphrasing.
  2. **What Was Done:** Summary of all changes made, including affected file paths and behaviors added/updated/removed.
  3. **How It Was Done:** Technical approach, key design decisions, and verification/test commands executed with their outcomes.

## 7. Git Commits & History

- Follow [`GIT_COMMIT_GUIDE.md`](GIT_COMMIT_GUIDE.md) whenever creating or rewriting commits (pre-commit tests/builds, secret/scratch/`frontend/.inspiration/`/`not_comit/` exclusions, Conventional Commits grouping, and matching `GIT_AUTHOR_DATE` / `GIT_COMMITTER_DATE` to `not_comit/changelog/` timestamps).

## 8. Glossary of Engineering Terms

Terms used in this document, defined once so every agent shares the same vocabulary.

### 8.1 Architecture & Data Flow
- **Local-first** — User data lives on the user's machine; remote services are enhancements, never requirements.
- **Polyglot architecture** — A system built from services in different languages, each matched to its job, so cross-service contracts must be language-neutral.
- **Service ownership** — Each service is the only component allowed to read/write its own data store and own its endpoints.
- **Contract (wire contract)** — The agreed shape of data exchanged between services (SQLite schema, Redis Streams event schema, REST API v1).
- **Shared contracts as single source of truth** — One canonical set of schema and API definitions that every service implements or generates against instead of redefining locally.
- **Redis Streams** — Redis' append-only log for durable, ordered, consumer-group message passing (distinct from fire-and-forget Pub/Sub).
- **Fire-and-continue event** — A published message where the producer does not wait for the consumer's result.
- **REST / HTTP + JSON** — Request-response communication over HTTP using JSON bodies.
- **BLAKE3** — Fast cryptographic hash function used for content identity and duplicate detection (faster than SHA-256).
- **Content hashing** — Identifying a file by the hash of its bytes rather than its path or timestamp.
- **Pending-deletion table** — A table of files missing from disk, held briefly so a rename/move can be matched before deletion is confirmed.
- **Filesystem watcher** — Subscribing to OS file-change notifications (`inotify`, `FSEvents`, `ReadDirectoryChangesW`) instead of polling.
- **Metadata extraction** — Pulling structured attributes (dimensions, duration, EXIF, document properties) from a file once and storing them in the index.
- **Thumbnail cache** — Generated previews stored on the filesystem and keyed so they can be regenerated.
- **Orchestration / scheduling** — Deciding what work should happen and dispatching it to workers, and deciding when queued or recurring work runs.
- **STT / TTS** — Speech-to-text and text-to-speech conversion.
- **Model provider abstraction** — A boundary hiding which LLM/embedding vendor sits behind a capability.
- **SQLite schema** — The embeddable single-file database schema owned by the shared contract.
- **LanceDB** — Embedded columnar vector database used for embedding storage and nearest-neighbour search.
- **Embedding** — Numeric vector representation of text used for semantic similarity.
- **Hybrid retrieval** — Combining lexical and vector search and merging the ranked results (e.g., BM25 + semantic search + reciprocal rank fusion).

### 8.2 Boundaries & Design Principles
- **Unidirectional boundaries** — Dependencies point one way only; a lower/shared layer never calls back up into a higher one.
- **Dependency inversion** — High-level code depends on interfaces it owns, with low-level adapters wired in at startup; not the same as dependency injection (how an object is supplied).
- **Consumer-owned interface** — The package that needs the behaviour defines the narrow interface, not the package that implements it.
- **Composition root** — The single startup place (e.g., `cmd/server/main.go`) that constructs concrete implementations and wires them together.
- **No language mixing / script leakage** — No embedding or shelling out to another language's code in a production package; keep code and scripts in their owning service or directory.
- **No global mutable state** — State is passed explicitly through injected instances/contexts rather than held in mutable module-level globals.
- **Canonical home** — The one directory or module allowed to own a piece of shared logic, referenced by everyone else.
- **Sub-modules over monoliths** — Many small, focused files/modules rather than one large file (file-size budget and separation of concerns).
- **Explicit error handling** — Errors are returned, checked, and wrapped with context, never silently swallowed.
- **Error wrapping with context** — Attaching what was being attempted to an error as it propagates upward (e.g., `fmt.Errorf("...: %w", err)`).
- **Result error** — The Rust idiom of returning `Result<T, E>` so failure is part of the function signature.
- **Error code and reason (`BatchResponse`)** — A structured per-item failure with a machine-readable `error_code` plus human-readable `error_reason`.
- **No backward-compatibility shims** — Delete deprecated paths and update all callers instead of keeping dead re-exports or legacy fields.
- **No duplication (DRY / Don't Repeat Yourself)** — Each piece of logic exists in exactly one canonical place.
- **YAGNI (You Aren't Gonna Need It)** — Do not add features, abstractions, or options without an active caller; distinct from KISS, which is about present simplicity.
- **Secrets hygiene** — Credentials stay out of source, logs, and git; they live in ignored `.env` files or env vars injected at runtime.
- **Unix epoch seconds vs RFC 3339** — Store integer epoch seconds in SQLite and use RFC 3339 UTC strings at the JSON boundary; both are timezone-unambiguous.

### 8.3 Code, Naming & Review
- **Domain-qualified name** — A name that includes its domain term so it is unambiguous out of context (e.g., `FileWatcher`, not `Watcher`).
- **Import shadowing** — A local module sharing a standard or third-party library's name, causing the wrong module to be imported.
- **Typed constants** — Named constants with explicit types instead of magic literals (`DefaultTimeout time.Duration = 5 * time.Second`).
- **Single level of abstraction** — A function only calls functions one level below itself, not a mix of high-level orchestration and low-level detail.
- **Cyclomatic complexity** — Count of independent paths through a function, used as a refactoring trigger (≤10 here).
- **Early return (guard clause)** — Exit immediately when a precondition fails instead of nesting the rest of the function inside `if` blocks.
- **Boolean flag argument** — A parameter that switches a function's behaviour by mode; usually a sign the function should be split.
- **Parameter count** — Number of arguments a function takes; a smell indicator above four (use a config/options object).
- **Comments explain why, not what** — Comments justify non-obvious decisions, constraints, or invariants instead of restating the code.
- **Docstring** — The documentation block attached to a function, class, or module that describes its contract.
- **Conventional Commits** — Commit messages shaped as `type(scope): summary` (e.g., `feat(watcher): ...`) for tooling and changelog generation.
- **Pre-commit check** — Automated lint/format/test gate that must pass before a commit lands.
- **Changelog** — Human-readable record of completed work under `not_comit/changelog/`.

### 8.4 Frontend & Tooling
- **Design tokens** — Named design values (colour, spacing, radius, type) that every component references instead of hard-coded literals.
- **Dual-theme isolation** — Light and dark theme values are scoped separately so one theme cannot leak into the other.
- **`prefers-reduced-motion` / `prefers-reduced-transparency`** — CSS media queries honouring the user's accessibility preferences to reduce animation or blur/translucency.
- **History-aware routing** — Routing kept in sync with browser history and back/forward navigation instead of only in-memory view state.
- **Cargo workspace** — A Cargo setup where multiple crates share one lockfile and build directory.
- **Vite** — Frontend dev server and bundler for the dashboard, proxying `/api` and `/healthz` to Go orchestration in dev.
- **pytest** — Python test runner used for the Retrieval service.
- **ruff** — Fast Python linter and formatter.
