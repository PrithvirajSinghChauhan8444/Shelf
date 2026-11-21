use std::path::PathBuf;
use std::time::Duration;

/// Runtime configuration for the file-monitoring service.
#[derive(Debug, Clone)]
pub struct WatcherConfig {
    /// Folders (or individual files) the user has allowed the service to watch.
    pub watched_paths: Vec<PathBuf>,
    /// How long a disappeared path is held before it is confirmed as deleted.
    pub pending_deletion_ttl: Duration,
    /// Window used to group a burst of filesystem events into one report.
    pub debounce_window: Duration,
}

impl WatcherConfig {
    pub fn new(watched_paths: Vec<PathBuf>) -> Self {
        Self {
            watched_paths,
            pending_deletion_ttl: Duration::from_secs(5),
            debounce_window: Duration::from_millis(500),
        }
    }
}

impl Default for WatcherConfig {
    fn default() -> Self {
        Self::new(Vec::new())
    }
}
