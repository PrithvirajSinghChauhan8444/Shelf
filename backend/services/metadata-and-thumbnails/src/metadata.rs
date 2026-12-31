use crate::thumbnail::{normalized_extension, FileType};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::io;
use std::path::Path;
use std::time::UNIX_EPOCH;

/// Basic filesystem-level metadata plus a type-specific `details` object.
///
/// Type-specific extractors (EXIF for images, duration/codec for audio/video,
/// page count/author for documents) populate `details` in later milestones.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExtractedMetadata {
    pub file_path: String,
    pub file_type: FileType,
    pub size_bytes: u64,
    pub modified_unix: Option<u64>,
    pub extension: Option<String>,
    pub details: Value,
}

/// Extract basic metadata that is always available from the filesystem.
pub fn extract_basic(path: &Path) -> io::Result<ExtractedMetadata> {
    let metadata = fs::metadata(path)?;
    let modified_unix = metadata
        .modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs());

    Ok(ExtractedMetadata {
        file_path: path.to_string_lossy().into_owned(),
        file_type: FileType::from_path(path),
        size_bytes: metadata.len(),
        modified_unix,
        extension: normalized_extension(path),
        details: json!({}),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn extracts_size_and_extension() {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let path = std::env::temp_dir().join(format!("metadata-extract-{unique}.PDF"));
        fs::write(&path, b"hello").unwrap();

        let extracted = extract_basic(&path).unwrap();
        fs::remove_file(&path).unwrap();

        assert_eq!(extracted.file_type, FileType::Document);
        assert_eq!(extracted.size_bytes, 5);
        assert_eq!(extracted.extension.as_deref(), Some("pdf"));
        assert!(extracted.modified_unix.is_some());
        assert_eq!(extracted.details, json!({}));

        let serialized = serde_json::to_value(&extracted).unwrap();
        assert_eq!(serialized["file_type"], "document");
    }
}
