//! `file-monitoring` watches user-configured folders, maintains content-hash
//! identity across renames/moves, and publishes raw filesystem facts to the
//! orchestrator over Redis Streams.
//!
//! The watcher never executes actions of its own — it observes and reports.

pub mod config;
pub mod events;
pub mod hash;
pub mod pending_deletion;
pub mod watcher;

pub use config::WatcherConfig;
pub use events::{EventKind, FileEvent};
pub use watcher::reconcile_new_files;
