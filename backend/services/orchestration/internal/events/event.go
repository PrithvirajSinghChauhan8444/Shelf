package events

import (
	"errors"
	"time"
)

// StreamName is the Redis Streams key the Rust watcher publishes to.
const StreamName = "file.events"

// Source identifies where an event entered the orchestrator.
type Source string

const (
	SourceWatcher Source = "watcher"
	SourceUser    Source = "user"
)

// Type mirrors the file-monitoring Rust FileEvent kinds.
type Type string

const (
	TypeNewFile     Type = "new_file"
	TypeMovedFile   Type = "moved_file"
	TypeUpdatedFile Type = "updated_file"
	TypeDeletedFile Type = "deleted_file"
)

// Event is the single, source-agnostic shape handed to decision-making.
type Event struct {
	ID          string    `json:"id"`
	Source      Source    `json:"source"`
	Type        Type      `json:"type"`
	Path        string    `json:"path"`
	OldPath     string    `json:"old_path,omitempty"`
	ContentHash string    `json:"content_hash,omitempty"`
	FileType    string    `json:"file_type,omitempty"`
	OccurredAt  time.Time `json:"occurred_at"`
	ReceivedAt  time.Time `json:"received_at,omitempty"`
}

// Validate checks the minimum fields every event must carry.
func (e Event) Validate() error {
	if e.Type == "" {
		return errors.New("event type is required")
	}
	if e.Path == "" {
		return errors.New("event path is required")
	}
	switch e.Type {
	case TypeNewFile, TypeMovedFile, TypeUpdatedFile, TypeDeletedFile:
	default:
		return errors.New("unknown event type: " + string(e.Type))
	}
	if e.Type == TypeMovedFile && e.OldPath == "" {
		return errors.New("moved_file event requires old_path")
	}
	if e.Source != SourceWatcher && e.Source != SourceUser {
		return errors.New("event source must be watcher or user")
	}
	return nil
}
