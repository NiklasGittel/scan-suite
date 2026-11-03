import { sql } from 'drizzle-orm';
import { pgTable, uuid, text, timestamp, pgEnum, unique, boolean, check, index, integer } from 'drizzle-orm/pg-core';

export const verificationStatus = pgEnum('verification_status', ['unverified', 'pending', 'verified', 'failed']);
export const verificationFailureReason = pgEnum('verification_failure_reason', ['not_found', 'wrong_token', 'other']);
export const verifyMethod = pgEnum('verify_method', ['dns', 'file', 'meta']);
export const findingStatus = pgEnum('finding_status', ['open', 'closed', 'false_positive']);
export const findingCategory = pgEnum('finding_category', ['seo', 'security', 'accessibility', 'geo', 'compliance']);
export const findingSeverity = pgEnum('finding_severity', ['critical', 'high', 'medium', 'low', 'info']);

export const scanStatus = pgEnum('scan_status', ['pending', 'running', 'completed', 'failed']);

export const users = pgTable('users', {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sites = pgTable('sites', {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'cascade' }),
    hostname: text('hostname').notNull().unique(),
    verificationToken: uuid('verification_token').notNull().defaultRandom(),
    verificationStatus: verificationStatus('verification_status').notNull().default('unverified'),
    verificationMethod: verifyMethod('verification_method'),
    verificationAttempts: integer('verification_attempts').notNull().default(0),
    verificationLastCheckedAt: timestamp('verification_last_checked_at', { withTimezone: true }),
    verificationNextCheckAt: timestamp('verification_next_check_at', { withTimezone: true }),
    verificationSucceededAt: timestamp('verification_succeeded_at', { withTimezone: true }),
    verificationFailureReason: verificationFailureReason('verification_failure_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
    index('sites_verification_due_index').on(table.verificationNextCheckAt).where(sql`verification_status = 'pending'`),
]);

//TODO add scope, to prevent auto closing of findings due to narrower scope
export const findings = pgTable('findings', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    scannerId: uuid('scanner_id').notNull().references(() => scanners.id, { onDelete: 'restrict' }),
    firstScanId: uuid('first_scan_id').notNull().references(() => scans.id),
    lastScanId: uuid('last_scan_id').notNull().references(() => scans.id),
    title: text('title').notNull(),
    description: text('description'), //What it is about
    additionalInfo: text('additional_info'), //Resources and links
    severity: findingSeverity('severity').notNull(),
    category: findingCategory('category').notNull(),
    assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    discoveredAt: timestamp('discovered_at', { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp('due_at', { withTimezone: true }),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }),
    solvedAt: timestamp('solved_at', { withTimezone: true }),
    status: findingStatus('status').notNull().default('open'),
    location: text('location').notNull(),
    fingerprint: text('fingerprint').notNull(), // deduplicate findings across the SAME scanner - for different scanners tbd.
    cve: text('cve'),
    cwe: text('cwe'),
}, (table) => [
    unique('findings_site_scanner_fingerprint_unique').on(table.siteId, table.fingerprint, table.scannerId),
]);

export const scanners = pgTable('scanners', {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'restrict' }),
    slug: text('slug').unique().notNull(),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    custom: boolean('custom').notNull().default(false)
}, (_) => [
    check('scanners_custom_has_owner', sql`(custom and owner_id is not null) or (not custom and owner_id is null)`),
]);

export const scans = pgTable('scans', {
    id: uuid('id').primaryKey().defaultRandom(),
    siteId: uuid('site_id').notNull().references(() => sites.id, { onDelete: 'cascade' }),
    scannerId: uuid('scanner_id').notNull().references(() => scanners.id, { onDelete: 'restrict' }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    status: scanStatus('status').notNull().default('pending'),
    error: text('error'),
}, (table) => [
    index('scans_site_id_started_at_index').on(table.siteId, table.startedAt.desc())
]);