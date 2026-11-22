package com.sharv.portfolio;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/public/sitemap-data") public class SitemapController {
 private final JdbcTemplate db;private final SiteConfigService config;SitemapController(JdbcTemplate db,SiteConfigService config){this.db=db;this.config=config;}
 @GetMapping Map<String,List<String>> routes(){List<String> projects=db.queryForList("SELECT published_slug FROM content_entry WHERE kind='PROJECT' AND published_revision_id IS NOT NULL AND published_slug IS NOT NULL AND deleted_at IS NULL ORDER BY published_slug",String.class);boolean enabled=config.published().sections().stream().anyMatch(s->s.key().equals("journal")&&s.enabled());List<String> articles=enabled?db.queryForList("SELECT published_slug FROM content_entry WHERE kind='ARTICLE' AND published_revision_id IS NOT NULL AND published_slug IS NOT NULL AND deleted_at IS NULL ORDER BY published_slug",String.class):List.of();return Map.of("projects",projects,"articles",articles);}
}