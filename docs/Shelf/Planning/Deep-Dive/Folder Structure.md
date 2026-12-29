
# TREE

***Project-root/***
***├── services/***
***│   ├── file-monitoring/***
***│   ├── metadata-and-thumbnails/***
***│   ├── orchestration/***
***│   └── retrieval-and-generation/***
***├── client/***
***│   └── dashboard/***
***├── shared/***
***│   ├── data-contracts/***
***│   └── docs/***
***├── data/***
***└── scripts/***

# DESCRIPTION

## **services/**

*file-monitoring* — notices file and folder changes, and keeps a stable identity for each file across renames or moves.

- watching: the filesystem event listening loop.
- identity: content-hash based identity tracking.
- change-detection: scheduled hash comparison to flag files needing reprocessing.
- event-publishing: writes raw facts to SQLite and pushes events to Redis Streams.

*metadata-and-thumbnails* — pulls file info and visual previews.

- extraction: per-file-type metadata extraction.
- thumbnail-generation: creates thumbnails for photos, documents, video, and audio.
- duplicate-detection: flags duplicate content via hash comparison.
- cache-management: manages the filesystem thumbnail cache and its SQLite pointers.

*orchestration* — owns the API, decides what raw events mean, and coordinates the pipeline.

- api: REST endpoints for the dashboard (and a future phone client).
- event-consumption: Redis Streams consumers that interpret Rust's raw events.
- job-dispatch: hands work off to the AI pipeline and tracks job state.
- scheduling: batch reprocessing schedule logic (e.g. ~5x/day).

*retrieval-and-generation* — answers questions about your files.

- embedding: provider-agnostic embedding generation.
- retrieval: hybrid LanceDB and SQLite FTS5 search.
- generation: produces answers from retrieved context.
- curation: summarizes or curates across multiple files.
- voice: voice search input and voice answer output.
- providers: GPU, CPU, and API backend implementations behind a common interface.

**client/**

dashboard — PC web dashboard (TypeScript + React, Vite).

- search: search bar, results, voice search UI.
- file-browser: Jellyfin-style browsing view.
- file-details: single-file info panel.
- curation-view: multi-file summary/curation display.
- trash: trash and recovery UI.
- shared-components: reusable UI pieces.
- api-client: talks to orchestration's REST API.

**shared/**

data-contracts — agreements every service codes against.

- sqlite-schema: table definitions and migrations.
- event-schema: Redis Streams event payload definitions.
- api-contract: REST request/response shapes.

docs — planning and decision history.

- architecture-decisions: locked-in decisions and the reasoning behind them.
- planning-notes: notes synced from Obsidian.

**data/** — actual runtime data (gitignored).

- sqlite: the metadata database file.
- lancedb: the vector store.
- thumbnail-cache: generated thumbnails.

**scripts/** — local dev tooling.

- dev-bootstrap: spins up all services for local development.
- service-orchestration: starts, stops, and manages services together.