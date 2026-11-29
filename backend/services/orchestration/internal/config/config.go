package config

import (
	"os"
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
		SQLitePath:      getenv("SQLITE_PATH", "../../data/sqlite/local-photos.db"),
		DataDir:         getenv("DATA_DIR", "../../data"),
		AllowedOrigins:  []string{"http://localhost:5173", "http://127.0.0.1:5173"},
		ShutdownTimeout: 10 * time.Second,
	}
}

func getenv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
