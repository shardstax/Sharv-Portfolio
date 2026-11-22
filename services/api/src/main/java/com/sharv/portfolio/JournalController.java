package com.sharv.portfolio;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.NOT_FOUND;
@RestController @RequestMapping("/api/v1/public/journal") public class JournalController {
 private final SectionService sections;private final SiteConfigService config;private final org.springframework.jdbc.core.JdbcTemplate db;private final com.fasterxml.jackson.databind.ObjectMapper json;
 JournalController(SectionService sections,SiteConfigService config,org.springframework.jdbc.core.JdbcTemplate db,com.fasterxml.jackson.databind.ObjectMapper json){this.sections=sections;this.config=config;this.db=db;this.json=json;}
 private void requireEnabled(){if(config.published().sections().stream().noneMatch(s->s.key().equals("journal")&&s.enabled()))throw new ResponseStatusException(NOT_FOUND);}
 public record Summary(String slug,String title,String excerpt,String category,List<String> tags,int sortOrder,UUID coverMediaId,String coverAlt){}
 public record Page(List<Summary> items,boolean hasMore){}
 @GetMapping public Page list(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="12") int size){requireEnabled();if(page<0||page>100000||size<1||size>50)throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);List<Summary> items=db.query("SELECT r.payload->>'slug',r.payload->>'title',r.payload->>'excerpt',r.payload->>'category',r.payload->'tags',COALESCE((r.payload->>'sortOrder')::int,0),(r.payload->>'coverMediaId')::uuid,r.payload->>'coverAlt' FROM content_entry e JOIN content_revision r ON r.id=e.published_revision_id WHERE e.kind='ARTICLE' AND e.deleted_at IS NULL ORDER BY COALESCE((r.payload->>'sortOrder')::int,0),e.id LIMIT ? OFFSET ?",(r,n)->{try{return new Summary(r.getString(1),r.getString(2),r.getString(3),r.getString(4),json.readValue(r.getString(5),new com.fasterxml.jackson.core.type.TypeReference<List<String>>(){}),r.getInt(6),r.getObject(7,UUID.class),r.getString(8));}catch(java.io.IOException e){throw new IllegalStateException(e);}},size+1,(long)page*size);if(items.isEmpty()&&page==0)throw new ResponseStatusException(NOT_FOUND);return new Page(items.stream().limit(size).toList(),items.size()>size);}
 @GetMapping("/{slug}") public SectionData.Article article(@PathVariable String slug){requireEnabled();return sections.articleBySlug(slug);}
}