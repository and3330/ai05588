-- One-time exchange ledger. No raw handoffs or contact data are stored.
CREATE TABLE IF NOT EXISTS sellcase_handoffs (
  digest text PRIMARY KEY,
  owner_hash text NOT NULL,
  state text NOT NULL,
  encrypted_result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
-- Rollback (only after explicit authorization): DROP TABLE sellcase_handoffs;
