-- Additive only. No historical messages are populated or sent.
-- Rollback (only after stopping the worker and reviewing pending mail):
-- DROP TABLE notification_emails;
CREATE TABLE IF NOT EXISTS notification_emails (
  id text PRIMARY KEY,
  event_key text NOT NULL,
  kind text NOT NULL,
  reference text,
  user_id integer CONSTRAINT notification_emails_user_id_users_id_fk REFERENCES users(id) ON DELETE CASCADE,
  recipient text NOT NULL,
  subject text NOT NULL,
  payload_encrypted text,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 7,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  rate_limited_until timestamptz,
  first_attempt_at timestamptz,
  locked_until timestamptz,
  lock_token text,
  provider_id text,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS notification_emails_event_uniq ON notification_emails(event_key);
CREATE INDEX IF NOT EXISTS notification_emails_due_idx ON notification_emails(status, next_attempt_at);
