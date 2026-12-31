use crate::thumbnail::FileType;
use serde::{Deserialize, Serialize};

/// Per-file outcome matching the format + data contract shared by the Rust
/// workers: `{ file_path, content_hash, file_type, error_code, error_reason }`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FileResult {
    pub file_path: String,
    pub content_hash: String,
    pub file_type: FileType,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_reason: Option<String>,
}

impl FileResult {
    pub fn success(
        file_path: impl Into<String>,
        content_hash: impl Into<String>,
        file_type: FileType,
    ) -> Self {
        Self {
            file_path: file_path.into(),
            content_hash: content_hash.into(),
            file_type,
            error_code: None,
            error_reason: None,
        }
    }

    pub fn failure(
        file_path: impl Into<String>,
        content_hash: impl Into<String>,
        file_type: FileType,
        error_code: impl Into<String>,
        error_reason: impl Into<String>,
    ) -> Self {
        Self {
            file_path: file_path.into(),
            content_hash: content_hash.into(),
            file_type,
            error_code: Some(error_code.into()),
            error_reason: Some(error_reason.into()),
        }
    }

    pub fn is_success(&self) -> bool {
        self.error_code.is_none()
    }
}

/// Batch response returned to the orchestrator: how many generations
/// succeeded out of how many were requested, plus per-file details.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BatchResponse {
    pub successful_generations: usize,
    pub total_requested: usize,
    pub data: Vec<FileResult>,
}

impl BatchResponse {
    pub fn from_results(data: Vec<FileResult>) -> Self {
        let successful_generations = data.iter().filter(|result| result.is_success()).count();
        let total_requested = data.len();
        Self {
            successful_generations,
            total_requested,
            data,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn batch_response_counts_successes() {
        let response = BatchResponse::from_results(vec![
            FileResult::success("/a.jpg", "hash-a", FileType::Image),
            FileResult::failure(
                "/b.bin",
                "hash-b",
                FileType::Other,
                "E_UNSUPPORTED",
                "no decoder",
            ),
        ]);

        assert_eq!(response.successful_generations, 1);
        assert_eq!(response.total_requested, 2);
        assert_eq!(response.data.len(), 2);

        let serialized = serde_json::to_value(&response).unwrap();
        assert!(serialized["data"].is_array());
        assert_eq!(serialized["data"][0]["file_type"], "image");
        assert_eq!(serialized["data"][1]["file_type"], "other");
    }

    #[test]
    fn success_result_omits_error_fields() {
        let value =
            serde_json::to_value(FileResult::success("/a.jpg", "hash-a", FileType::Image)).unwrap();

        assert_eq!(value["file_path"], "/a.jpg");
        assert_eq!(value["content_hash"], "hash-a");
        assert_eq!(value["file_type"], "image");
        assert!(value.get("error_code").is_none());
        assert!(value.get("error_reason").is_none());
    }

    #[test]
    fn file_result_rejects_unknown_file_type() {
        let raw = serde_json::json!({
            "file_path": "/a.xyz",
            "content_hash": "hash-a",
            "file_type": "spreadsheet"
        });
        assert!(serde_json::from_value::<FileResult>(raw).is_err());
    }
}
