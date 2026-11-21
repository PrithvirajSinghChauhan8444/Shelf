use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

/// The four raw facts the watcher reports to the orchestrator.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EventKind {
    NewFile,
    MovedFile,
    UpdatedFile,
    DeletedFile,
}

/// A single observed filesystem event.
///
/// Fields mirror the `file.events` Redis Streams contract in
/// `backend/shared/data-contracts/events/events.schema.json`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FileEvent {
    pub kind: EventKind,
    pub path: PathBuf,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub old_path: Option<PathBuf>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub content_hash: Option<String>,
    /// Unix timestamp in seconds when the watcher observed the event.
    pub observed_at: u64,
}

impl FileEvent {
    pub fn new(kind: EventKind, path: impl Into<PathBuf>, content_hash: Option<String>) -> Self {
        Self {
            kind,
            path: path.into(),
            old_path: None,
            content_hash,
            observed_at: now_unix(),
        }
    }

    pub fn moved(
        old_path: impl Into<PathBuf>,
        new_path: impl Into<PathBuf>,
        content_hash: Option<String>,
    ) -> Self {
        Self {
            kind: EventKind::MovedFile,
            path: new_path.into(),
            old_path: Some(old_path.into()),
            content_hash,
            observed_at: now_unix(),
        }
    }

    pub fn with_observed_at(mut self, observed_at: u64) -> Self {
        self.observed_at = observed_at;
        self
    }
}

pub fn now_unix() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moved_event_serializes_old_and_new_paths() {
        let event = FileEvent::moved("/photos/a.jpg", "/photos/b.jpg", Some("abc".into()))
            .with_observed_at(1_700_000_000);
        let json = serde_json::to_value(&event).unwrap();

        assert_eq!(json["kind"], "moved_file");
        assert_eq!(json["path"], "/photos/b.jpg");
        assert_eq!(json["old_path"], "/photos/a.jpg");
        assert_eq!(json["content_hash"], "abc");
        assert_eq!(json["observed_at"], 1_700_000_000u64);
    }

    #[test]
    fn new_event_omits_absent_optional_fields() {
        let event = FileEvent::new(EventKind::NewFile, "/docs/report.pdf", None);
        let json = serde_json::to_value(&event).unwrap();

        assert!(json.get("old_path").is_none());
        assert!(json.get("content_hash").is_none());
        assert_eq!(json["kind"], "new_file");
    }
}
