package sites

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/NiklasGittel/scan-suite/backend/internal/platform/httpx"
	"github.com/NiklasGittel/scan-suite/backend/internal/store"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type Handler struct {
	queries *store.Queries
}

type listResponse struct {
	Sites []site `json:"sites"`
}

type site struct {
	ID                 uuid.UUID                `json:"id"`
	Hostname           string                   `json:"hostname"`
	VerificationStatus store.VerificationStatus `json:"verificationStatus"`
	VerificationMethod *store.VerifyMethod      `json:"verificationMethod"`
	CreatedAt          time.Time                `json:"createdAt"`
}

func NewHandler(queries *store.Queries) *Handler {
	return &Handler{queries: queries}
}

func (h *Handler) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/sites", h.list)
	mux.HandleFunc("GET /api/v1/sites/{id}", h.get)
}

func (h *Handler) get(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "invalid_id")
		return
	}
	s, err := h.queries.GetSite(r.Context(), id)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.WriteError(w, http.StatusNotFound, "not_found")
		return
	}

	if err != nil {
		slog.Error("get site", "err", err)
		httpx.WriteError(w, http.StatusInternalServerError, "internal_error")
		return
	}

	httpx.WriteJson(w, http.StatusOK, site{
		ID:                 s.ID,
		Hostname:           s.Hostname,
		VerificationStatus: s.VerificationStatus,
		VerificationMethod: s.VerificationMethod,
		CreatedAt:          s.CreatedAt,
	})
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	rows, err := h.queries.ListSites(r.Context())
	if err != nil {
		slog.Error("list sites", "err", err)
		httpx.WriteError(w, http.StatusInternalServerError, "internal_error")
		return
	}
	sites := make([]site, 0, len(rows))
	for _, row := range rows {
		sites = append(sites, site{
			ID:                 row.ID,
			Hostname:           row.Hostname,
			VerificationStatus: row.VerificationStatus,
			VerificationMethod: row.VerificationMethod,
			CreatedAt:          row.CreatedAt,
		})
	}

	httpx.WriteJson(w, http.StatusOK, listResponse{Sites: sites})
}
