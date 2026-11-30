package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/NiklasGittel/scan-suite/backend/internal/findings"
)

func main() {
	if err := run(context.Background()); err != nil {
		slog.Error("seed failed", "err", err)
		os.Exit(1)
	}
}

func run(ctx context.Context) error {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		return errors.New("DATABASE_URL is not set")
	}

	conn, err := pgx.Connect(ctx, dsn)
	if err != nil {
		return fmt.Errorf("connect: %w", err)
	}
	defer conn.Close(ctx)

	// One transaction: either everything is seeded, or nothing is.
	return pgx.BeginFunc(ctx, conn, func(tx pgx.Tx) error {
		return seed(ctx, tx)
	})
}

func seed(ctx context.Context, tx pgx.Tx) error {
	now := time.Now()
	ago := func(minutes int) time.Time {
		return now.Add(-time.Duration(minutes) * time.Minute)
	}

	// --- Reference data: only added if missing ---

	if _, err := tx.Exec(ctx,
		`INSERT INTO users (email) VALUES ('dev@example.com') ON CONFLICT (email) DO NOTHING`,
	); err != nil {
		return fmt.Errorf("insert user: %w", err)
	}
	userID, err := queryID(ctx, tx, `SELECT id FROM users WHERE email = 'dev@example.com'`)
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO sites (owner_id, hostname, verification_status, verification_method,
		                   verification_succeeded_at, verification_last_checked_at)
		VALUES ($1, 'example.com', 'verified', 'meta', $2, $3)
		ON CONFLICT (hostname) DO NOTHING`,
		userID, ago(2880), ago(30),
	); err != nil {
		return fmt.Errorf("insert verified site: %w", err)
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO sites (owner_id, hostname) VALUES ($1, 'localhost.test') ON CONFLICT (hostname) DO NOTHING`,
		userID,
	); err != nil {
		return fmt.Errorf("insert pending site: %w", err)
	}

	// pagespeed ships with the migrations; tenable is test data only.
	if _, err := tx.Exec(ctx, `
		INSERT INTO scanners (slug, name)
		VALUES ('pagespeed', 'PageSpeed Insights'), ('tenable', 'Tenable')
		ON CONFLICT (slug) DO NOTHING`,
	); err != nil {
		return fmt.Errorf("insert scanners: %w", err)
	}

	verifiedSite, err := queryID(ctx, tx, `SELECT id FROM sites WHERE hostname = 'example.com'`)
	if err != nil {
		return err
	}
	pendingSite, err := queryID(ctx, tx, `SELECT id FROM sites WHERE hostname = 'localhost.test'`)
	if err != nil {
		return err
	}
	pagespeed, err := queryID(ctx, tx, `SELECT id FROM scanners WHERE slug = 'pagespeed'`)
	if err != nil {
		return err
	}
	tenable, err := queryID(ctx, tx, `SELECT id FROM scanners WHERE slug = 'tenable'`)
	if err != nil {
		return err
	}

	// --- Scans and findings: skipped if the database already has scans ---

	var hasScans bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM scans)`).Scan(&hasScans); err != nil {
		return fmt.Errorf("check scans: %w", err)
	}
	if hasScans {
		slog.Info("scans already present, skipped scans and findings")
		return nil
	}

	pagespeedScan, err := insertScan(ctx, tx, scanSeed{
		siteID: verifiedSite, scannerID: pagespeed,
		startedAt: ago(35), finishedAt: ago(34), status: "completed",
	})
	if err != nil {
		return err
	}
	tenableScan, err := insertScan(ctx, tx, scanSeed{
		siteID: verifiedSite, scannerID: tenable,
		startedAt: ago(30), finishedAt: ago(26), status: "completed",
	})
	if err != nil {
		return err
	}
	previousTenableScan, err := insertScan(ctx, tx, scanSeed{
		siteID: verifiedSite, scannerID: tenable,
		startedAt: ago(1470), finishedAt: ago(1465), status: "completed",
	})
	if err != nil {
		return err
	}
	if _, err := insertScan(ctx, tx, scanSeed{
		siteID: pendingSite, scannerID: pagespeed,
		startedAt: ago(10), finishedAt: ago(10), status: "failed",
		errMsg: ptr("Could not reach host"),
	}); err != nil {
		return err
	}

	seeds := []findingSeed{
		{
			siteID: verifiedSite, scannerID: pagespeed,
			firstScanID: pagespeedScan, lastScanID: pagespeedScan,
			title:          "Largest Contentful Paint is 4.2 s",
			description:    ptr("The hero image is loaded late and blocks the main content from painting."),
			additionalInfo: ptr("https://web.dev/lcp/"),
			severity:       "high", category: "seo",
			location:     "https://example.com/",
			fingerprint:  findings.Fingerprint("pagespeed", "largest-contentful-paint", "https://example.com/"),
			discoveredAt: ago(34), lastSeenAt: ago(34),
		},
		{
			siteID: verifiedSite, scannerID: pagespeed,
			firstScanID: pagespeedScan, lastScanID: pagespeedScan,
			title:       "Images without width and height",
			description: ptr("Six images have no intrinsic size, which causes layout shift."),
			severity:    "low", category: "accessibility",
			location:     "https://example.com/pricing",
			fingerprint:  findings.Fingerprint("pagespeed", "unsized-images", "https://example.com/pricing"),
			discoveredAt: ago(34), lastSeenAt: ago(34),
			assigneeID: ptr(userID),
			dueAt:      ptr(ago(-10080)), // due in one week
		},
		{
			siteID: verifiedSite, scannerID: tenable,
			firstScanID: previousTenableScan, lastScanID: tenableScan,
			title:       "nginx 1.18.0 is affected by CVE-2021-23017",
			description: ptr("The resolver accepts a crafted DNS response that can cause memory corruption."),
			severity:    "critical", category: "security",
			location:    "https://example.com",
			fingerprint: findings.Fingerprint("tenable", "147160", "https://example.com"),
			cve:         ptr("CVE-2021-23017"), cwe: ptr("CWE-787"),
			discoveredAt: ago(1465), lastSeenAt: ago(26),
		},
		{
			siteID: verifiedSite, scannerID: tenable,
			firstScanID: previousTenableScan, lastScanID: tenableScan,
			title:       "Missing Content-Security-Policy header",
			description: ptr("Responses do not set a CSP, so injected scripts are not restricted."),
			severity:    "medium", category: "security",
			location:     "https://example.com",
			fingerprint:  findings.Fingerprint("tenable", "112526", "https://example.com"),
			cwe:          ptr("CWE-693"),
			discoveredAt: ago(1465), lastSeenAt: ago(26),
		},
		{
			siteID: verifiedSite, scannerID: tenable,
			firstScanID: previousTenableScan, lastScanID: previousTenableScan,
			title:       "TLS 1.0 is enabled",
			description: ptr("The server still negotiates TLS 1.0, which is deprecated."),
			severity:    "high", category: "compliance",
			location:     "https://example.com",
			fingerprint:  findings.Fingerprint("tenable", "104743", "https://example.com"),
			status:       "closed",
			discoveredAt: ago(1465), lastSeenAt: ago(1465),
			solvedAt: ptr(ago(26)), updatedAt: ptr(ago(26)),
		},
		{
			siteID: verifiedSite, scannerID: tenable,
			firstScanID: tenableScan, lastScanID: tenableScan,
			title:       "Directory listing enabled on /assets",
			description: ptr("Reported by the scanner, but the path is a public CDN mirror."),
			severity:    "low", category: "security",
			location:     "https://example.com/assets",
			fingerprint:  findings.Fingerprint("tenable", "40984", "https://example.com/assets"),
			status:       "false_positive",
			discoveredAt: ago(26), lastSeenAt: ago(26),
			updatedAt: ptr(ago(20)),
		},
	}

	for _, f := range seeds {
		if err := insertFinding(ctx, tx, f); err != nil {
			return err
		}
	}

	slog.Info("seeded", "scans", 4, "findings", len(seeds))
	return nil
}

// --- Helpers ---

// ptr returns a pointer to v. Pointers are how optional (nullable) values are
// passed to pgx: a nil pointer becomes NULL in the database.
func ptr[T any](v T) *T { return &v }

func queryID(ctx context.Context, tx pgx.Tx, query string) (string, error) {
	var id string
	if err := tx.QueryRow(ctx, query).Scan(&id); err != nil {
		return "", fmt.Errorf("query id (%s): %w", query, err)
	}
	return id, nil
}

type scanSeed struct {
	siteID, scannerID string
	startedAt         time.Time
	finishedAt        time.Time
	status            string
	errMsg            *string
}

func insertScan(ctx context.Context, tx pgx.Tx, s scanSeed) (string, error) {
	var id string
	err := tx.QueryRow(ctx, `
		INSERT INTO scans (site_id, scanner_id, started_at, finished_at, status, error)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id`,
		s.siteID, s.scannerID, s.startedAt, s.finishedAt, s.status, s.errMsg,
	).Scan(&id)
	if err != nil {
		return "", fmt.Errorf("insert scan: %w", err)
	}
	return id, nil
}

type findingSeed struct {
	siteID, scannerID        string
	firstScanID, lastScanID  string
	title                    string
	description              *string
	additionalInfo           *string
	severity                 string
	category                 string
	location                 string
	fingerprint              string
	status                   string // empty means "open"
	cve, cwe                 *string
	assigneeID               *string
	discoveredAt, lastSeenAt time.Time
	dueAt, solvedAt          *time.Time
	updatedAt                *time.Time
}

func insertFinding(ctx context.Context, tx pgx.Tx, f findingSeed) error {
	status := f.status
	if status == "" {
		status = "open"
	}

	_, err := tx.Exec(ctx, `
		INSERT INTO findings (
			site_id, scanner_id, first_scan_id, last_scan_id,
			title, description, additional_info, severity, category,
			location, fingerprint, status, cve, cwe, assignee_id,
			discovered_at, last_seen_at, due_at, solved_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)`,
		f.siteID, f.scannerID, f.firstScanID, f.lastScanID,
		f.title, f.description, f.additionalInfo, f.severity, f.category,
		f.location, f.fingerprint, status, f.cve, f.cwe, f.assigneeID,
		f.discoveredAt, f.lastSeenAt, f.dueAt, f.solvedAt, f.updatedAt,
	)
	if err != nil {
		return fmt.Errorf("insert finding %q: %w", f.title, err)
	}
	return nil
}
