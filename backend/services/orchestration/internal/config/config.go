package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

const (
	defaultPort = "7100"
	minPort     = 1
	maxPort     = 65535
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
func Load() (Config, error) {
	port, err := parsePort(getenv("PORT", defaultPort))
	if err != nil {
		return Config{}, err
	}
	return Config{
		Addr:            ":" + port,
		RedisURL:        getenv("REDIS_URL", "redis://127.0.0.1:6379"),
		SQLitePath:      getenv("SQLITE_PATH", "../../data/sqlite/shelf.db"),
		DataDir:         getenv("DATA_DIR", "../../data"),
		AllowedOrigins:  parseOrigins(getenv("ALLOWED_ORIGINS", "http://localhost:7300,http://127.0.0.1:7300")),
		ShutdownTimeout: 10 * time.Second,
	}, nil
}

func parsePort(raw string) (string, error) {
	port, err := strconv.Atoi(raw)
	if err != nil || port < minPort || port > maxPort {
		return "", fmt.Errorf("PORT must be an integer between %d and %d, got %q", minPort, maxPort, raw)
	}
	return strconv.Itoa(port), nil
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
