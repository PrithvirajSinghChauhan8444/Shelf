-- Local Photos — SQLite metadata schema (initial scaffold)
-- Stores file identity, metadata, thumbnails, tags, albums, trash, and job state.
-- Vector embeddings live in LanceDB; this database holds metadata + FTS5 text.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- Schema version tracking for future migrations.
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     INTEGER PRIMARY KEY,
    applied_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

-- One row per known file. `status` tracks disappearance/trash rather than hard deletes.
CREATE TABLE IF NOT EXISTS files (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    path                    TEXT NOT NULL UNIQUE,
    content_hash            TEXT NOT NULL,
    size_bytes              INTEGER NOT NULL DEFAULT 0,
    mtime_unix              INTEGER,
    file_type               TEXT NOT NULL DEFAULT 'other'
                            CHECK (file_type IN ('image', 'video', 'document', 'audio', 'other')),
    status                  TEXT NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'missing', 'trashed')),
    thumbnail_path          TEXT,
    thumbnail_hash          TEXT,
    thumbnail_generated_at  INTEGER,
    metadata_extracted_at   INTEGER,
    embedded_at             INTEGER,
    created_at              INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at              INTEGER NOT NULL DEFAULT (unixepoch()),
    deleted_at              INTEGER
);

CREATE INDEX IF NOT EXISTS idx_files_content_hash ON files (content_hash);
CREATE INDEX IF NOT EXISTS idx_files_file_type ON files (file_type);
CREATE INDEX IF NOT EXISTS idx_files_status ON files (status);

-- Type-specific extracted metadata (EXIF, media info, document fields, ...).
CREATE TABLE IF NOT EXISTS file_metadata (
    file_id  INTEGER NOT NULL REFERENCES files (id) ON DELETE CASCADE,
    key      TEXT NOT NULL,
    value    TEXT,
    PRIMARY KEY (file_id, key)
);

-- Files that disappeared and are held briefly to detect rename/move vs delete.
CREATE TABLE IF NOT EXISTS pending_deletions (
    path              TEXT PRIMARY KEY,
    last_known_hash   TEXT,
    disappeared_at    INTEGER NOT NULL
);

-- Audit log of file modifications observed by the watcher.
CREATE TABLE IF NOT EXISTS watcher_activity (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type   TEXT NOT NULL
                 CHECK (event_type IN ('new_file', 'moved_file', 'updated_file', 'deleted_file')),
    path         TEXT NOT NULL,
    old_path     TEXT,
    content_hash TEXT,
    observed_at  INTEGER NOT NULL,
    recorded_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_watcher_activity_path ON watcher_activity (path);

CREATE TABLE IF NOT EXISTS tags (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL UNIQUE,
    source      TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai')),
    created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS file_tags (
    file_id  INTEGER NOT NULL REFERENCES files (id) ON DELETE CASCADE,
    tag_id   INTEGER NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    PRIMARY KEY (file_id, tag_id)
);

CREATE TABLE IF NOT EXISTS favorites (
    file_id    INTEGER PRIMARY KEY REFERENCES files (id) ON DELETE CASCADE,
    pinned_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS albums (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS album_files (
    album_id  INTEGER NOT NULL REFERENCES albums (id) ON DELETE CASCADE,
    file_id   INTEGER NOT NULL REFERENCES files (id) ON DELETE CASCADE,
    added_at  INTEGER NOT NULL DEFAULT (unixepoch()),
    PRIMARY KEY (album_id, file_id)
);

-- Trash/recovery: a file is moved here before any hard delete.
CREATE TABLE IF NOT EXISTS trash (
    file_id        INTEGER PRIMARY KEY REFERENCES files (id) ON DELETE CASCADE,
    original_path  TEXT NOT NULL,
    trashed_at     INTEGER NOT NULL DEFAULT (unixepoch()),
    restore_after  INTEGER
);

-- Work dispatched by the orchestrator to worker services.
CREATE TABLE IF NOT EXISTS jobs (
    id            TEXT PRIMARY KEY,
    kind          TEXT NOT NULL
                  CHECK (kind IN ('thumbnail', 'metadata', 'embedding', 'duplicate_scan')),
    file_id       INTEGER REFERENCES files (id) ON DELETE SET NULL,
    file_path     TEXT NOT NULL,
    content_hash  TEXT,
    status        TEXT NOT NULL DEFAULT 'queued'
                  CHECK (status IN ('queued', 'running', 'succeeded', 'failed')),
    attempts      INTEGER NOT NULL DEFAULT 0,
    error         TEXT,
    created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at    INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs (status);
CREATE INDEX IF NOT EXISTS idx_jobs_file_path ON jobs (file_path);

-- Full-text search over extracted text (hybrid retrieval combines this with LanceDB vectors).
CREATE VIRTUAL TABLE IF NOT EXISTS files_fts USING fts5 (
    path,
    content,
    content='',
    tokenize='unicode61'
);
