ALTER TABLE content_entry DROP CONSTRAINT IF EXISTS content_entry_kind_check;
ALTER TABLE content_entry ADD CONSTRAINT content_entry_kind_check
  CHECK (kind IN ('PROFILE', 'SITE_CONFIG', 'PROJECT', 'EXPERIENCE', 'SKILL_CATEGORY', 'SKILL', 'EDUCATION', 'ARTICLE', 'LAB'));

CREATE UNIQUE INDEX IF NOT EXISTS singleton_lab_kind ON content_entry(kind) WHERE kind = 'LAB';

INSERT INTO content_entry(id, kind)
VALUES ('33333333-3333-4333-8333-333333333333', 'LAB')
ON CONFLICT DO NOTHING;

INSERT INTO content_revision(id, entry_id, version, payload)
SELECT '33333333-3333-4333-8333-333333333334', id, 1, '{
  "enabled": true,
  "mainSiteLink": true,
  "sections": [
    {"key": "boot", "enabled": true, "order": 0},
    {"key": "hero", "enabled": true, "order": 10},
    {"key": "portrait", "enabled": true, "order": 20},
    {"key": "experience", "enabled": true, "order": 30},
    {"key": "skills", "enabled": true, "order": 40},
    {"key": "work", "enabled": true, "order": 50},
    {"key": "beyond", "enabled": false, "order": 60},
    {"key": "contact", "enabled": true, "order": 70}
  ],
  "bootMode": "first-visit",
  "soundDefault": false,
  "accent": "#8b5cf6",
  "accentSecondary": "#22d3ee",
  "copy": {
    "heroKicker": "",
    "heroTagline": "I build the systems behind the experience.",
    "scrollHint": "Scroll to look inside",
    "principle": "One life. Just one.\nSpend it building what you believe in,\nand follow your heart.",
    "principleHighlight": "Just one.",
    "drives": "",
    "experienceTitle": "Experience",
    "skillsTitle": "Skills",
    "workTitle": "Selected work",
    "beyondTitle": "Beyond code",
    "contactTitle": "Let''s build something.",
    "contactText": "",
    "footerLine": "One life. Just one."
  },
  "portrait": {"frontMediaId": null, "angleMediaId": null, "depthMediaId": null, "alt": ""},
  "projects": [],
  "beyond": []
}'::jsonb
FROM content_entry WHERE kind = 'LAB' AND draft_revision_id IS NULL AND published_revision_id IS NULL
ON CONFLICT DO NOTHING;

UPDATE content_entry e SET draft_revision_id = r.id, published_revision_id = r.id, published_at = now()
FROM content_revision r
WHERE e.kind = 'LAB' AND r.entry_id = e.id AND r.version = 1
  AND e.draft_revision_id IS NULL AND e.published_revision_id IS NULL;
