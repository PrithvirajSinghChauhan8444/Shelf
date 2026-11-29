package api

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/PrithvirajSinghChauhan8444/Local-Photos/backend/services/orchestration/internal/config"
	"github.com/PrithvirajSinghChauhan8444/Local-Photos/backend/services/orchestration/internal/jobs"
)

func testHandler() http.Handler {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	return NewServer(config.Config{
		Addr:           ":0",
		DataDir:        "../../data",
		AllowedOrigins: []string{"http://localhost:5173"},
	}, logger, jobs.NoopDispatcher{})
}

func TestHealthz(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()

	testHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if body["status"] != "ok" || body["service"] != "orchestration" {
		t.Fatalf("unexpected body: %v", body)
	}
}

func TestListFilesReturnsEmptyArray(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/files", nil)
	rec := httptest.NewRecorder()

	testHandler().ServeHTTP(rec, req)

	var body struct {
		Files []any `json:"files"`
		Total int   `json:"total"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if rec.Code != http.StatusOK || body.Files == nil || len(body.Files) != 0 || body.Total != 0 {
		t.Fatalf("unexpected response: code=%d body=%s", rec.Code, rec.Body.String())
	}
}

func TestSearchEchoesQuery(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/search?q=beach", nil)
	rec := httptest.NewRecorder()

	testHandler().ServeHTTP(rec, req)

	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if body["query"] != "beach" {
		t.Fatalf("expected echoed query, got %v", body["query"])
	}
}

func TestGetFileReturns404Envelope(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/files/does-not-exist", nil)
	rec := httptest.NewRecorder()

	testHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
	var body struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if body.Error.Code != "file_not_found" {
		t.Fatalf("unexpected error code: %q", body.Error.Code)
	}
}

func TestCORSAllowsDashboardOriginOnly(t *testing.T) {
	req := httptest.NewRequest(http.MethodOptions, "/api/v1/status", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	rec := httptest.NewRecorder()
	testHandler().ServeHTTP(rec, req)
	if rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:5173" {
		t.Fatalf("expected CORS header for dashboard origin")
	}

	req = httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set("Origin", "https://evil.example")
	rec = httptest.NewRecorder()
	testHandler().ServeHTTP(rec, req)
	if rec.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("did not expect CORS header for unknown origin")
	}
}
