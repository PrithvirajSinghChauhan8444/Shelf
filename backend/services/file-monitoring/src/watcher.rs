use crate::events::{now_unix, EventKind, FileEvent};
use crate::hash::hash_file;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// Walk the watched roots once and report every file currently present.
///
/// This is the first building block of reconciliation mode. The full version
/// will consult SQLite's known-file state and use a cheap `(mtime, size)`
/// pre-check before hashing (see Detailed Feature.md).
pub fn reconcile_new_files(roots: &[PathBuf]) -> io::Result<Vec<FileEvent>> {
    let mut events = Vec::new();
    let observed_at = now_unix();

    for root in roots {
        walk_root(root, observed_at, &mut events)?;
    }

    events.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(events)
}

fn walk_root(root: &Path, observed_at: u64, events: &mut Vec<FileEvent>) -> io::Result<()> {
    let metadata = fs::symlink_metadata(root)?;
    // Skip symlinks instead of following them so cyclic links cannot recurse indefinitely.
    if metadata.file_type().is_symlink() {
        return Ok(());
    }
    if metadata.is_file() {
        let content_hash = hash_file(root)?;
        events.push(build_new_file_event(root, content_hash, observed_at));
        return Ok(());
    }
    if metadata.is_dir() {
        for child_path in read_sorted_children(root)? {
            walk_entry(&child_path, observed_at, events);
        }
    }
    Ok(())
}

fn walk_entry(path: &Path, observed_at: u64, events: &mut Vec<FileEvent>) {
    let metadata = match fs::symlink_metadata(path) {
        Ok(meta) => meta,
        Err(error) => {
            eprintln!("file-monitoring: skipping {}: {error}", path.display());
            return;
        }
    };
    if metadata.file_type().is_symlink() {
        return;
    }
    if metadata.is_file() {
        record_file(path, observed_at, events);
        return;
    }
    if metadata.is_dir() {
        walk_dir(path, observed_at, events);
    }
}

fn walk_dir(dir: &Path, observed_at: u64, events: &mut Vec<FileEvent>) {
    let children = match read_sorted_children(dir) {
        Ok(paths) => paths,
        Err(error) => {
            eprintln!(
                "file-monitoring: skipping unreadable directory {}: {error}",
                dir.display()
            );
            return;
        }
    };
    for child_path in children {
        walk_entry(&child_path, observed_at, events);
    }
}

fn read_sorted_children(dir: &Path) -> io::Result<Vec<PathBuf>> {
    let mut children = Vec::new();
    for dir_entry in fs::read_dir(dir)? {
        match dir_entry {
            Ok(entry) => children.push(entry.path()),
            Err(error) => eprintln!(
                "file-monitoring: skipping unreadable entry in {}: {error}",
                dir.display()
            ),
        }
    }
    children.sort();
    Ok(children)
}

fn record_file(path: &Path, observed_at: u64, events: &mut Vec<FileEvent>) {
    match hash_file(path) {
        Ok(content_hash) => events.push(build_new_file_event(path, content_hash, observed_at)),
        Err(error) => eprintln!(
            "file-monitoring: skipping unreadable file {}: {error}",
            path.display()
        ),
    }
}

fn build_new_file_event(path: &Path, content_hash: String, observed_at: u64) -> FileEvent {
    FileEvent {
        kind: EventKind::NewFile,
        path: path.to_path_buf(),
        old_path: None,
        content_hash: Some(content_hash),
        observed_at,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(label: &str) -> PathBuf {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("file-monitoring-{label}-{unique}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn reconcile_reports_nested_files_sorted_by_path() {
        let root = temp_dir("reconcile");
        fs::create_dir_all(root.join("nested")).unwrap();
        fs::write(root.join("b.txt"), b"b").unwrap();
        fs::write(root.join("nested/a.txt"), b"a").unwrap();

        let events = reconcile_new_files(&[root.clone()]).unwrap();
        let relative: Vec<_> = events
            .iter()
            .map(|event| {
                (
                    event.kind,
                    event.path.strip_prefix(&root).unwrap().to_path_buf(),
                )
            })
            .collect();

        assert_eq!(
            relative,
            vec![
                (EventKind::NewFile, PathBuf::from("b.txt")),
                (EventKind::NewFile, PathBuf::from("nested/a.txt")),
            ]
        );
        assert!(events.iter().all(|event| event.content_hash.is_some()));

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn reconcile_returns_error_for_missing_root() {
        let missing = std::env::temp_dir().join("file-monitoring-does-not-exist-987654321");
        let outcome = reconcile_new_files(&[missing]);

        assert!(outcome.is_err());
    }

    #[test]
    fn reconcile_assigns_single_observed_timestamp() {
        let root = temp_dir("timestamp");
        fs::write(root.join("first.txt"), b"1").unwrap();
        fs::write(root.join("second.txt"), b"2").unwrap();

        let events = reconcile_new_files(&[root.clone()]).unwrap();

        assert_eq!(events.len(), 2);
        assert_eq!(events[0].observed_at, events[1].observed_at);

        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn reconcile_skips_cyclic_symlink_without_recursing() {
        let root = temp_dir("cyclic-symlink");
        fs::write(root.join("valid.txt"), b"ok").unwrap();
        std::os::unix::fs::symlink(&root, root.join("loop-to-root")).unwrap();

        let events = reconcile_new_files(&[root.clone()]).unwrap();
        let relative: Vec<_> = events
            .iter()
            .map(|event| event.path.strip_prefix(&root).unwrap().to_path_buf())
            .collect();

        assert_eq!(relative, vec![PathBuf::from("valid.txt")]);

        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn reconcile_skips_broken_symlink_without_aborting_siblings() {
        let root = temp_dir("broken-symlink");
        fs::write(root.join("keep.txt"), b"keep").unwrap();
        std::os::unix::fs::symlink(root.join("missing-target"), root.join("dangling")).unwrap();

        let events = reconcile_new_files(&[root.clone()]).unwrap();
        let relative: Vec<_> = events
            .iter()
            .map(|event| event.path.strip_prefix(&root).unwrap().to_path_buf())
            .collect();

        assert_eq!(relative, vec![PathBuf::from("keep.txt")]);

        fs::remove_dir_all(root).unwrap();
    }
}
