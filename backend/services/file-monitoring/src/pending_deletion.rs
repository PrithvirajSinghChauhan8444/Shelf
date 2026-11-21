use std::collections::HashMap;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone)]
struct PendingEntry {
    disappeared_at: u64,
    last_known_hash: Option<String>,
}

/// Holds paths that disappeared recently so a matching file appearance
/// within the TTL window can be reported as a move/rename instead of a
/// delete + create pair.
#[derive(Debug, Default)]
pub struct PendingDeletionTable {
    ttl_secs: u64,
    entries: HashMap<PathBuf, PendingEntry>,
}

impl PendingDeletionTable {
    pub fn new(ttl_secs: u64) -> Self {
        Self {
            ttl_secs,
            entries: HashMap::new(),
        }
    }

    /// Record that `path` disappeared at `now` (unix seconds).
    pub fn hold(
        &mut self,
        path: impl Into<PathBuf>,
        last_known_hash: Option<String>,
        now: u64,
    ) {
        self.entries.insert(
            path.into(),
            PendingEntry {
                disappeared_at: now,
                last_known_hash,
            },
        );
    }

    /// A new file appeared at `new_path` with `new_hash`.
    ///
    /// If it matches an unexpired held path by content hash, the held path is
    /// returned as the old location of a move/rename.
    pub fn resolve_appearance(
        &mut self,
        new_path: &Path,
        new_hash: &str,
        now: u64,
    ) -> Option<PathBuf> {
        self.expire(now);

        let matched_old_path = self
            .entries
            .iter()
            .filter(|(_, entry)| entry.last_known_hash.as_deref() == Some(new_hash))
            .min_by_key(|(_, entry)| now.saturating_sub(entry.disappeared_at))
            .map(|(path, _)| path.clone())?;

        self.entries.remove(&matched_old_path);
        let _ = new_path;
        Some(matched_old_path)
    }

    /// Drop expired entries and return the paths whose deletions are now
    /// confirmed.
    pub fn expire(&mut self, now: u64) -> Vec<PathBuf> {
        let ttl = self.ttl_secs;
        let mut confirmed = Vec::new();
        self.entries.retain(|path, entry| {
            let age = now.saturating_sub(entry.disappeared_at);
            if age > ttl {
                confirmed.push(path.clone());
                false
            } else {
                true
            }
        });
        confirmed.sort();
        confirmed
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matching_hash_within_ttl_resolves_as_move() {
        let mut table = PendingDeletionTable::new(5);
        table.hold("/photos/old.jpg", Some("hash-a".into()), 100);

        let old = table.resolve_appearance(Path::new("/photos/new.jpg"), "hash-a", 103);

        assert_eq!(old, Some(PathBuf::from("/photos/old.jpg")));
        assert!(table.is_empty());
    }

    #[test]
    fn different_hash_does_not_resolve() {
        let mut table = PendingDeletionTable::new(5);
        table.hold("/photos/old.jpg", Some("hash-a".into()), 100);

        let resolved = table.resolve_appearance(Path::new("/photos/new.jpg"), "hash-b", 102);

        assert_eq!(resolved, None);
        assert_eq!(table.len(), 1);
    }

    #[test]
    fn expired_entry_is_confirmed_deleted() {
        let mut table = PendingDeletionTable::new(5);
        table.hold("/photos/gone.jpg", Some("hash-a".into()), 100);

        let expired = table.expire(106);

        assert_eq!(expired, vec![PathBuf::from("/photos/gone.jpg")]);
        assert!(table.is_empty());
    }

    #[test]
    fn expired_entry_cannot_be_matched_by_late_appearance() {
        let mut table = PendingDeletionTable::new(5);
        table.hold("/photos/old.jpg", Some("hash-a".into()), 100);

        let resolved = table.resolve_appearance(Path::new("/photos/new.jpg"), "hash-a", 200);

        assert_eq!(resolved, None);
        assert!(table.is_empty());
    }
}
