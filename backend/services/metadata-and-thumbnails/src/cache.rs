use std::fmt;
use std::path::{Path, PathBuf};

const BLAKE3_HEX_LEN: usize = 64;

/// Returned when a content hash is not a 64-character lowercase ASCII hex BLAKE3 digest.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvalidHashError {
    hash: String,
}

impl InvalidHashError {
    pub fn new(hash: impl Into<String>) -> Self {
        Self { hash: hash.into() }
    }
}

impl fmt::Display for InvalidHashError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            formatter,
            "invalid BLAKE3 content hash {:?}: expected {BLAKE3_HEX_LEN} lowercase ASCII hex characters",
            self.hash
        )
    }
}

impl std::error::Error for InvalidHashError {}

fn validate_content_hash(content_hash: &str) -> Result<(), InvalidHashError> {
    let is_valid = content_hash.len() == BLAKE3_HEX_LEN
        && content_hash
            .bytes()
            .all(|byte| matches!(byte, b'0'..=b'9' | b'a'..=b'f'));
    if is_valid {
        Ok(())
    } else {
        Err(InvalidHashError::new(content_hash))
    }
}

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

    pub fn path_for(&self, content_hash: &str) -> Result<PathBuf, InvalidHashError> {
        validate_content_hash(content_hash)?;
        // Validated as 64 lowercase ASCII hex bytes, so byte index 2 is always a UTF-8 boundary.
        let shard = &content_hash[..2];
        Ok(self.root.join(shard).join(format!("{content_hash}.webp")))
    }

    pub fn exists_for(&self, content_hash: &str) -> Result<bool, InvalidHashError> {
        Ok(self.path_for(content_hash)?.exists())
    }

    /// Decide whether a request needs generation based on the hash recorded
    /// in SQLite for this file versus the requested content hash.
    pub fn decide(
        &self,
        requested_hash: &str,
        recorded_thumbnail_hash: Option<&str>,
    ) -> Result<CacheDecision, InvalidHashError> {
        let cached = self.exists_for(requested_hash)?;
        let decision = match recorded_thumbnail_hash {
            Some(recorded) if recorded == requested_hash && cached => CacheDecision::AlreadyCurrent,
            Some(_) => CacheDecision::Regenerate,
            None if cached => CacheDecision::AlreadyCurrent,
            None => CacheDecision::Generate,
        };
        Ok(decision)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_hash(prefix: &str, fill: char) -> String {
        let remaining = BLAKE3_HEX_LEN - prefix.len();
        format!("{prefix}{}", fill.to_string().repeat(remaining))
    }

    #[test]
    fn path_is_sharded_by_hash_prefix() {
        let cache = ThumbnailCache::new("/tmp/thumbs");
        let hash = sample_hash("ab", '0');
        assert_eq!(
            cache.path_for(&hash),
            Ok(PathBuf::from(format!("/tmp/thumbs/ab/{hash}.webp")))
        );
    }

    #[test]
    fn rejects_path_traversal_hashes() {
        let cache = ThumbnailCache::new("/tmp/thumbs");
        let padded_traversal = format!("../{}", "a".repeat(BLAKE3_HEX_LEN - 3));
        for bad_hash in ["../etc/passwd", "/etc/passwd", padded_traversal.as_str()] {
            assert!(cache.path_for(bad_hash).is_err(), "expected rejection for {bad_hash:?}");
        }
    }

    #[test]
    fn rejects_uppercase_short_and_long_hashes() {
        let cache = ThumbnailCache::new("/tmp/thumbs");
        let uppercase = sample_hash("AB", '0');
        let long_hash = "a".repeat(BLAKE3_HEX_LEN + 1);
        for bad_hash in [uppercase.as_str(), "abcdef1234", "", long_hash.as_str()] {
            assert!(cache.path_for(bad_hash).is_err(), "expected rejection for {bad_hash:?}");
        }
    }

    #[test]
    fn rejects_multibyte_utf8_hashes() {
        let cache = ThumbnailCache::new("/tmp/thumbs");
        // Byte length is 64, and 'é' straddles byte index 2 in the second sample.
        let all_multibyte = "é".repeat(BLAKE3_HEX_LEN / 2);
        let straddling_shard = format!("aé{}", "0".repeat(BLAKE3_HEX_LEN - 3));
        for bad_hash in [all_multibyte.as_str(), straddling_shard.as_str()] {
            assert_eq!(bad_hash.len(), BLAKE3_HEX_LEN);
            assert!(cache.path_for(bad_hash).is_err(), "expected rejection for {bad_hash:?}");
        }
    }

    #[test]
    fn exists_for_and_decide_propagate_invalid_hash() {
        let cache = ThumbnailCache::new("/tmp/does-not-exist-thumb-cache");
        assert!(cache.exists_for("not-a-hash").is_err());
        assert!(cache.decide("not-a-hash", None).is_err());
        assert!(cache.decide("not-a-hash", Some("old-hash")).is_err());
    }

    #[test]
    fn decide_generates_when_nothing_recorded() {
        let cache = ThumbnailCache::new("/tmp/does-not-exist-thumb-cache");
        let hash = sample_hash("abc123", '0');
        assert_eq!(cache.decide(&hash, None), Ok(CacheDecision::Generate));
    }

    #[test]
    fn decide_regenerates_when_hash_differs() {
        let cache = ThumbnailCache::new("/tmp/does-not-exist-thumb-cache");
        let new_hash = sample_hash("a", '1');
        let old_hash = sample_hash("b", '2');
        assert_eq!(
            cache.decide(&new_hash, Some(&old_hash)),
            Ok(CacheDecision::Regenerate)
        );
    }
}
