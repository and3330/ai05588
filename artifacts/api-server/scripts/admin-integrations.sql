-- Additive only. Never touches existing courses, orders, payments or sessions.
BEGIN;
CREATE TABLE IF NOT EXISTS mcp_clients (
 id text PRIMARY KEY, name text NOT NULL, redirect_uris jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mcp_clients ADD COLUMN IF NOT EXISTS token_endpoint_auth_method text NOT NULL DEFAULT 'none';
ALTER TABLE mcp_clients ADD COLUMN IF NOT EXISTS client_secret_hash text;
CREATE TABLE IF NOT EXISTS mcp_grants (
 id text PRIMARY KEY, client_id text NOT NULL REFERENCES mcp_clients(id), user_id integer NOT NULL REFERENCES users(id),
 scope text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS mcp_codes (
 hash text PRIMARY KEY, grant_id text NOT NULL REFERENCES mcp_grants(id), redirect_uri text NOT NULL,
 challenge text NOT NULL, resource text NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS mcp_tokens (
 hash text PRIMARY KEY, grant_id text NOT NULL REFERENCES mcp_grants(id), kind text NOT NULL,
 expires_at timestamptz NOT NULL, used_at timestamptz
);
CREATE INDEX IF NOT EXISTS mcp_tokens_grant_idx ON mcp_tokens(grant_id);
CREATE INDEX IF NOT EXISTS mcp_grants_user_idx ON mcp_grants(user_id);
CREATE TABLE IF NOT EXISTS integration_audit (
 id serial PRIMARY KEY, user_id integer, client_id text, action text NOT NULL, outcome text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mcp_forum_drafts (
 id text PRIMARY KEY, post_id integer NOT NULL, user_id integer NOT NULL REFERENCES users(id), client_id text NOT NULL,
 content text NOT NULL, status text NOT NULL DEFAULT 'draft', reply_id integer, confirmed_by integer,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS integration_rate_limits (
 key text PRIMARY KEY, count integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS sellcase_connections (
 id text PRIMARY KEY, user_id integer NOT NULL UNIQUE REFERENCES users(id), sellcase_user_id text NOT NULL,
 access_token text NOT NULL, refresh_token text NOT NULL, token_expires_at timestamptz NOT NULL,
 webinar_id text NOT NULL, webinar_title text NOT NULL, registration_url text,
 can_register boolean NOT NULL DEFAULT false, status text NOT NULL, reason text, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS integration_oauth_states (
 hash text PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id), verifier text NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS integration_settings (key text PRIMARY KEY, value text NOT NULL);
ALTER TABLE sellcase_connections ALTER COLUMN sellcase_user_id DROP NOT NULL;
COMMIT;
