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
    /// returned as the old location of a move/rename. Expired entries are left
    /// in the table so eviction stays exclusively in `expire`.
    pub fn resolve_appearance(
        &mut self,
        new_path: &Path,
        new_hash: &str,
        now: u64,
    ) -> Option<PathBuf> {
        let same_path_hash_match = self
            .entries
            .get(new_path)
            .filter(|entry| self.is_unexpired(entry, now))
            .map(|entry| entry.last_known_hash.as_deref() == Some(new_hash));
        if let Some(same_content) = same_path_hash_match {
            // Same path reappeared: clear its pending entry rather than reporting a self-move.
            self.entries.remove(new_path);
            if same_content {
                return None;
            }
        }

        let matched_old_path = self.find_move_candidate(new_path, new_hash, now)?;
        self.entries.remove(&matched_old_path);
        Some(matched_old_path)
    }

    fn is_unexpired(&self, entry: &PendingEntry, now: u64) -> bool {
        now.saturating_sub(entry.disappeared_at) <= self.ttl_secs
    }

    fn find_move_candidate(&self, new_path: &Path, new_hash: &str, now: u64) -> Option<PathBuf> {
        self.entries
            .iter()
            .filter(|(path, entry)| {
                path.as_path() != new_path
                    && self.is_unexpired(entry, now)
                    && entry.last_known_hash.as_deref() == Some(new_hash)
            })
            .min_by_key(|(path, entry)| (now.saturating_sub(entry.disappeared_at), path.as_path()))
            .map(|(path, _)| path.clone())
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
        assert_eq!(table.len(), 1);
        assert_eq!(table.expire(200), vec![PathBuf::from("/photos/old.jpg")]);
    }

    #[test]
    fn resolve_appearance_retains_expired_unrelated_entry_for_expire() {
        let mut table = PendingDeletionTable::new(5);
        table.hold("/photos/stale.jpg", Some("hash-stale".into()), 100);
        table.hold("/photos/fresh.jpg", Some("hash-fresh".into()), 105);

        let moved_from =
            table.resolve_appearance(Path::new("/photos/moved.jpg"), "hash-fresh", 107);

        assert_eq!(moved_from, Some(PathBuf::from("/photos/fresh.jpg")));
        assert_eq!(table.expire(107), vec![PathBuf::from("/photos/stale.jpg")]);
        assert!(table.is_empty());
    }

    #[test]
    fn resolve_appearance_breaks_equal_timestamp_ties_deterministically() {
        for _ in 0..16 {
            let mut table = PendingDeletionTable::new(5);
            table.hold("/photos/c.jpg", Some("hash-dup".into()), 100);
            table.hold("/photos/a.jpg", Some("hash-dup".into()), 100);
            table.hold("/photos/b.jpg", Some("hash-dup".into()), 100);

            let moved_from =
                table.resolve_appearance(Path::new("/photos/moved.jpg"), "hash-dup", 102);

            assert_eq!(moved_from, Some(PathBuf::from("/photos/a.jpg")));
        }
    }

    #[test]
    fn same_path_recreation_does_not_report_self_move() {
        let mut table = PendingDeletionTable::new(5);
        table.hold("/photos/same.jpg", Some("hash-a".into()), 100);

        let moved_from = table.resolve_appearance(Path::new("/photos/same.jpg"), "hash-a", 102);

        assert_eq!(moved_from, None);
        assert!(table.is_empty());
    }

    #[test]
    fn same_path_recreation_leaves_other_matching_path_held() {
        let mut table = PendingDeletionTable::new(5);
        table.hold("/photos/same.jpg", Some("hash-a".into()), 100);
        table.hold("/photos/other.jpg", Some("hash-a".into()), 100);

        let moved_from = table.resolve_appearance(Path::new("/photos/same.jpg"), "hash-a", 102);

        assert_eq!(moved_from, None);
        assert_eq!(table.len(), 1);
        assert_eq!(table.expire(106), vec![PathBuf::from("/photos/other.jpg")]);
    }
}
