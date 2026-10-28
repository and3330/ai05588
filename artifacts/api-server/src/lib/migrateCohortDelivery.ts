import { pool } from "@workspace/db";

/** Additive, idempotent: historical cohorts retain their original physical delivery. */
export async function migrateCohortDelivery() {
  await pool.query(`ALTER TABLE physical_cohorts
    ADD COLUMN IF NOT EXISTS delivery_mode text NOT NULL DEFAULT 'physical'
    CHECK (delivery_mode IN ('physical', 'live'))`);
}
