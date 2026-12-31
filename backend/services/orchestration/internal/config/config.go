package config

import (
	"os"
	"strings"
	"time"
)

// Config holds runtime settings for the orchestration server.
type Config struct {
	Addr            string
	RedisURL        string
	SQLitePath      string
	DataDir         string
	AllowedOrigins  []string
	ShutdownTimeout time.Duration
}

// Load reads configuration from the environment with development defaults.
func Load() Config {
	port := getenv("PORT", "8080")
	return Config{
		Addr:            ":" + port,
		RedisURL:        getenv("REDIS_URL", "redis://127.0.0.1:6379"),
		SQLitePath:      getenv("SQLITE_PATH", "../../data/sqlite/shelf.db"),
		DataDir:         getenv("DATA_DIR", "../../data"),
		AllowedOrigins:  parseOrigins(getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")),
		ShutdownTimeout: 10 * time.Second,
	}
}

func parseOrigins(raw string) []string {
	parts := strings.Split(raw, ",")
	origins := make([]string, 0, len(parts))
	for _, part := range parts {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			origins = append(origins, trimmed)
		}
	}
	return origins
}

func getenv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
