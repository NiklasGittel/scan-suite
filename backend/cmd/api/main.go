package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/NiklasGittel/scan-suite/backend/internal/platform/db"
	"github.com/NiklasGittel/scan-suite/backend/internal/store"
)

func main() {
	if err := run(); err != nil {
		slog.Error("run failed", "error", err)
		os.Exit(1)
	}
}

func run() error {
	dbURL, exists := os.LookupEnv("DATABASE_URL")
	if !exists || dbURL == "" {
		return errors.New("DATABASE_URL is not set")
	}
	root := context.Background()

	// ctx, stop := signal.NotifyContext(root, os.Interrupt, syscall.SIGTERM)
	// defer stop()

	dbCtx, cancel := context.WithTimeout(root, 5*time.Second)
	defer cancel()

	pool, err := db.CreatePool(dbCtx, dbURL)
	if err != nil {
		return fmt.Errorf("setup database: %w", err)
	}
	defer pool.Close()

	queries := store.New(pool)
	router := newRouter(pool, queries)
	if err := http.ListenAndServe(":8080", router); err != nil {
		return fmt.Errorf("http server failed: %w", err)
	}

	return nil
}
