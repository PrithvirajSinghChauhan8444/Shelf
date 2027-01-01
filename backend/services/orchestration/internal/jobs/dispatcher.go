package jobs

import "time"

// Kind identifies which downstream worker should handle a job.
type Kind string

const (
	KindThumbnail     Kind = "thumbnail"
	KindMetadata      Kind = "metadata"
	KindEmbedding     Kind = "embedding"
	KindDuplicateScan Kind = "duplicate_scan"
)

// Job describes work dispatched from the orchestrator to a Rust or Python
// service over REST/HTTP + JSON.
type Job struct {
	ID          string    `json:"id"`
	Kind        Kind      `json:"kind"`
	FilePath    string    `json:"file_path"`
	ContentHash string    `json:"content_hash"`
	CreatedAt   time.Time `json:"created_at"`
}
