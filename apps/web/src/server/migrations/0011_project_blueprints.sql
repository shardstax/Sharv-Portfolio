-- AI-assisted project blueprints. The draft is generated from the project's repository
-- and is only shown publicly after the owner publishes it.
CREATE TABLE project_blueprint (
  entry_id UUID PRIMARY KEY REFERENCES content_entry(id),
  draft JSONB,
  draft_commit TEXT,
  draft_model TEXT,
  draft_generated_at TIMESTAMPTZ,
  published JSONB,
  published_commit TEXT,
  published_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'IDLE' CHECK (status IN ('IDLE','RUNNING','FAILED')),
  last_error TEXT,
  checked_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
