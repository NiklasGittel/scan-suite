CREATE TYPE "public"."verification_failure_reason" AS ENUM('not_found', 'wrong_token', 'other');--> statement-breakpoint
ALTER TYPE "public"."site_status" RENAME TO "verification_status";--> statement-breakpoint
ALTER TYPE "public"."finding_severity" ADD VALUE 'info';--> statement-breakpoint
ALTER TABLE "sites" RENAME COLUMN "status" TO "verification_status";--> statement-breakpoint
ALTER TABLE "sites" RENAME COLUMN "verified_method" TO "verification_method";--> statement-breakpoint
ALTER TABLE "sites" RENAME COLUMN "last_checked_at" TO "verification_last_checked_at";--> statement-breakpoint
ALTER TABLE "sites" RENAME COLUMN "verified_at" TO "verification_succeeded_at";--> statement-breakpoint
ALTER TABLE "sites" ALTER COLUMN "verification_status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "sites" ALTER COLUMN "verification_status" SET DEFAULT 'unverified'::text;--> statement-breakpoint
DROP TYPE "public"."verification_status";--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('unverified', 'pending', 'verified', 'failed');--> statement-breakpoint
ALTER TABLE "sites" ALTER COLUMN "verification_status" SET DEFAULT 'unverified'::"public"."verification_status";--> statement-breakpoint
ALTER TABLE "sites" ALTER COLUMN "verification_status" SET DATA TYPE "public"."verification_status" USING "verification_status"::"public"."verification_status";--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "verification_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "verification_next_check_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sites" ADD COLUMN "verification_failure_reason" "verification_failure_reason";--> statement-breakpoint
CREATE INDEX "sites_verification_due_index" ON "sites" USING btree ("verification_next_check_at") WHERE verification_status = 'pending';