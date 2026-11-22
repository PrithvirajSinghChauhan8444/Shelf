use std::collections::BTreeMap;

/// Group entries by identical content hash, returning only hashes that map to
/// more than one path.
pub fn group_duplicates(entries: &[(String, String)]) -> BTreeMap<String, Vec<String>> {
    let mut by_hash: BTreeMap<String, Vec<String>> = BTreeMap::new();
    for (path, hash) in entries {
        by_hash
            .entry(hash.clone())
            .or_default()
            .push(path.clone());
    }
    by_hash.retain(|_, paths| paths.len() > 1);
    by_hash
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_only_duplicate_groups() {
        let entries = vec![
            ("/a.jpg".to_string(), "h1".to_string()),
            ("/b.jpg".to_string(), "h1".to_string()),
            ("/c.jpg".to_string(), "h2".to_string()),
        ];

        let duplicates = group_duplicates(&entries);

        assert_eq!(duplicates.len(), 1);
        assert_eq!(
            duplicates.get("h1").unwrap(),
            &vec!["/a.jpg".to_string(), "/b.jpg".to_string()]
        );
    }
}
