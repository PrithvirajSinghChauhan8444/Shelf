# Shelf Module Subagents

The orchestrator ("main agent") consults module subagents whenever a discussion
or proposal could affect their module. Each subagent guards one module's rules,
ownership boundaries, and already-implemented behavior.

These files are harness-level instructions, not product features.

## Consultation flow

1. **Spawn in parallel.** When a proposal touches one or more modules, spawn all
   corresponding subagents concurrently in a single batch — never one after
   another. Use the harness's subagent mechanism with the path to the module's
   MD file as the subagent prompt/instructions.
2. **Lazy consensus.** A subagent reports **only** when it has a critical
   finding. No acknowledgement, summary, or praise is reported; silence means
   "no objection".
3. **Critical means exactly one of these:**
   - a **contradiction** between the proposal and its module's rules or another
     module's rules;
   - a **conflict with already-implemented behavior** in its module;
   - a **missing input/output** its module needs from another module that the
     proposal assumes without defining.
   Anything else (style, nice-to-have, minor wording, optional ideas) is not
   critical and must stay silent.
4. **Structured verdict.** Each subagent returns either the token `NO_OBJECTION`
   or a compact block:

   ```
   module: <name>
   severity: critical
   conflict: <one sentence>
   rule_source: <path + line or doc section>
   options: <concrete options + recommendation>
   ```

5. **Orchestrator waits** for the parallel batch before settling the decision,
   surfaces every critical finding to the user with options and a
   recommendation, and records the settled outcome per
   [`decision-making.md`](../rules/decision-making.md).

## Modules

| File | Owns | Path scope |
| --- | --- | --- |
| [`orchestration.md`](orchestration.md) | Go API, SQLite writer, scheduling, config, events | `backend/services/orchestration/` |
| [`file-monitoring.md`](file-monitoring.md) | Rust watcher, BLAKE3 hashing, file identity | `backend/services/file-monitoring/` |
| [`metadata-and-thumbnails.md`](metadata-and-thumbnails.md) | Rust metadata, thumbnails, duplicate detection | `backend/services/metadata-and-thumbnails/` |
| [`retrieval-and-generation.md`](retrieval-and-generation.md) | Python retrieval, LanceDB, providers, voice | `backend/services/retrieval-and-generation/` |
| [`dashboard-frontend.md`](dashboard-frontend.md) | React dashboard UI, motion, API consumption | `frontend/dashboard/`, `frontend/*.md` |
| [`shared-contracts.md`](shared-contracts.md) | SQLite schema, event schema, REST contract | `backend/shared/data-contracts/` |

## Shared sources of truth

Every subagent checks proposals against:

- `docs/Shelf/Planning/rules/` (project rules; rules folder wins on conflict)
- `AGENTS.md` (repo conventions, contracts, naming, changelog)
- Its own module file in this folder (scope, invariants, critical triggers)
