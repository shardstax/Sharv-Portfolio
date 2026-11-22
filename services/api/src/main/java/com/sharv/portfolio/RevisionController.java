package com.sharv.portfolio;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Validator;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
@RestController @RequestMapping("/api/v1/admin/revisions") public class RevisionController {
 private final JdbcTemplate db;private final ObjectMapper json;private final Validator validator;
 private static final Map<String,String> KINDS=Map.of("profile","PROFILE","site-config","SITE_CONFIG","projects","PROJECT","experience","EXPERIENCE","skills","SKILL_CATEGORY","skill","SKILL","education","EDUCATION","articles","ARTICLE");
 private static final Map<String,Class<?>> TYPES=Map.of("profile",ProfileData.class,"site-config",SiteConfigData.class,"projects",ProjectData.class,"experience",SectionData.Experience.class,"skills",SectionData.SkillCategory.class,"skill",SectionData.Skill.class,"education",SectionData.Education.class,"articles",SectionData.Article.class);
 RevisionController(JdbcTemplate db,ObjectMapper json,Validator validator){this.db=db;this.json=json;this.validator=validator;}
 record Revision(UUID id,int version,OffsetDateTime createdAt,boolean published){}
 private UUID entry(String kind,String identifier){String type=KINDS.get(kind);if(type==null)throw new ResponseStatusException(NOT_FOUND);if(kind.equals("profile")||kind.equals("site-config")){if(!identifier.equals("singleton"))throw new ResponseStatusException(NOT_FOUND);return db.queryForObject("SELECT id FROM content_entry WHERE kind=?",UUID.class,type);}try{UUID id=UUID.fromString(identifier);return db.query("SELECT id FROM content_entry WHERE id=? AND kind=?",r->r.next()?r.getObject(1,UUID.class):null,id,type);}catch(IllegalArgumentException e){throw new ResponseStatusException(NOT_FOUND);}}
 @GetMapping("/{kind}/{identifier}") ResponseEntity<?> history(@PathVariable String kind,@PathVariable String identifier){UUID id=entry(kind,identifier);if(id==null)throw new ResponseStatusException(NOT_FOUND);var revisions=db.query("SELECT r.id,r.version,r.created_at,(r.id=e.published_revision_id) FROM content_revision r JOIN content_entry e ON e.id=r.entry_id WHERE e.id=? ORDER BY r.version DESC LIMIT 100",(r,n)->new Revision(r.getObject(1,UUID.class),r.getInt(2),r.getObject(3,OffsetDateTime.class),r.getBoolean(4)),id);return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(revisions);}
 record Restore(@NotNull UUID revisionId,@Min(1) int version){}
 @PostMapping("/{kind}/{identifier}/restore") @Transactional ResponseEntity<?> restore(@PathVariable String kind,@PathVariable String identifier,@Valid @RequestBody Restore body,Principal principal){UUID id=entry(kind,identifier);if(id==null)throw new ResponseStatusException(NOT_FOUND);var row=db.queryForMap("SELECT r.version,e.deleted_at FROM content_entry e JOIN content_revision r ON r.id=e.draft_revision_id WHERE e.id=? FOR UPDATE OF e",id);if(row.get("deleted_at")!=null||((Number)row.get("version")).intValue()!=body.version())throw new ResponseStatusException(CONFLICT);String payload=db.query("SELECT payload::text FROM content_revision WHERE id=? AND entry_id=?",r->r.next()?r.getString(1):null,body.revisionId(),id);if(payload==null)throw new ResponseStatusException(NOT_FOUND);try{Object value=json.readValue(payload,TYPES.get(kind));if(!validator.validate(value).isEmpty())throw new ResponseStatusException(BAD_REQUEST,"Revision is incompatible with the current schema");payload=json.writeValueAsString(value);}catch(ResponseStatusException e){throw e;}catch(Exception e){throw new ResponseStatusException(BAD_REQUEST,"Revision is incompatible with the current schema");}UUID actor=db.queryForObject("SELECT id FROM admin_user WHERE email=?",UUID.class,principal.getName()),revision=UUID.randomUUID();int next=db.queryForObject("SELECT max(version)+1 FROM content_revision WHERE entry_id=?",Integer.class,id);db.update("INSERT INTO content_revision(id,entry_id,version,payload,created_by) VALUES(?,?,?,?::jsonb,?)",revision,id,next,payload,actor);db.update("UPDATE content_entry SET draft_revision_id=? WHERE id=?",revision,id);db.update("INSERT INTO admin_audit_event(id,actor_id,action,entry_id) VALUES(?,?,?,?)",UUID.randomUUID(),actor,"RESTORE_REVISION",id);return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("version",next));}
}