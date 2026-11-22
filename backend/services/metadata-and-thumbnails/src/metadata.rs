use crate::thumbnail::FileType;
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
    pub file_type: String,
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
    let extension = path
        .extension()
        .and_then(|value| value.to_str())
        .map(|value| value.to_ascii_lowercase());

    Ok(ExtractedMetadata {
        file_path: path.to_string_lossy().into_owned(),
        file_type: FileType::from_path(path).as_str().to_string(),
        size_bytes: metadata.len(),
        modified_unix,
        extension,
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
        let path = std::env::temp_dir().join(format!("metadata-extract-{unique}.pdf"));
        fs::write(&path, b"hello").unwrap();

        let extracted = extract_basic(&path).unwrap();
        fs::remove_file(&path).unwrap();

        assert_eq!(extracted.file_type, "document");
        assert_eq!(extracted.size_bytes, 5);
        assert_eq!(extracted.extension.as_deref(), Some("pdf"));
        assert!(extracted.modified_unix.is_some());
        assert_eq!(extracted.details, json!({}));
    }
}
