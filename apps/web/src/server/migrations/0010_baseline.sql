-- Initial schema for empty databases. Existing installations keep their migration history and content.
CREATE TABLE admin_user (id UUID PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE content_entry (id UUID PRIMARY KEY, kind TEXT NOT NULL UNIQUE CHECK (kind IN ('PROFILE','SITE_CONFIG')), draft_revision_id UUID, published_revision_id UUID, published_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE content_revision (id UUID PRIMARY KEY, entry_id UUID NOT NULL REFERENCES content_entry(id), version INTEGER NOT NULL, schema_version INTEGER NOT NULL DEFAULT 1, payload JSONB NOT NULL, created_by UUID REFERENCES admin_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(entry_id,version), UNIQUE(entry_id,id));
ALTER TABLE content_entry ADD CONSTRAINT draft_belongs_to_entry FOREIGN KEY (id,draft_revision_id) REFERENCES content_revision(entry_id,id);
ALTER TABLE content_entry ADD CONSTRAINT published_belongs_to_entry FOREIGN KEY (id,published_revision_id) REFERENCES content_revision(entry_id,id);
CREATE TABLE admin_audit_event (id UUID PRIMARY KEY, actor_id UUID NOT NULL REFERENCES admin_user(id), action TEXT NOT NULL, entry_id UUID REFERENCES content_entry(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE content_entry DROP CONSTRAINT content_entry_kind_check;
ALTER TABLE content_entry DROP CONSTRAINT content_entry_kind_key;
ALTER TABLE content_entry ADD COLUMN published_slug TEXT;
ALTER TABLE content_entry ADD COLUMN deleted_at TIMESTAMPTZ;
CREATE UNIQUE INDEX singleton_content_kind ON content_entry(kind) WHERE kind IN ('PROFILE','SITE_CONFIG');
CREATE UNIQUE INDEX published_project_slug ON content_entry(published_slug) WHERE kind='PROJECT' AND published_slug IS NOT NULL AND deleted_at IS NULL;
CREATE TABLE media_asset (id UUID PRIMARY KEY, storage_key UUID NOT NULL UNIQUE, original_name TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes BIGINT NOT NULL, sha256 TEXT NOT NULL, width INTEGER, height INTEGER, alt_text TEXT NOT NULL, uploaded_by UUID NOT NULL REFERENCES admin_user(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE UNIQUE INDEX published_article_slug ON content_entry(published_slug) WHERE kind='ARTICLE' AND published_slug IS NOT NULL AND deleted_at IS NULL;
ALTER TABLE media_asset ADD COLUMN deleted_at TIMESTAMPTZ;
ALTER TABLE admin_audit_event ADD COLUMN target_kind TEXT;
ALTER TABLE admin_audit_event ADD COLUMN target_id UUID;

INSERT INTO content_entry(id,kind) VALUES
 ('11111111-1111-4111-8111-111111111111','PROFILE'),
 ('22222222-2222-4222-8222-222222222222','SITE_CONFIG');

INSERT INTO content_revision(id,entry_id,version,payload) VALUES
 ('11111111-1111-4111-8111-111111111112','11111111-1111-4111-8111-111111111111',1,
 '{"name":"","role":"","location":"","tagline":"","intro":"","about":"","email":""}'::jsonb),
 ('22222222-2222-4222-8222-222222222223','22222222-2222-4222-8222-222222222222',1,
 '{"siteTitle":"Portfolio","siteDescription":"Selected work and experience.","canonicalOrigin":null,"theme":{"preset":"noir-signal","accent":"#A78BFA","heroMotifEnabled":true},"sections":[{"key":"hero","order":0,"enabled":true,"showInNav":false,"label":"Home"},{"key":"work","order":10,"enabled":true,"showInNav":true,"label":"Work"},{"key":"experience","order":20,"enabled":true,"showInNav":true,"label":"Experience"},{"key":"constellation","order":30,"enabled":true,"showInNav":true,"label":"Constellation"},{"key":"skills","order":40,"enabled":true,"showInNav":true,"label":"Skills"},{"key":"about","order":50,"enabled":true,"showInNav":true,"label":"About"},{"key":"journal","order":60,"enabled":false,"showInNav":true,"label":"Journal"},{"key":"contact","order":70,"enabled":true,"showInNav":true,"label":"Contact"}],"featuredProjectsLimit":4}'::jsonb);

UPDATE content_entry SET draft_revision_id='11111111-1111-4111-8111-111111111112' WHERE kind='PROFILE';
UPDATE content_entry SET draft_revision_id='22222222-2222-4222-8222-222222222223',
 published_revision_id='22222222-2222-4222-8222-222222222223',published_at=now() WHERE kind='SITE_CONFIG';
