//! `metadata-and-thumbnails` extracts metadata, generates visual previews,
//! flags duplicates, and owns the filesystem thumbnail cache.
//!
//! It runs on demand when commanded by the Go orchestrator, never on its own.

pub mod cache;
pub mod contracts;
pub mod duplicates;
pub mod metadata;
pub mod thumbnail;

pub use cache::{CacheDecision, InvalidHashError, ThumbnailCache};
pub use contracts::{BatchResponse, FileResult};
pub use metadata::{extract_basic, ExtractedMetadata};
pub use thumbnail::{FileType, ThumbnailRequest};
