import { pool } from "@workspace/db";

/**
 * Tables added by drizzle/0052. Publishing copies the development database's
 * structure to production, so development has to have them first.
 * Additive and idempotent; same definitions as that file.
 */
export async function migrateSocialLogin() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_identities (
      id serial PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider text NOT NULL,
      subject text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      last_login_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS user_identities_provider_subject_uniq ON user_identities (provider, subject);
    CREATE INDEX IF NOT EXISTS user_identities_user_idx ON user_identities (user_id);
    CREATE TABLE IF NOT EXISTS login_email_codes (
      id serial PRIMARY KEY,
      email text NOT NULL,
      code_hash text NOT NULL,
      attempts integer NOT NULL DEFAULT 0,
      used_at timestamptz,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS login_email_codes_email_idx ON login_email_codes (email, created_at);
  `);
}
