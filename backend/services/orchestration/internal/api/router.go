package api

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"time"

	"github.com/PrithvirajSinghChauhan8444/Local-Photos/backend/services/orchestration/internal/config"
	"github.com/PrithvirajSinghChauhan8444/Local-Photos/backend/services/orchestration/internal/jobs"
)

// Server owns the REST handlers exposed to the dashboard and future clients.
type Server struct {
	cfg        config.Config
	logger     *slog.Logger
	dispatcher jobs.Dispatcher
	now        func() time.Time
}

// NewServer builds the HTTP handler with routes and middleware installed.
func NewServer(cfg config.Config, logger *slog.Logger, dispatcher jobs.Dispatcher) http.Handler {
	if logger == nil {
		logger = slog.Default()
	}
	server := &Server{
		cfg:        cfg,
		logger:     logger,
		dispatcher: dispatcher,
		now:        time.Now,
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
	writeJSON(w, http.StatusOK, map[string]any{
		"status":  "ok",
		"service": "orchestration",
	})
}

func (s *Server) serveStatus(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"service":  "orchestration",
		"phase":    1,
		"status":   "scaffold",
		"time":     s.now().UTC().Format(time.RFC3339),
		"data_dir": s.cfg.DataDir,
	})
}

func (s *Server) serveFileList(w http.ResponseWriter, _ *http.Request) {
	// File listing arrives with the SQLite layer; return an explicit empty list.
	writeJSON(w, http.StatusOK, map[string]any{
		"files": []any{},
		"total": 0,
	})
}

func (s *Server) serveFileByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	writeError(w, http.StatusNotFound, "file_not_found", "no indexed file with id "+id)
}

func (s *Server) serveSearch(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query().Get("q")
	writeJSON(w, http.StatusOK, map[string]any{
		"query":   query,
		"results": []any{},
		"total":   0,
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]any{
		"error": map[string]string{
			"code":    code,
			"message": message,
		},
	})
}
