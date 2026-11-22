package com.sharv.portfolio;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1") public class ProjectController {
 private final ProjectService projects; ProjectController(ProjectService projects){this.projects=projects;}
 @GetMapping("/public/projects") public List<ProjectData> published(){return projects.published();}
 @GetMapping("/public/projects/{slug}") public ProjectData publishedProject(@PathVariable String slug){return projects.publishedBySlug(slug);}
 @GetMapping("/admin/projects") ResponseEntity<?> list(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="") String search,@RequestParam(defaultValue="order") String sort){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(projects.drafts(page,search,sort));}
 @GetMapping("/admin/projects/{id}") ResponseEntity<?> get(@PathVariable UUID id){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(projects.draft(id));}
 record Save(@Valid @NotNull ProjectData project,@Min(1) int version){}
 record Version(@Min(1) int version){}
 @PostMapping("/admin/projects") ResponseEntity<?> create(@Valid @RequestBody ProjectData data,Principal p){return ResponseEntity.status(201).cacheControl(CacheControl.noStore()).body(projects.create(data,p.getName()));}
 @PutMapping("/admin/projects/{id}") ResponseEntity<?> save(@PathVariable UUID id,@Valid @RequestBody Save data,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(projects.save(id,data.project(),data.version(),p.getName()));}
 @PostMapping("/admin/projects/{id}/publish") ResponseEntity<?> publish(@PathVariable UUID id,@Valid @RequestBody Version data,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(projects.publish(id,data.version(),p.getName()));}
 @PostMapping("/admin/projects/{id}/unpublish") ResponseEntity<?> unpublish(@PathVariable UUID id,@Valid @RequestBody Version data,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(projects.unpublish(id,data.version(),p.getName()));}
 @PostMapping("/admin/projects/{id}/delete") ResponseEntity<?> delete(@PathVariable UUID id,@Valid @RequestBody Version data,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(projects.delete(id,data.version(),p.getName()));}
 @PostMapping("/admin/projects/{id}/restore") ResponseEntity<?> restore(@PathVariable UUID id,@Valid @RequestBody Version data,Principal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(projects.restore(id,data.version(),p.getName()));}
}