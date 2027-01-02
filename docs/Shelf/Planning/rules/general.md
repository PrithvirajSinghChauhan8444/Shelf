# General Rules

Applies to every decision, document, and implementation in Shelf.

1. **No features without real value.** We do not create a feature just because it is possible or easy. It must add real value to the application; otherwise it waits. (YAGNI — You Aren't Gonna Need It.)

2. **The backend defines the frontend, not the reverse.** The current frontend dashboard is only a demo built so work can stay focused on the backend until it is finished. Frontend logic, UI copy, or demo screens must never influence backend decisions. Backend design derives how the frontend works.
   - Because the frontend is shaped to the backend, UI-level optimizations belong in the frontend rather than being rebuilt as backend machinery: input debouncing (e.g. search-as-you-type), request cancellation, batching/pagination or lazy loading, optimistic UI, etc. The backend still enforces correctness, validation, and explicit error codes — but should not duplicate optimizations the shaped frontend can carry.

3. **Use established technologies.** Prefer standard, proven mechanisms over reinventing them for fun — e.g. atomic temp-file + rename for config writes, `notify`/inotify for file watching, `robfig/cron` for scheduling, Tantivy-backed LanceDB FTS, standard libraries and maintained crates/adapters. Do not hand-roll what already exists.

4. **No overengineering.** Implement only what is asked or needed for the current working application. No speculative abstractions, phase gates, or extra machinery beyond the agreed mechanism.

5. **No fallbacks, no hidden decisions.** Every failure and state transition is explicit: return an error code instead of silently falling back or downgrading. Every decision and configuration state must be visible (status/error payloads), never hidden.
   - **No silent truncation or silent skipping** — large documents are streamed/indexed, not dropped by size; only real resource failures report per-item errors, or explicit user-configured budgets limit work.

6. **Secrets only in `env` / `.env`** (Python service). Never store secrets in SQLite, config responses, logs, or API payloads. The API may expose only `configured: true/false`.

7. **Deferred / out of current scope** (until explicitly revisited):
   - Folder-level AI privacy/exclusion scopes (`local` / `cloud_allowed` / `excluded`); folder exclusion can be implemented later.
   - Frontend-driven requirements.
   - Cloud secrets-manager integrations (optional adapter later).
   - Voice, folder exclusion, token budgets, and fallback chains are not part of the first working build unless promoted by a real need.
