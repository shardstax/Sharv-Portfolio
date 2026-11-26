-- Sessions for the Next.js backend. Only a SHA-256 hash of the session cookie is stored.
CREATE TABLE IF NOT EXISTS web_session (
  id_hash TEXT PRIMARY KEY,
  user_id UUID REFERENCES admin_user(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS web_session_expires ON web_session(expires_at);
