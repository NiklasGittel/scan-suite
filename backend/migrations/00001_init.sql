-- +goose Up
-- Squashed from the former Drizzle migrations 0000–0003.

CREATE TYPE verification_status AS ENUM ('unverified', 'pending', 'verified', 'failed');
CREATE TYPE verification_failure_reason AS ENUM ('not_found', 'wrong_token', 'other');
CREATE TYPE verify_method AS ENUM ('dns', 'file', 'meta');
CREATE TYPE finding_status AS ENUM ('open', 'closed', 'false_positive');
CREATE TYPE finding_category AS ENUM ('seo', 'security', 'accessibility', 'geo', 'compliance');
CREATE TYPE finding_severity AS ENUM ('critical', 'high', 'medium', 'low', 'info');
CREATE TYPE scan_status AS ENUM ('pending', 'running', 'completed', 'failed');

CREATE TABLE users (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email      text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sites (
    id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id                     uuid REFERENCES users (id) ON DELETE CASCADE,
    hostname                     text NOT NULL UNIQUE,
    verification_token           uuid NOT NULL DEFAULT gen_random_uuid(),
    verification_status          verification_status NOT NULL DEFAULT 'unverified',
    verification_method          verify_method,
    verification_attempts        integer NOT NULL DEFAULT 0,
    verification_last_checked_at timestamptz,
    verification_next_check_at   timestamptz,
    verification_succeeded_at    timestamptz,
    verification_failure_reason  verification_failure_reason,
    created_at                   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sites_verification_due_index ON sites (verification_next_check_at)
    WHERE verification_status = 'pending';

CREATE TABLE scanners (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id    uuid REFERENCES users (id) ON DELETE RESTRICT,
    slug        text NOT NULL UNIQUE,
    name        text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    custom      boolean NOT NULL DEFAULT false,
    CONSTRAINT scanners_custom_has_owner
        CHECK ((custom AND owner_id IS NOT NULL) OR (NOT custom AND owner_id IS NULL))
);

CREATE TABLE scans (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id     uuid NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
    scanner_id  uuid NOT NULL REFERENCES scanners (id) ON DELETE RESTRICT,
    started_at  timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    status      scan_status NOT NULL DEFAULT 'pending',
    error       text
);

CREATE INDEX scans_site_id_started_at_index ON scans (site_id, started_at DESC);

CREATE TABLE findings (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id         uuid NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
    scanner_id      uuid NOT NULL REFERENCES scanners (id) ON DELETE RESTRICT,
    first_scan_id   uuid NOT NULL REFERENCES scans (id),
    last_scan_id    uuid NOT NULL REFERENCES scans (id),
    title           text NOT NULL,
    description     text,
    additional_info text,
    severity        finding_severity NOT NULL,
    category        finding_category NOT NULL,
    assignee_id     uuid REFERENCES users (id) ON DELETE SET NULL,
    discovered_at   timestamptz NOT NULL DEFAULT now(),
    due_at          timestamptz,
    last_seen_at    timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz,
    solved_at       timestamptz,
    status          finding_status NOT NULL DEFAULT 'open',
    location        text NOT NULL,
    fingerprint     text NOT NULL,
    cve             text,
    cwe             text,
    CONSTRAINT findings_site_scanner_fingerprint_unique UNIQUE (site_id, fingerprint, scanner_id)
);

-- +goose Down
DROP TABLE findings;
DROP TABLE scans;
DROP TABLE scanners;
DROP TABLE sites;
DROP TABLE users;
DROP TYPE scan_status;
DROP TYPE finding_severity;
DROP TYPE finding_category;
DROP TYPE finding_status;
DROP TYPE verify_method;
DROP TYPE verification_failure_reason;
DROP TYPE verification_status;
