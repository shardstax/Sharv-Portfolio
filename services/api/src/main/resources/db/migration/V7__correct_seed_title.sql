INSERT INTO content_revision(id,entry_id,version,payload)
SELECT '77777777-7777-4777-8777-777777777777',e.id,(SELECT max(version)+1 FROM content_revision WHERE entry_id=e.id),jsonb_set(r.payload,'{siteTitle}',to_jsonb('Sharv Dalal - Software Engineer'::text))
FROM content_entry e JOIN content_revision r ON r.id=e.published_revision_id
WHERE e.kind='SITE_CONFIG' AND e.draft_revision_id=e.published_revision_id AND r.payload->>'siteTitle'='Sharv Dalal ? Software Engineer';
UPDATE content_entry SET draft_revision_id='77777777-7777-4777-8777-777777777777',published_revision_id='77777777-7777-4777-8777-777777777777' WHERE kind='SITE_CONFIG' AND EXISTS (SELECT 1 FROM content_revision WHERE id='77777777-7777-4777-8777-777777777777');
