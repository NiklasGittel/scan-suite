package main

import (
	"fmt"
	"net/http"

	"github.com/NiklasGittel/scan-suite/backend/internal/sites"
	"github.com/NiklasGittel/scan-suite/backend/internal/store"
	"github.com/jackc/pgx/v5/pgxpool"
)

func newRouter(pool *pgxpool.Pool, queries *store.Queries) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, r *http.Request) {
		if err := pool.Ping(r.Context()); err != nil {
			http.Error(w, fmt.Sprintf("database not ready: %v", err), http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusOK)
	})

	// feature routes
	sitesHandler := sites.NewHandler(queries)
	sitesHandler.Register(mux)

	return mux
}
