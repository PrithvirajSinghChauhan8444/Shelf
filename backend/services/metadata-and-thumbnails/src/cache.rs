use std::path::{Path, PathBuf};

/// Decision for a thumbnail request before any decoding work happens.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CacheDecision {
    /// No thumbnail on record for this hash — generate it.
    Generate,
    /// A thumbnail exists for a different hash — replace the stale cache file.
    Regenerate,
    /// A thumbnail already exists for this exact hash — skip work.
    AlreadyCurrent,
}

/// Pointer into the filesystem thumbnail cache.
///
/// Cache files are sharded by the first two characters of the content hash so
/// no single directory grows unbounded.
#[derive(Debug, Clone)]
pub struct ThumbnailCache {
    root: PathBuf,
}

impl ThumbnailCache {
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn path_for(&self, content_hash: &str) -> PathBuf {
        let shard = content_hash.get(..2).unwrap_or(content_hash);
        self.root
            .join(shard)
            .join(format!("{content_hash}.webp"))
    }

    pub fn exists_for(&self, content_hash: &str) -> bool {
        self.path_for(content_hash).exists()
    }

    /// Decide whether a request needs generation based on the hash recorded
    /// in SQLite for this file versus the requested content hash.
    pub fn decide(
        &self,
        requested_hash: &str,
        recorded_thumbnail_hash: Option<&str>,
    ) -> CacheDecision {
        match recorded_thumbnail_hash {
            Some(recorded) if recorded == requested_hash && self.exists_for(requested_hash) => {
                CacheDecision::AlreadyCurrent
            }
            Some(_) => CacheDecision::Regenerate,
            None if self.exists_for(requested_hash) => CacheDecision::AlreadyCurrent,
            None => CacheDecision::Generate,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn path_is_sharded_by_hash_prefix() {
        let cache = ThumbnailCache::new("/tmp/thumbs");
        assert_eq!(
            cache.path_for("abcdef1234"),
            PathBuf::from("/tmp/thumbs/ab/abcdef1234.webp")
        );
    }

    #[test]
    fn decide_generates_when_nothing_recorded() {
        let cache = ThumbnailCache::new("/tmp/does-not-exist-thumb-cache");
        assert_eq!(cache.decide("abc123", None), CacheDecision::Generate);
    }

    #[test]
    fn decide_regenerates_when_hash_differs() {
        let cache = ThumbnailCache::new("/tmp/does-not-exist-thumb-cache");
        assert_eq!(
            cache.decide("new-hash", Some("old-hash")),
            CacheDecision::Regenerate
        );
    }
}
