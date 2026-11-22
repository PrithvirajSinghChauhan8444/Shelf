use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

/// The four file families that get type-specific handling.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FileType {
    Image,
    Video,
    Document,
    Audio,
    Other,
}

impl FileType {
    pub fn from_path(path: &Path) -> Self {
        let extension = path
            .extension()
            .and_then(|value| value.to_str())
            .map(|value| value.to_ascii_lowercase());

        match extension.as_deref() {
            Some("jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" | "tiff" | "tif" | "heic"
            | "avif") => Self::Image,
            Some("mp4" | "mkv" | "mov" | "avi" | "webm" | "m4v" | "mpeg" | "mpg") => Self::Video,
            Some("pdf" | "doc" | "docx" | "txt" | "md" | "rtf" | "odt" | "ppt" | "pptx"
            | "xls" | "xlsx" | "csv") => Self::Document,
            Some("mp3" | "wav" | "flac" | "ogg" | "m4a" | "aac" | "opus" | "wma") => Self::Audio,
            _ => Self::Other,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Image => "image",
            Self::Video => "video",
            Self::Document => "document",
            Self::Audio => "audio",
            Self::Other => "other",
        }
    }
}

/// Work item handed over by the orchestrator (REST/JSON request/response).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ThumbnailRequest {
    pub file_path: PathBuf,
    pub content_hash: String,
    pub file_type: FileType,
}

impl ThumbnailRequest {
    pub fn new(file_path: impl Into<PathBuf>, content_hash: impl Into<String>) -> Self {
        let file_path = file_path.into();
        let file_type = FileType::from_path(&file_path);
        Self {
            file_path,
            content_hash: content_hash.into(),
            file_type,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_extensions_case_insensitively() {
        assert_eq!(FileType::from_path(Path::new("/a/photo.JPG")), FileType::Image);
        assert_eq!(FileType::from_path(Path::new("/a/clip.mp4")), FileType::Video);
        assert_eq!(FileType::from_path(Path::new("/a/report.pdf")), FileType::Document);
        assert_eq!(FileType::from_path(Path::new("/a/song.flac")), FileType::Audio);
        assert_eq!(FileType::from_path(Path::new("/a/archive.zip")), FileType::Other);
        assert_eq!(FileType::from_path(Path::new("/a/README")), FileType::Other);
    }

    #[test]
    fn request_infers_file_type() {
        let request = ThumbnailRequest::new("/photos/a.png", "hash-a");
        assert_eq!(request.file_type, FileType::Image);
    }
}
