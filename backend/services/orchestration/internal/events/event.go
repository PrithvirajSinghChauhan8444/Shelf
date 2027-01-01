package events

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

// StreamName is the Redis Streams key the Rust watcher publishes to.
const StreamName = "file.events"

const blake3HexLen = 64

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

// Validate checks that the event satisfies the canonical file-event schema.
func (e Event) Validate() error {
	if strings.TrimSpace(e.ID) == "" {
		return errors.New("event id is required")
	}
	if e.Source != SourceWatcher && e.Source != SourceUser {
		return errors.New("event source must be watcher or user")
	}
	if !isValidEventType(e.Type) {
		return fmt.Errorf("unknown or missing event type: %q", e.Type)
	}
	if strings.TrimSpace(e.Path) == "" {
		return errors.New("event path is required")
	}
	if e.Type == TypeMovedFile && strings.TrimSpace(e.OldPath) == "" {
		return errors.New("moved_file event requires old_path")
	}
	if e.OccurredAt.IsZero() {
		return errors.New("event occurred_at is required")
	}
	if e.ContentHash != "" && !isValidBLAKE3Hex(e.ContentHash) {
		return fmt.Errorf("content_hash must be a %d-character lowercase hex digest", blake3HexLen)
	}
	if e.FileType != "" && !isValidFileType(e.FileType) {
		return fmt.Errorf("unknown file_type: %q", e.FileType)
	}
	return nil
}

func isValidEventType(eventType Type) bool {
	switch eventType {
	case TypeNewFile, TypeMovedFile, TypeUpdatedFile, TypeDeletedFile:
		return true
	default:
		return false
	}
}

func isValidFileType(fileType string) bool {
	switch fileType {
	case "image", "video", "document", "audio", "other":
		return true
	default:
		return false
	}
}

func isValidBLAKE3Hex(digest string) bool {
	if len(digest) != blake3HexLen {
		return false
	}
	for i := range len(digest) {
		ch := digest[i]
		isDigit := ch >= '0' && ch <= '9'
		isLowerHex := ch >= 'a' && ch <= 'f'
		if !isDigit && !isLowerHex {
			return false
		}
	}
	return true
}
