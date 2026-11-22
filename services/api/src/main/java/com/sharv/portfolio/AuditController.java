package com.sharv.portfolio;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.BAD_REQUEST;
@RestController @RequestMapping("/api/v1/admin/audit") public class AuditController {
 private final JdbcTemplate db;AuditController(JdbcTemplate db){this.db=db;}
 record Event(UUID id,String action,UUID entryId,String targetKind,UUID targetId,OffsetDateTime createdAt){}
 @GetMapping ResponseEntity<?> list(@RequestParam(defaultValue="0") int page){if(page<0||page>100000)throw new ResponseStatusException(BAD_REQUEST);var events=db.query("SELECT id,action,entry_id,target_kind,target_id,created_at FROM admin_audit_event ORDER BY created_at DESC LIMIT 50 OFFSET ?",(r,n)->new Event(r.getObject(1,UUID.class),r.getString(2),r.getObject(3,UUID.class),r.getString(4),r.getObject(5,UUID.class),r.getObject(6,OffsetDateTime.class)),(long)page*50);return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(events);}
}