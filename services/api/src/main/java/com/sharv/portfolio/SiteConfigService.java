package com.sharv.portfolio;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
@Service public class SiteConfigService {
 private final JdbcTemplate db;private final ObjectMapper json;
 SiteConfigService(JdbcTemplate db,ObjectMapper json){this.db=db;this.json=json;}
 record Draft(SiteConfigData config,int version,boolean published){}
 private SiteConfigData parse(String value){try{return json.readValue(value,SiteConfigData.class);}catch(Exception e){throw new IllegalStateException("Invalid stored site configuration",e);}}
 public SiteConfigData published(){return db.queryForObject("SELECT r.payload::text FROM content_entry e JOIN content_revision r ON r.id=e.published_revision_id WHERE e.kind='SITE_CONFIG'",(r,n)->parse(r.getString(1)));}
 public Draft draft(){return db.queryForObject("SELECT r.payload::text,r.version,(e.draft_revision_id=e.published_revision_id) FROM content_entry e JOIN content_revision r ON r.id=e.draft_revision_id WHERE e.kind='SITE_CONFIG'",(r,n)->new Draft(parse(r.getString(1)),r.getInt(2),r.getBoolean(3)));}
 @Transactional public Draft save(SiteConfigData config,int expected,String email){var row=db.queryForMap("SELECT e.id,r.version FROM content_entry e JOIN content_revision r ON r.id=e.draft_revision_id WHERE e.kind='SITE_CONFIG' FOR UPDATE OF e");if(((Number)row.get("version")).intValue()!=expected)throw new ResponseStatusException(CONFLICT);UUID entry=(UUID)row.get("id"),actor=db.queryForObject("SELECT id FROM admin_user WHERE email=?",UUID.class,email),revision=UUID.randomUUID();String payload;try{payload=json.writeValueAsString(config);}catch(Exception e){throw new IllegalStateException(e);}db.update("INSERT INTO content_revision(id,entry_id,version,payload,created_by) VALUES(?,?,?,?::jsonb,?)",revision,entry,expected+1,payload,actor);db.update("UPDATE content_entry SET draft_revision_id=? WHERE id=?",revision,entry);audit(actor,entry,"SAVE_DRAFT");return draft();}
 @Transactional public Draft publish(int expected,String email){var row=db.queryForMap("SELECT e.id,r.version FROM content_entry e JOIN content_revision r ON r.id=e.draft_revision_id WHERE e.kind='SITE_CONFIG' FOR UPDATE OF e");if(((Number)row.get("version")).intValue()!=expected)throw new ResponseStatusException(CONFLICT);UUID entry=(UUID)row.get("id"),actor=db.queryForObject("SELECT id FROM admin_user WHERE email=?",UUID.class,email);db.update("UPDATE content_entry SET published_revision_id=draft_revision_id,published_at=now() WHERE id=?",entry);audit(actor,entry,"PUBLISH");return draft();}
 private void audit(UUID actor,UUID entry,String action){db.update("INSERT INTO admin_audit_event(id,actor_id,action,entry_id) VALUES(?,?,?,?)",UUID.randomUUID(),actor,action,entry);}
}