package events

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

const validBLAKE3Hash = "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262"

func validEvent() Event {
	return Event{
		ID:          "evt-1",
		Source:      SourceWatcher,
		Type:        TypeNewFile,
		Path:        "/photos/beach.jpg",
		ContentHash: validBLAKE3Hash,
		FileType:    "image",
		OccurredAt:  time.Unix(1_700_000_000, 0).UTC(),
	}
}

func TestValidateAcceptsWatcherNewFile(t *testing.T) {
	if err := validEvent().Validate(); err != nil {
		t.Fatalf("expected valid event, got %v", err)
	}
}

func TestValidateAcceptsValidFileTypes(t *testing.T) {
	for _, fileType := range []string{"", "image", "video", "document", "audio", "other"} {
		event := validEvent()
		event.FileType = fileType
		if err := event.Validate(); err != nil {
			t.Fatalf("expected file_type %q to be valid, got %v", fileType, err)
		}
	}
}

func TestValidateRequiresOldPathForMoves(t *testing.T) {
	event := validEvent()
	event.ID = "evt-2"
	event.Type = TypeMovedFile
	event.Path = "/photos/new.jpg"

	err := event.Validate()
	if err == nil || !strings.Contains(err.Error(), "old_path") {
		t.Fatalf("expected old_path error, got %v", err)
	}
}

func TestValidateRejectsUnknownSourceAndType(t *testing.T) {
	occurredAt := time.Unix(1_700_000_000, 0).UTC()
	cases := []Event{
		{ID: "e1", Type: TypeNewFile, Path: "/a", OccurredAt: occurredAt},
		{ID: "e2", Source: "cron", Type: TypeNewFile, Path: "/a", OccurredAt: occurredAt},
		{ID: "e3", Source: SourceUser, Type: "exploded", Path: "/a", OccurredAt: occurredAt},
		{ID: "e4", Source: SourceUser, Type: TypeNewFile, Path: "", OccurredAt: occurredAt},
	}
	for _, event := range cases {
		if err := event.Validate(); err == nil {
			t.Fatalf("expected validation error for %+v", event)
		}
	}
}

func TestValidateRejectsMissingRequiredAndInvalidOptionalFields(t *testing.T) {
	cases := []struct {
		name   string
		mutate func(*Event)
		want   string
	}{
		{name: "empty id", mutate: func(e *Event) { e.ID = "" }, want: "id"},
		{name: "whitespace id", mutate: func(e *Event) { e.ID = "   " }, want: "id"},
		{name: "zero occurred_at", mutate: func(e *Event) { e.OccurredAt = time.Time{} }, want: "occurred_at"},
		{name: "hash too short", mutate: func(e *Event) { e.ContentHash = "abc123" }, want: "content_hash"},
		{name: "hash too long", mutate: func(e *Event) { e.ContentHash = validBLAKE3Hash + "a" }, want: "content_hash"},
		{name: "hash uppercase", mutate: func(e *Event) { e.ContentHash = strings.ToUpper(validBLAKE3Hash) }, want: "content_hash"},
		{name: "hash non-hex", mutate: func(e *Event) { e.ContentHash = strings.Repeat("g", 64) }, want: "content_hash"},
		{name: "unknown file_type", mutate: func(e *Event) { e.FileType = "archive" }, want: "file_type"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			event := validEvent()
			tc.mutate(&event)
			err := event.Validate()
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("expected error containing %q, got %v", tc.want, err)
			}
		})
	}
}

func TestEventJSONRoundTrip(t *testing.T) {
	original := Event{
		ID:          "evt-3",
		Source:      SourceUser,
		Type:        TypeUpdatedFile,
		Path:        "/docs/report.pdf",
		ContentHash: validBLAKE3Hash,
		FileType:    "document",
		OccurredAt:  time.Unix(1_700_000_000, 0).UTC(),
	}

	raw, err := json.Marshal(original)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	var decoded Event
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if err := decoded.Validate(); err != nil {
		t.Fatalf("decoded event invalid: %v", err)
	}
	if decoded.ID != original.ID || decoded.Type != original.Type || decoded.Path != original.Path ||
		decoded.ContentHash != original.ContentHash || decoded.FileType != original.FileType {
		t.Fatalf("round trip mismatch: %+v vs %+v", decoded, original)
	}
}
