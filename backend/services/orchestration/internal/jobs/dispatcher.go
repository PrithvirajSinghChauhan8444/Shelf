package jobs

import (
	"context"
	"errors"
	"time"
)

// Kind identifies which downstream worker should handle a job.
type Kind string

const (
	KindThumbnail Kind = "thumbnail"
	KindMetadata  Kind = "metadata"
	KindEmbedding Kind = "embedding"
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

// Dispatcher hands jobs to the worker services and tracks their state.
type Dispatcher interface {
	Dispatch(ctx context.Context, job Job) (string, error)
}

// ErrNotImplemented is returned by the scaffold dispatcher until the HTTP
// clients for the Rust workers are wired up.
var ErrNotImplemented = errors.New("job dispatch is not implemented in the initial scaffold")

// NoopDispatcher satisfies Dispatcher without doing any work.
type NoopDispatcher struct{}

func (NoopDispatcher) Dispatch(_ context.Context, _ Job) (string, error) {
	return "", ErrNotImplemented
}
