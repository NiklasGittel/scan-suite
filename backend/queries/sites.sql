-- name: ListSites :many
SELECT id, hostname, verification_status, verification_method,
       verification_succeeded_at, verification_last_checked_at,
       verification_next_check_at, verification_failure_reason, created_at
FROM sites
ORDER BY created_at DESC;

-- name: GetSite :one
SELECT * FROM sites
WHERE id = $1;

-- Returns no row (pgx.ErrNoRows) if the hostname already exists.
-- name: CreateSite :one
INSERT INTO sites (hostname)
VALUES ($1)
ON CONFLICT (hostname) DO NOTHING
RETURNING id;

-- name: DeleteSite :execrows
DELETE FROM sites
WHERE id = $1;
