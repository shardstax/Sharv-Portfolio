-- Cookie-free visit analytics. "visitor" is a SHA-256 of (daily rotating salt, IP, user agent),
-- so the same person cannot be linked across days and no raw IP address is stored.
CREATE TABLE IF NOT EXISTS analytics_event (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind TEXT NOT NULL,            -- pageview | resume | ask | contact | outbound
  path TEXT NOT NULL DEFAULT '',
  target TEXT NOT NULL DEFAULT '', -- outbound URL, AI question, project slug ...
  referrer TEXT NOT NULL DEFAULT '', -- host only
  device TEXT NOT NULL DEFAULT '',   -- desktop | mobile | tablet
  visitor TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_event_time ON analytics_event(created_at);
CREATE INDEX IF NOT EXISTS analytics_event_kind_time ON analytics_event(kind, created_at);

-- Messages sent through the contact form.
CREATE TABLE IF NOT EXISTS contact_message (
  id UUID PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT,
  message TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS contact_message_time ON contact_message(created_at DESC);
