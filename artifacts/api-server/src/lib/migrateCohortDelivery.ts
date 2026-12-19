import { pool } from "@workspace/db";

/** Additive, idempotent: historical cohorts retain their original physical delivery. */
export async function migrateCohortDelivery() {
  await pool.query(`ALTER TABLE physical_cohorts
    ADD COLUMN IF NOT EXISTS delivery_mode text NOT NULL DEFAULT 'physical'
    CHECK (delivery_mode IN ('physical', 'live'))`);
}

/**
 * Tables added by drizzle/0048 and 0049. Publishing copies the development
 * database's structure to production, so development has to have them first.
 * Additive and idempotent; same definitions as those two files.
 */
export async function migrateReplaysAndSeminars() {
  await pool.query(`CREATE TABLE IF NOT EXISTS cohort_replays (
    id serial PRIMARY KEY,
    cohort_id integer NOT NULL REFERENCES physical_cohorts(id) ON DELETE CASCADE,
    title text NOT NULL,
    vimeo_url text NOT NULL,
    sort_order integer NOT NULL DEFAULT 0,
    is_published boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now())`);
  await pool.query(`CREATE INDEX IF NOT EXISTS cohort_replays_cohort_idx ON cohort_replays (cohort_id, sort_order)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS course_seminars (
    course_slug text PRIMARY KEY,
    mode text NOT NULL DEFAULT 'purchase',
    webinar_id text,
    title text,
    updated_by integer,
    updated_at timestamptz NOT NULL DEFAULT now())`);
}
