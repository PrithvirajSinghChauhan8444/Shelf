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
        walk(root, &mut events)?;
    }

    events.sort_by(|a, b| a.path.cmp(&b.path));
    for event in &mut events {
        event.observed_at = observed_at;
    }
    Ok(events)
}

fn walk(path: &Path, events: &mut Vec<FileEvent>) -> io::Result<()> {
    let metadata = fs::metadata(path)?;
    if metadata.is_file() {
        let content_hash = hash_file(path)?;
        events.push(FileEvent::new(
            EventKind::NewFile,
            path.to_path_buf(),
            Some(content_hash),
        ));
        return Ok(());
    }

    if metadata.is_dir() {
        let mut children = fs::read_dir(path)?.collect::<Result<Vec<_>, _>>()?;
        children.sort_by_key(|entry| entry.path());
        for child in children {
            walk(&child.path(), events)?;
        }
    }

    Ok(())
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
}
