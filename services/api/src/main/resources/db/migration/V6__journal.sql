CREATE UNIQUE INDEX published_article_slug ON content_entry(published_slug) WHERE kind='ARTICLE' AND published_slug IS NOT NULL AND deleted_at IS NULL;
