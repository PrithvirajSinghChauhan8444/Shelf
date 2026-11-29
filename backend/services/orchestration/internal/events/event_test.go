package events

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestValidateAcceptsWatcherNewFile(t *testing.T) {
	event := Event{
		ID:          "evt-1",
		Source:      SourceWatcher,
		Type:        TypeNewFile,
		Path:        "/photos/beach.jpg",
		ContentHash: "abc123",
		OccurredAt:  time.Unix(1_700_000_000, 0).UTC(),
	}

	if err := event.Validate(); err != nil {
		t.Fatalf("expected valid event, got %v", err)
	}
}

func TestValidateRequiresOldPathForMoves(t *testing.T) {
	event := Event{
		ID:     "evt-2",
		Source: SourceWatcher,
		Type:   TypeMovedFile,
		Path:   "/photos/new.jpg",
	}

	err := event.Validate()
	if err == nil || !strings.Contains(err.Error(), "old_path") {
		t.Fatalf("expected old_path error, got %v", err)
	}
}

func TestValidateRejectsUnknownSourceAndType(t *testing.T) {
	cases := []Event{
		{Type: TypeNewFile, Path: "/a"},
		{Source: "cron", Type: TypeNewFile, Path: "/a"},
		{Source: SourceUser, Type: "exploded", Path: "/a"},
		{Source: SourceUser, Type: TypeNewFile, Path: ""},
	}
	for _, event := range cases {
		if err := event.Validate(); err == nil {
			t.Fatalf("expected validation error for %+v", event)
		}
	}
}

func TestEventJSONRoundTrip(t *testing.T) {
	original := Event{
		ID:         "evt-3",
		Source:     SourceUser,
		Type:       TypeUpdatedFile,
		Path:       "/docs/report.pdf",
		OccurredAt: time.Unix(1_700_000_000, 0).UTC(),
	}

	raw, err := json.Marshal(original)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	var decoded Event
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if decoded.ID != original.ID || decoded.Type != original.Type || decoded.Path != original.Path {
		t.Fatalf("round trip mismatch: %+v vs %+v", decoded, original)
	}
}
