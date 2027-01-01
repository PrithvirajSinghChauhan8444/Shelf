package api

import (
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/PrithvirajSinghChauhan8444/Shelf/backend/services/orchestration/internal/config"
)

const (
	defaultSearchLimit = 20
	minSearchLimit     = 1
	maxSearchLimit     = 100
	defaultSearchMode  = "hybrid"
)

// Server owns the REST handlers exposed to the dashboard and future clients.
type Server struct {
	cfg    config.Config
	logger *slog.Logger
	now    func() time.Time
}

// NewServer builds the HTTP handler with routes and middleware installed.
func NewServer(cfg config.Config, logger *slog.Logger) http.Handler {
	if logger == nil {
		logger = slog.Default()
	}
	server := &Server{
		cfg:    cfg,
		logger: logger,
		now:    time.Now,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", server.serveHealth)
	mux.HandleFunc("GET /api/v1/status", server.serveStatus)
	mux.HandleFunc("GET /api/v1/files", server.serveFileList)
	mux.HandleFunc("GET /api/v1/files/{id}", server.serveFileByID)
	mux.HandleFunc("GET /api/v1/search", server.serveSearch)

	return withRecovery(logger, withCORS(cfg.AllowedOrigins, withRequestLogging(logger, mux)))
}

func (s *Server) serveHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(s.logger, w, http.StatusOK, map[string]any{
		"status":  "ok",
		"service": "orchestration",
	})
}

func (s *Server) serveStatus(w http.ResponseWriter, _ *http.Request) {
	writeJSON(s.logger, w, http.StatusOK, map[string]any{
		"service":  "orchestration",
		"phase":    1,
		"status":   "scaffold",
		"time":     s.now().UTC().Format(time.RFC3339),
		"data_dir": s.cfg.DataDir,
	})
}

func (s *Server) serveFileList(w http.ResponseWriter, _ *http.Request) {
	// File listing arrives with the SQLite layer; return an explicit empty list.
	writeJSON(s.logger, w, http.StatusOK, map[string]any{
		"files": []any{},
		"total": 0,
	})
}

func (s *Server) serveFileByID(w http.ResponseWriter, r *http.Request) {
	rawID := r.PathValue("id")
	id, err := strconv.ParseInt(rawID, 10, 64)
	if err != nil || id <= 0 {
		writeError(s.logger, w, http.StatusBadRequest, "invalid_file_id", "file id must be a positive integer")
		return
	}
	writeError(s.logger, w, http.StatusNotFound, "file_not_found", fmt.Sprintf("no indexed file with id %d", id))
}

func (s *Server) serveSearch(w http.ResponseWriter, r *http.Request) {
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" {
		writeError(s.logger, w, http.StatusBadRequest, "missing_query", "query parameter q is required")
		return
	}
	if _, err := parseSearchMode(r.URL.Query().Get("mode")); err != nil {
		writeError(s.logger, w, http.StatusBadRequest, "invalid_search_mode", err.Error())
		return
	}
	if _, err := parseSearchLimit(r.URL.Query().Get("limit")); err != nil {
		writeError(s.logger, w, http.StatusBadRequest, "invalid_limit", err.Error())
		return
	}
	// Retrieval integration arrives later; the contract returns empty results in scaffold mode.
	writeJSON(s.logger, w, http.StatusOK, map[string]any{
		"query":   query,
		"results": []any{},
		"total":   0,
	})
}

func parseSearchMode(raw string) (string, error) {
	if raw == "" {
		return defaultSearchMode, nil
	}
	switch raw {
	case "hybrid", "text", "semantic":
		return raw, nil
	default:
		return "", fmt.Errorf("mode must be one of hybrid, text, or semantic, got %q", raw)
	}
}

func parseSearchLimit(raw string) (int, error) {
	if raw == "" {
		return defaultSearchLimit, nil
	}
	limit, err := strconv.Atoi(raw)
	if err != nil || limit < minSearchLimit || limit > maxSearchLimit {
		return 0, fmt.Errorf("limit must be an integer between %d and %d", minSearchLimit, maxSearchLimit)
	}
	return limit, nil
}

func writeJSON(logger *slog.Logger, w http.ResponseWriter, status int, payload any) {
	encoded, err := json.Marshal(payload)
	if err != nil {
		logger.Error("failed to marshal json response", "status", status, "error", err)
		writeStaticInternalError(logger, w)
		return
	}
	encoded = append(encoded, '\n')
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if _, err := w.Write(encoded); err != nil {
		logger.Error("failed to write json response", "status", status, "error", err)
	}
}

func writeStaticInternalError(logger *slog.Logger, w http.ResponseWriter) {
	const fallbackBody = `{"error":{"code":"internal_error","message":"failed to encode response"}}` + "\n"
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusInternalServerError)
	if _, err := w.Write([]byte(fallbackBody)); err != nil {
		logger.Error("failed to write error response", "error", err)
	}
}

func writeError(logger *slog.Logger, w http.ResponseWriter, status int, code, message string) {
	writeJSON(logger, w, status, map[string]any{
		"error": map[string]string{
			"code":    code,
			"message": message,
		},
	})
}
