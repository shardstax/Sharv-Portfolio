ALTER TABLE admin_audit_event ADD COLUMN target_kind TEXT;
ALTER TABLE admin_audit_event ADD COLUMN target_id UUID;
