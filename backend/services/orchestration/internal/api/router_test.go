package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/PrithvirajSinghChauhan8444/Shelf/backend/services/orchestration/internal/config"
)

type errorEnvelope struct {
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

func testHandler() http.Handler {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	return NewServer(config.Config{
		Addr:           ":0",
		DataDir:        "../../data",
		AllowedOrigins: []string{"http://localhost:7300"},
	}, logger)
}

func decodeErrorEnvelope(t *testing.T, rec *httptest.ResponseRecorder) errorEnvelope {
	t.Helper()
	var body errorEnvelope
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	return body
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
	req := httptest.NewRequest(http.MethodGet, "/api/v1/search?q=+beach+&mode=semantic&limit=10", nil)
	rec := httptest.NewRecorder()

	testHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	var body struct {
		Query   string `json:"query"`
		Results []any  `json:"results"`
		Total   int    `json:"total"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if body.Query != "beach" || body.Results == nil || len(body.Results) != 0 || body.Total != 0 {
		t.Fatalf("unexpected response: %+v", body)
	}
}

func TestSearchRejectsInvalidParams(t *testing.T) {
	cases := []struct {
		name     string
		target   string
		wantCode string
	}{
		{name: "missing q", target: "/api/v1/search", wantCode: "missing_query"},
		{name: "blank q", target: "/api/v1/search?q=+++", wantCode: "missing_query"},
		{name: "invalid mode", target: "/api/v1/search?q=beach&mode=fuzzy", wantCode: "invalid_search_mode"},
		{name: "non-numeric limit", target: "/api/v1/search?q=beach&limit=ten", wantCode: "invalid_limit"},
		{name: "zero limit", target: "/api/v1/search?q=beach&limit=0", wantCode: "invalid_limit"},
		{name: "negative limit", target: "/api/v1/search?q=beach&limit=-5", wantCode: "invalid_limit"},
		{name: "limit above max", target: "/api/v1/search?q=beach&limit=101", wantCode: "invalid_limit"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tc.target, nil)
			rec := httptest.NewRecorder()

			testHandler().ServeHTTP(rec, req)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400, got %d", rec.Code)
			}
			body := decodeErrorEnvelope(t, rec)
			if body.Error.Code != tc.wantCode {
				t.Fatalf("expected code %q, got %q", tc.wantCode, body.Error.Code)
			}
		})
	}
}

func TestGetFileReturns404Envelope(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/v1/files/42", nil)
	rec := httptest.NewRecorder()

	testHandler().ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
	body := decodeErrorEnvelope(t, rec)
	if body.Error.Code != "file_not_found" {
		t.Fatalf("unexpected error code: %q", body.Error.Code)
	}
	if body.Error.Message != "no indexed file with id 42" {
		t.Fatalf("unexpected message: %q", body.Error.Message)
	}
}

func TestGetFileRejectsInvalidID(t *testing.T) {
	for _, rawID := range []string{"does-not-exist", "0", "-7", "12abc"} {
		t.Run(rawID, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/api/v1/files/"+rawID, nil)
			rec := httptest.NewRecorder()

			testHandler().ServeHTTP(rec, req)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected 400, got %d", rec.Code)
			}
			body := decodeErrorEnvelope(t, rec)
			if body.Error.Code != "invalid_file_id" {
				t.Fatalf("unexpected error code: %q", body.Error.Code)
			}
		})
	}
}

func TestCORSAllowsDashboardOriginOnly(t *testing.T) {
	req := httptest.NewRequest(http.MethodOptions, "/api/v1/status", nil)
	req.Header.Set("Origin", "http://localhost:7300")
	rec := httptest.NewRecorder()
	testHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("expected 204 for allowed OPTIONS, got %d", rec.Code)
	}
	if rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:7300" {
		t.Fatalf("expected CORS header for dashboard origin")
	}
	if rec.Header().Get("Vary") != "Origin" {
		t.Fatalf("expected Vary: Origin for allowed origin, got %q", rec.Header().Get("Vary"))
	}

	req = httptest.NewRequest(http.MethodOptions, "/api/v1/status", nil)
	req.Header.Set("Origin", "https://evil.example")
	rec = httptest.NewRecorder()
	testHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for disallowed OPTIONS, got %d", rec.Code)
	}
	if rec.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("did not expect CORS header for unknown origin")
	}
	if rec.Header().Get("Vary") != "Origin" {
		t.Fatalf("expected Vary: Origin for disallowed OPTIONS, got %q", rec.Header().Get("Vary"))
	}

	req = httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set("Origin", "https://evil.example")
	rec = httptest.NewRecorder()
	testHandler().ServeHTTP(rec, req)
	if rec.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("did not expect CORS header for unknown origin")
	}
	if rec.Header().Get("Vary") != "Origin" {
		t.Fatalf("expected Vary: Origin for disallowed GET, got %q", rec.Header().Get("Vary"))
	}
}

func TestWriteJSONLogsMarshalErrorAndReturns500(t *testing.T) {
	var logBuf bytes.Buffer
	logger := slog.New(slog.NewTextHandler(&logBuf, nil))
	rec := httptest.NewRecorder()

	writeJSON(logger, rec, http.StatusOK, map[string]any{"bad": make(chan int)})

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("expected 500, got %d", rec.Code)
	}
	body := decodeErrorEnvelope(t, rec)
	if body.Error.Code != "internal_error" {
		t.Fatalf("unexpected error code: %q", body.Error.Code)
	}
	if !strings.Contains(logBuf.String(), "failed to marshal json response") {
		t.Fatalf("expected marshal error log, got %q", logBuf.String())
	}
}

type failingResponseWriter struct {
	header http.Header
	status int
}

func (w *failingResponseWriter) Header() http.Header { return w.header }
func (w *failingResponseWriter) WriteHeader(status int) {
	w.status = status
}
func (w *failingResponseWriter) Write([]byte) (int, error) {
	return 0, errors.New("broken pipe")
}

func TestWriteJSONLogsWriteError(t *testing.T) {
	var logBuf bytes.Buffer
	logger := slog.New(slog.NewTextHandler(&logBuf, nil))
	writer := &failingResponseWriter{header: make(http.Header)}

	writeJSON(logger, writer, http.StatusOK, map[string]string{"status": "ok"})

	if writer.status != http.StatusOK {
		t.Fatalf("expected 200, got %d", writer.status)
	}
	if !strings.Contains(logBuf.String(), "failed to write json response") {
		t.Fatalf("expected write error log, got %q", logBuf.String())
	}
}

func TestWithRecoverySkipsErrorBodyAfterHeadersSent(t *testing.T) {
	var logBuf bytes.Buffer
	logger := slog.New(slog.NewTextHandler(&logBuf, nil))
	handler := withRecovery(logger, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusAccepted)
		_, _ = w.Write([]byte("partial"))
		panic("boom")
	}))

	req := httptest.NewRequest(http.MethodGet, "/boom", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusAccepted {
		t.Fatalf("expected 202 preserved, got %d", rec.Code)
	}
	if rec.Body.String() != "partial" {
		t.Fatalf("expected body not corrupted, got %q", rec.Body.String())
	}
	if !strings.Contains(logBuf.String(), "panic recovered after headers sent") {
		t.Fatalf("expected post-header panic log, got %q", logBuf.String())
	}
}
