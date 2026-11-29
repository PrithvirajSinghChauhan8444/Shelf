package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/PrithvirajSinghChauhan8444/Local-Photos/backend/services/orchestration/internal/api"
	"github.com/PrithvirajSinghChauhan8444/Local-Photos/backend/services/orchestration/internal/config"
	"github.com/PrithvirajSinghChauhan8444/Local-Photos/backend/services/orchestration/internal/jobs"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))

	handler := api.NewServer(cfg, logger, jobs.NoopDispatcher{})
	server := &http.Server{
		Addr:              cfg.Addr,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		logger.Info("orchestration server listening",
			"addr", cfg.Addr,
			"sqlite_path", cfg.SQLitePath,
			"redis_url", cfg.RedisURL,
		)
		errCh <- server.ListenAndServe()
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)

	select {
	case err := <-errCh:
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server failed", "error", err)
			os.Exit(1)
		}
	case sig := <-stop:
		logger.Info("shutdown signal received", "signal", sig.String())
		ctx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
		defer cancel()
		if err := server.Shutdown(ctx); err != nil {
			logger.Error("graceful shutdown failed", "error", err)
			os.Exit(1)
		}
		logger.Info("orchestration server stopped")
	}
}
